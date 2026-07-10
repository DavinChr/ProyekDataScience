// services/import/processors/SasaranProcessor.js
// ─────────────────────────────────────────────────────────────────────────────
// Processes the Sekolah/Sasaran sheet from a validated workbook.
// Pre-fetches SPPG name → id map once, then batch-upserts in chunks.
// ─────────────────────────────────────────────────────────────────────────────
const SasaranRepo  = require('../../../repositories/SasaranRepository');
const { CHUNK_SIZE } = require('../../../config/import');

/** Required column headers in the Sekolah sheet */
const REQUIRED_HEADERS = ['Nama Sekolah', 'SPPG Pengirim', 'Alamat', 'Jumlah Siswa', 'Latitude', 'Longitude'];

/**
 * Process the Sekolah/Sasaran sheet rows.
 *
 * @param {object}   client
 * @param {object[]} rows
 * @param {string}   sheetName
 * @returns {Promise<{ inserted, updated, skipped, errored, errors[] }>}
 */
async function process(client, rows, sheetName = 'Sekolah') {
  const result = { inserted: 0, updated: 0, skipped: 0, errored: 0, errors: [] };
  if (!rows.length) return result;

  // ── Header validation ────────────────────────────────────────────────────
  const firstRow = rows[0];
  for (const h of REQUIRED_HEADERS) {
    if (!(h in firstRow)) {
      throw new Error(
        `Sheet "${sheetName}" melewati validasi header: kolom wajib "${h}" tidak ditemukan. ` +
        `Gunakan template resmi (/api/import/template) untuk memastikan format yang benar.`
      );
    }
  }

  // ── Pre-fetch caches (one DB call each) ──────────────────────────────────
  const sppgCache = await buildSPPGCache(client);
  const kelCache  = await buildKelurahanCache(client);

  // ── Process in chunks ────────────────────────────────────────────────────
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const mapped = [];

    for (let ri = 0; ri < chunk.length; ri++) {
      const rowNum = i + ri + 2;
      const raw = chunk[ri];
      const nama = String(raw['Nama Sekolah'] || '').trim();

      if (!nama) {
        result.skipped++;
        continue;
      }

      try {
        const sppgNama = String(raw['SPPG Pengirim'] || '').trim().toLowerCase();
        const kelNama  = String(raw['Kelurahan'] || '').trim().toLowerCase();

        mapped.push({
          nama,
          alamat      : String(raw['Alamat'] || '').trim() || null,
          latitude    : parseFloat(raw['Latitude']  || raw['Lat'] || ''),
          longitude   : parseFloat(raw['Longitude'] || raw['Lng'] || ''),
          jumlahporsi : parseInt(raw['Jumlah Siswa'] || raw['Jumlah Porsi'] || '') || null,
          id_sppg     : sppgCache.get(sppgNama) || null,
          id_kelurahan: kelCache.get(kelNama)   || null,
        });
      } catch (err) {
        result.errored++;
        result.errors.push({ row: rowNum, nama, reason: err.message });
      }
    }

    if (mapped.length) {
      const { inserted, updated } = await SasaranRepo.upsertBatch(client, mapped);
      result.inserted += inserted;
      result.updated  += updated;
    }
  }

  return result;
}

/** Build Map<lowerSPPGName, id_sppg> */
async function buildSPPGCache(client) {
  const res = await client.query(
    'SELECT id_sppg, LOWER(TRIM(nama)) AS key FROM sppg WHERE datedeleted IS NULL'
  );
  const map = new Map();
  for (const r of res.rows) map.set(r.key, r.id_sppg);
  return map;
}

/** Build Map<lowerKelurahanName, id_kelurahan> */
async function buildKelurahanCache(client) {
  const res = await client.query(
    'SELECT id_kelurahan, LOWER(TRIM(nama)) AS key FROM kelurahan WHERE datedeleted IS NULL'
  );
  const map = new Map();
  for (const r of res.rows) map.set(r.key, r.id_kelurahan);
  return map;
}

module.exports = { process };
