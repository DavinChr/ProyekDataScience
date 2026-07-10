// services/import/processors/SPPGProcessor.js
// ─────────────────────────────────────────────────────────────────────────────
// Processes the SPPG sheet from a validated workbook.
// Resolves kelurahan IDs once via cache, then batch-upserts in CHUNK_SIZE.
// ─────────────────────────────────────────────────────────────────────────────
const SPPGRepo     = require('../../../repositories/SPPGRepository');
const pool         = require('../../../database/connection');
const { CHUNK_SIZE } = require('../../../config/import');

/** Required column headers in the SPPG sheet */
const REQUIRED_HEADERS = ['Nama SPPG', 'Alamat', 'Latitude', 'Longitude'];

/**
 * Process the SPPG sheet rows — validate headers, resolve kelurahan, batch upsert.
 *
 * @param {object}   client       pg PoolClient (inside an active transaction)
 * @param {object[]} rows         Rows from sheetToJson()
 * @param {string}   sheetName    For error messages
 * @returns {Promise<{ inserted, updated, skipped, errored, errors[] }>}
 */
async function process(client, rows, sheetName = 'SPPG') {
  const result = { inserted: 0, updated: 0, skipped: 0, errored: 0, errors: [] };
  if (!rows.length) return result;

  // ── Header validation ───────────────────────────────────────────────────
  const firstRow = rows[0];
  for (const h of REQUIRED_HEADERS) {
    if (!(h in firstRow)) {
      throw new Error(
        `Sheet "${sheetName}" melewati validasi header: kolom wajib "${h}" tidak ditemukan. ` +
        `Gunakan template resmi (/api/import/template) untuk memastikan format yang benar.`
      );
    }
  }

  // ── Kelurahan name → id cache (one DB call, not per-row) ────────────────
  const kelCache = await buildKelurahanCache(client);

  // ── Process in chunks ────────────────────────────────────────────────────
  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk = rows.slice(i, i + CHUNK_SIZE);
    const mapped = [];

    for (let ri = 0; ri < chunk.length; ri++) {
      const rowNum = i + ri + 2; // +2: 1-indexed + header row
      const raw = chunk[ri];
      const nama = String(raw['Nama SPPG'] || '').trim();

      if (!nama) {
        result.skipped++;
        continue;
      }

      try {
        const kelNama = String(raw['Kelurahan'] || '').trim().toLowerCase();
        mapped.push({
          nama,
          nama_kepala : String(raw['Nama Kepala'] || raw['Nama Ka'] || '').trim() || null,
          alamat      : String(raw['Alamat'] || '').trim() || null,
          latitude    : parseFloat(raw['Latitude']  || raw['Lat'] || ''),
          longitude   : parseFloat(raw['Longitude'] || raw['Lng'] || ''),
          id_kelurahan: kelCache.get(kelNama) || null,
        });
      } catch (err) {
        result.errored++;
        result.errors.push({ row: rowNum, nama, reason: err.message });
      }
    }

    if (mapped.length) {
      const { inserted, updated } = await SPPGRepo.upsertBatch(client, mapped);
      result.inserted += inserted;
      result.updated  += updated;
    }
  }

  return result;
}

/** Build a Map<lowerName, id_kelurahan> from all active kelurahan rows */
async function buildKelurahanCache(client) {
  const res = await client.query(
    'SELECT id_kelurahan, LOWER(TRIM(nama)) AS key FROM kelurahan WHERE datedeleted IS NULL'
  );
  const map = new Map();
  for (const r of res.rows) map.set(r.key, r.id_kelurahan);
  return map;
}

module.exports = { process };
