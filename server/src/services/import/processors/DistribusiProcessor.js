// services/import/processors/DistribusiProcessor.js
// ─────────────────────────────────────────────────────────────────────────────
// Memproses sheet "Distribusi" dari payload JSON v2.
//
// Sheet Distribusi adalah flattened one-to-many antara SPPG dan Sasaran (Sekolah).
// Satu SPPG bisa melayani banyak sasaran sehingga kolom SPPG bisa berulang
// (atau di-merge secara vertikal di Excel — sudah di-resolve oleh parser frontend).
//
// Alur:
//   1. Validasi header wajib
//   2. Buat cache kelurahan
//   3. Extract SPPG unik → upsert ke tabel sppg → ambil Map<lowerName, id_sppg>
//   4. Map setiap baris sasaran dengan id_sppg yang sudah di-resolve
//   5. Upsert sasaran
// ─────────────────────────────────────────────────────────────────────────────
const SPPGRepo     = require('../../../repositories/SPPGRepository');
const SasaranRepo  = require('../../../repositories/SasaranRepository');
const { CHUNK_SIZE } = require('../../../config/import');

/**
 * Kolom wajib di sheet Distribusi.
 * Kolom SPPG: sppg_nama
 * Kolom Sasaran: sasaran_nama (minimal — alamat/koordinat bersifat opsional)
 */
const REQUIRED_HEADERS = ['sppg_nama', 'sasaran_nama'];

/**
 * Proses sheet Distribusi (SPPG + Sasaran flattened).
 *
 * @param {object}   client    pg PoolClient (inside an active transaction)
 * @param {object[]} rows      Rows dari sheetToJsonWithMerges() — kolom snake_case
 * @param {string}   sheetName For error messages
 * @returns {Promise<{
 *   sppg:    { inserted: number, updated: number },
 *   sasaran: { inserted: number, updated: number, skipped: number, errored: number, errors: [] },
 * }>}
 */
async function process(client, rows, sheetName = 'Distribusi') {
  if (!rows.length) {
    return {
      sppg:    { inserted: 0, updated: 0 },
      sasaran: { inserted: 0, updated: 0, skipped: 0, errored: 0, errors: [] },
    };
  }

  // ── 1. Header validation ──────────────────────────────────────────────────
  const firstRow = rows[0];
  for (const h of REQUIRED_HEADERS) {
    if (!(h in firstRow)) {
      throw new Error(
        `Sheet "${sheetName}" melewati validasi header: kolom wajib "${h}" tidak ditemukan. ` +
        `Gunakan template resmi (/api/import/template v2) untuk memastikan format yang benar.`
      );
    }
  }

  // ── 2. Build kelurahan cache (satu DB call untuk semua) ───────────────────
  const kelCache = await buildKelurahanCache(client);

  // ── 3. Extract & Upsert SPPG unik ────────────────────────────────────────
  //
  // Kita iterasi semua baris dan kumpulkan data SPPG unik berdasarkan nama
  // (case-insensitive). Baris pertama yang ditemukan untuk setiap SPPG menjadi
  // sumber data (nama, alamat, koordinat, kelurahan).
  const sppgMapByKey = new Map(); // Map<lowerName, sppgData>

  for (const raw of rows) {
    const namaSPPG = String(raw['sppg_nama'] || '').trim();
    if (!namaSPPG) continue;

    const key = namaSPPG.toLowerCase();
    if (!sppgMapByKey.has(key)) {
      const kelSPPGNama = String(raw['sppg_kelurahan'] || '').trim().toLowerCase();
      sppgMapByKey.set(key, {
        nama        : namaSPPG,
        nama_kepala : String(raw['sppg_nama_kepala'] || raw['sppg_kepala'] || '').trim() || null,
        alamat      : String(raw['sppg_alamat'] || '').trim() || null,
        latitude    : parseFloat(raw['sppg_latitude']  || raw['sppg_lat'] || ''),
        longitude   : parseFloat(raw['sppg_longitude'] || raw['sppg_lng'] || ''),
        id_kelurahan: kelCache.get(kelSPPGNama) || null,
      });
    }
  }

  // Upsert semua SPPG unik dalam chunks
  const sppgRows = [...sppgMapByKey.values()];
  let sppgResult = { inserted: 0, updated: 0 };

  for (let i = 0; i < sppgRows.length; i += CHUNK_SIZE) {
    const chunk = sppgRows.slice(i, i + CHUNK_SIZE);
    const { inserted, updated } = await SPPGRepo.upsertBatch(client, chunk);
    sppgResult.inserted += inserted;
    sppgResult.updated  += updated;
  }

  // ── 4. Resolve id_sppg untuk setiap SPPG yang baru di-upsert ─────────────
  //
  // Setelah upsert, kita perlu tahu id_sppg dari DB untuk digunakan sebagai FK
  // di tabel sasaran. Ambil sekali dengan query IN clause.
  const sppgNamaKeys = [...sppgMapByKey.keys()]; // lowercase names
  const sppgIdMap    = await resolveSPPGIds(client, sppgNamaKeys); // Map<lowerName, id_sppg>

  // ── 5. Upsert Sasaran ─────────────────────────────────────────────────────
  const sasaranResult = { inserted: 0, updated: 0, skipped: 0, errored: 0, errors: [] };

  for (let i = 0; i < rows.length; i += CHUNK_SIZE) {
    const chunk  = rows.slice(i, i + CHUNK_SIZE);
    const mapped = [];

    for (let ri = 0; ri < chunk.length; ri++) {
      const rowNum    = i + ri + 2;
      const raw       = chunk[ri];
      const namaSPPG  = String(raw['sppg_nama']    || '').trim();
      const namaSas   = String(raw['sasaran_nama']  || '').trim();

      if (!namaSas) { sasaranResult.skipped++; continue; }

      const sppgKey  = namaSPPG.toLowerCase();
      const idSPPG   = sppgIdMap.get(sppgKey) || null;

      if (namaSPPG && !idSPPG) {
        // SPPG ada di data tapi tidak ditemukan di DB — kemungkinan upsert gagal
        sasaranResult.errored++;
        sasaranResult.errors.push({
          row: rowNum,
          nama: namaSas,
          reason: `id_sppg tidak ditemukan untuk SPPG "${namaSPPG}". Pastikan SPPG berhasil di-upsert.`,
        });
        continue;
      }

      try {
        const kelSasNama = String(raw['sasaran_kelurahan'] || '').trim().toLowerCase();
        mapped.push({
          id_sppg     : idSPPG,
          id_kelurahan: kelCache.get(kelSasNama) || null,
          nama        : namaSas,
          alamat      : String(raw['sasaran_alamat'] || '').trim() || null,
          latitude    : parseFloat(raw['sasaran_latitude']  || raw['sasaran_lat'] || ''),
          longitude   : parseFloat(raw['sasaran_longitude'] || raw['sasaran_lng'] || ''),
          jumlahporsi : raw['sasaran_jumlah_porsi'] != null
                          ? parseInt(raw['sasaran_jumlah_porsi'], 10)
                          : null,
        });
      } catch (err) {
        sasaranResult.errored++;
        sasaranResult.errors.push({ row: rowNum, nama: namaSas, reason: err.message });
      }
    }

    if (mapped.length) {
      const { inserted, updated } = await SasaranRepo.upsertBatch(client, mapped);
      sasaranResult.inserted += inserted;
      sasaranResult.updated  += updated;
    }
  }

  return { sppg: sppgResult, sasaran: sasaranResult };
}

// ── Helpers ──────────────────────────────────────────────────────────────────

/** Build Map<lowerKelurahanNama, id_kelurahan> dari semua kelurahan aktif */
async function buildKelurahanCache(client) {
  const res = await client.query(
    'SELECT id_kelurahan, LOWER(TRIM(nama)) AS key FROM kelurahan WHERE datedeleted IS NULL'
  );
  const map = new Map();
  for (const r of res.rows) map.set(r.key, r.id_kelurahan);
  return map;
}

/**
 * Resolve id_sppg untuk sekumpulan nama SPPG (lowercase).
 * Menggunakan satu query dengan filter IN untuk efisiensi.
 *
 * @param {object}   client
 * @param {string[]} lowerNames  Lowercase SPPG names
 * @returns {Promise<Map<string, number>>}  Map<lowerName, id_sppg>
 */
async function resolveSPPGIds(client, lowerNames) {
  if (!lowerNames.length) return new Map();

  // Build $1, $2, ... placeholder
  const placeholders = lowerNames.map((_, i) => `$${i + 1}`).join(', ');
  const res = await client.query(`
    SELECT id_sppg, LOWER(TRIM(nama)) AS key
    FROM sppg
    WHERE LOWER(TRIM(nama)) IN (${placeholders})
      AND datedeleted IS NULL
  `, lowerNames);

  const map = new Map();
  for (const r of res.rows) map.set(r.key, r.id_sppg);
  return map;
}

module.exports = { process };
