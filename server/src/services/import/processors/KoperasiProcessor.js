// services/import/processors/KoperasiProcessor.js
// ─────────────────────────────────────────────────────────────────────────────
// Processes the 'Koperasi' sheet from a v2 JSON payload.
// Sejajar dengan PasarProcessor dan BuruanSaeProcessor.
// ─────────────────────────────────────────────────────────────────────────────
const LocationRepo   = require('../../../repositories/LocationRepository');
const { CHUNK_SIZE } = require('../../../config/import');

/** Required column headers in the Koperasi sheet (snake_case, v2 template) */
const REQUIRED_HEADERS = ['nama'];

/**
 * Process the Koperasi rows.
 *
 * @param {object}   client    pg PoolClient (inside an active transaction)
 * @param {object[]} rows      Rows dari sheetToJsonWithMerges() — kolom snake_case
 * @param {string}   sheetName For error messages
 * @returns {Promise<{ inserted, updated, skipped, errored, errors[] }>}
 */
async function process(client, rows, sheetName = 'Koperasi') {
  const result = { inserted: 0, updated: 0, skipped: 0, errored: 0, errors: [] };
  if (!rows.length) return result;

  // ── Header validation ─────────────────────────────────────────────────────
  const firstRow = rows[0];
  for (const h of REQUIRED_HEADERS) {
    if (!(h in firstRow)) {
      throw new Error(
        `Sheet "${sheetName}" melewati validasi header: kolom wajib "${h}" tidak ditemukan. ` +
        `Gunakan template resmi (/api/import/template) untuk memastikan format yang benar.`
      );
    }
  }

  // ── Kelurahan name → id cache (one DB call) ───────────────────────────────
  const kelCache = await buildKelurahanCache(client);

  // ── Process in chunks ─────────────────────────────────────────────────────
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk  = rows.slice(i, i + CHUNK_SIZE);
    const mapped = [];

    for (let ri = 0; ri < chunk.length; ri++) {
      const rowNum = i + ri + 2; // +2: 1-indexed + header row
      const raw    = chunk[ri];
      const nama   = String(raw['nama'] || raw['Nama Koperasi'] || '').trim();

      if (!nama) { result.skipped++; continue; }

      try {
        const kelNama = String(raw['kelurahan'] || raw['Kelurahan'] || '').trim().toLowerCase();
        mapped.push({
          nama,
          alamat      : String(raw['alamat']    || raw['Alamat']    || '').trim() || null,
          latitude    : parseFloat(raw['latitude']  || raw['Latitude']  || raw['Lat'] || ''),
          longitude   : parseFloat(raw['longitude'] || raw['Longitude'] || raw['Lng'] || ''),
          id_kelurahan: kelCache.get(kelNama) || null,
        });
      } catch (err) {
        result.errored++;
        result.errors.push({ row: rowNum, nama, reason: err.message });
      }
    }

    if (mapped.length) {
      const { inserted, updated } = await LocationRepo.upsertKoperasi(client, mapped);
      result.inserted += inserted;
      result.updated  += updated;
    }
  }

  return result;
}

async function buildKelurahanCache(client) {
  const res = await client.query(
    'SELECT id_kelurahan, LOWER(TRIM(nama)) AS key FROM kelurahan WHERE datedeleted IS NULL'
  );
  const map = new Map();
  for (const r of res.rows) map.set(r.key, r.id_kelurahan);
  return map;
}

module.exports = { process };
