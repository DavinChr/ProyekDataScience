// repositories/LocationRepository.js — Queries for location/GIS reference tables
// ─────────────────────────────────────────────────────────────────────────────
const pool = require('../database/connection');

/** Fetch all kecamatan (excluding soft-deleted), ordered by name. */
async function findAllKecamatan() {
  const result = await pool.query(
    'SELECT id_kecamatan, nama FROM kecamatan WHERE datedeleted IS NULL ORDER BY nama'
  );
  return result.rows;
}

/** Fetch all kelurahan with kecamatan join (excluding soft-deleted). */
async function findAllKelurahan() {
  const result = await pool.query(`
    SELECT k.id_kelurahan, k.nama, k.id_kecamatan, kec.nama AS kecamatan_nama
    FROM kelurahan k
    LEFT JOIN kecamatan kec ON k.id_kecamatan = kec.id_kecamatan
    WHERE k.datedeleted IS NULL ORDER BY kec.nama, k.nama
  `);
  return result.rows;
}

/** Fetch all pasar with kelurahan & kecamatan joins (excluding soft-deleted). */
async function findAllPasar() {
  const result = await pool.query(`
    SELECT
      p.id_pasar, p.nama, p.alamat, p.latitude, p.longitude, p.isactive,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama
    FROM pasar p
    LEFT JOIN kelurahan kel ON p.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE p.datedeleted IS NULL
    ORDER BY p.nama
  `);
  return result.rows;
}

/** Fetch all buruan_sae with kelurahan & kecamatan joins and materials. */
async function findAllBuruanSae() {
  const result = await pool.query(`
    SELECT
      b.id_buruan, b.nama, b.alamat, b.latitude, b.longitude, b.isactive,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama,
      COALESCE(
        json_agg(
          json_build_object(
            'id_bahan', bb.id_bahan,
            'nama', bb.nama,
            'jenis', bb.jenis,
            'rata2produksi', bbb.rata2produksi,
            'is_kg', bbb.is_kg
          )
        ) FILTER (WHERE bb.id_bahan IS NOT NULL),
        '[]'
      ) AS bahan_baku
    FROM buruan_sae b
    LEFT JOIN kelurahan kel ON b.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    LEFT JOIN buruan_sae_bahan_baku bbb ON b.id_buruan = bbb.id_buruan
    LEFT JOIN bahan_baku bb ON bbb.id_bahan = bb.id_bahan
    WHERE b.datedeleted IS NULL
    GROUP BY b.id_buruan, kel.nama, kec.nama
    ORDER BY b.nama
  `);
  return result.rows;
}

/** Fetch all koperasi with kelurahan & kecamatan joins (excluding soft-deleted). */
async function findAllKoperasi() {
  const result = await pool.query(`
    SELECT
      k.id_koperasi, k.nama, k.alamat, k.latitude, k.longitude, k.isactive,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama
    FROM koperasi k
    LEFT JOIN kelurahan kel ON k.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE k.datedeleted IS NULL
    ORDER BY k.nama
  `);
  return result.rows;
}

/** Fetch certificates for a specific SPPG. */
async function findSertifikatBySPPGId(id) {
  const result = await pool.query(`
    SELECT s.id_sertif, s.nama
    FROM sppg_sertifikat ss
    JOIN sertifikat s ON ss.id_sertif = s.id_sertif
    WHERE ss.id_sppg = $1 AND ss.datedeleted IS NULL
  `, [id]);
  return result.rows;
}

/** Fetch aggregated KPI stats. */
async function fetchStats() {
  const [sppgCount, sasaranCount, porsiTotal, kecamatanCount] = await Promise.all([
    pool.query("SELECT COUNT(*) FROM sppg WHERE isactive = TRUE AND datedeleted IS NULL"),
    pool.query("SELECT COUNT(*) FROM sasaran WHERE isactive = TRUE AND datedeleted IS NULL"),
    pool.query("SELECT COALESCE(SUM(jumlahporsi), 0) AS total FROM sasaran WHERE isactive = TRUE AND datedeleted IS NULL"),
    pool.query(`SELECT COUNT(DISTINCT kec.id_kecamatan) FROM sppg s
                LEFT JOIN kelurahan kel ON s.id_kelurahan = kel.id_kelurahan
                LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
                WHERE s.isactive = TRUE AND s.datedeleted IS NULL`),
  ]);
  return {
    totalSPPG:      parseInt(sppgCount.rows[0].count),
    totalSasaran:   parseInt(sasaranCount.rows[0].count),
    totalPorsi:     parseInt(porsiTotal.rows[0].total),
    totalKecamatan: parseInt(kecamatanCount.rows[0].count),
  };
}

/** Fetch SPPG-Sasaran flat relations for map & analytics. */
async function findAllRelations() {
  const result = await pool.query(`
    SELECT
      sa.id_sasaran                   AS id,
      sp.nama                         AS "namaSPPG",
      sp.nama_kepala                  AS "namaKaSPPG",
      kec_sp.nama                     AS "kecamatan",
      sp.alamat                       AS "alamatDapur",
      sp.latitude                     AS "latSPPG",
      sp.longitude                    AS "lngSPPG",
      sa.nama                         AS "namaSekolah",
      sa.alamat                       AS "alamatSekolah",
      sa.latitude                     AS "latSek",
      sa.longitude                    AS "lngSek",
      sa.jumlahporsi                  AS "jumlahSiswa",
      sa.isactive                     AS "isActive"
    FROM sasaran sa
    INNER JOIN sppg sp ON sa.id_sppg = sp.id_sppg
    LEFT JOIN kelurahan kel_sp ON sp.id_kelurahan = kel_sp.id_kelurahan
    LEFT JOIN kecamatan kec_sp ON kel_sp.id_kecamatan = kec_sp.id_kecamatan
    WHERE sa.datedeleted IS NULL
      AND sp.datedeleted IS NULL
      AND sa.latitude IS NOT NULL
      AND sa.longitude IS NOT NULL
      AND sp.latitude IS NOT NULL
      AND sp.longitude IS NOT NULL
    ORDER BY sp.nama, sa.nama
  `);
  return result.rows;
}

/** Fetch relations for export (includes inactive). */
async function findRelationsForExport() {
  const result = await pool.query(`
    SELECT
      sp.nama AS "namaSPPG", sp.nama_kepala AS "namaKaSPPG",
      kec.nama AS "kecamatan", sp.alamat AS "alamatDapur",
      sp.latitude AS "latSPPG", sp.longitude AS "lngSPPG",
      sa.nama AS "namaSekolah", sa.alamat AS "alamatSekolah",
      sa.latitude AS "latSek", sa.longitude AS "lngSek",
      sa.jumlahporsi AS "jumlahSiswa", sa.isactive AS "isActive"
    FROM sasaran sa
    INNER JOIN sppg sp ON sa.id_sppg = sp.id_sppg
    LEFT JOIN kelurahan kel ON sp.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE sa.datedeleted IS NULL AND sp.datedeleted IS NULL
    ORDER BY sp.nama, sa.nama
  `);
  return result.rows;
}

/**
 * Batch upsert Pasar rows inside an existing transaction client.
 * Conflict key: (LOWER(TRIM(nama)), id_kelurahan) WHERE datedeleted IS NULL
 *   (requires uidx_pasar_nama_kel partial index from migration 002)
 *
 * @param {object}   client
 * @param {object[]} rows   Array of { nama, alamat, latitude, longitude, id_kelurahan }
 * @returns {Promise<{ inserted: number, updated: number }>}
 */
async function upsertPasar(client, rows) {
  if (!rows.length) return { inserted: 0, updated: 0 };
  let inserted = 0, updated = 0;

  for (const row of rows) {
    const res = await client.query(`
      INSERT INTO pasar (id_kelurahan, nama, alamat, latitude, longitude, isactive)
      VALUES ($1, $2, $3, $4, $5, TRUE)
      ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
      DO UPDATE SET
        latitude        = EXCLUDED.latitude,
        longitude       = EXCLUDED.longitude,
        alamat          = COALESCE(EXCLUDED.alamat, pasar.alamat),
        statuschangedat = NOW()
      RETURNING (xmax = 0) AS is_insert
    `, [
      row.id_kelurahan || null,
      row.nama,
      row.alamat       || row.nama,
      row.latitude  != null && !isNaN(row.latitude)  ? row.latitude  : null,
      row.longitude != null && !isNaN(row.longitude) ? row.longitude : null,
    ]);
    if (res.rows[0]?.is_insert) inserted++;
    else                         updated++;
  }
  return { inserted, updated };
}

/**
 * Batch upsert Buruan SAE rows inside an existing transaction client.
 * Conflict key: (LOWER(TRIM(nama)), id_kelurahan) WHERE datedeleted IS NULL
 *   (requires uidx_buruan_nama_kel partial index from migration 002)
 *
 * @param {object}   client
 * @param {object[]} rows   Array of { nama, alamat, latitude, longitude, id_kelurahan }
 * @returns {Promise<{ inserted: number, updated: number }>}
 */
async function upsertBuruanSae(client, rows) {
  if (!rows.length) return { inserted: 0, updated: 0 };
  let inserted = 0, updated = 0;

  for (const row of rows) {
    const res = await client.query(`
      INSERT INTO buruan_sae (id_kelurahan, nama, alamat, latitude, longitude, isactive)
      VALUES ($1, $2, $3, $4, $5, TRUE)
      ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
      DO UPDATE SET
        latitude        = EXCLUDED.latitude,
        longitude       = EXCLUDED.longitude,
        alamat          = COALESCE(EXCLUDED.alamat, buruan_sae.alamat),
        statuschangedat = NOW()
      RETURNING (xmax = 0) AS is_insert
    `, [
      row.id_kelurahan || null,
      row.nama,
      row.alamat       || row.nama,
      row.latitude  != null && !isNaN(row.latitude)  ? row.latitude  : null,
      row.longitude != null && !isNaN(row.longitude) ? row.longitude : null,
    ]);
    if (res.rows[0]?.is_insert) inserted++;
    else                         updated++;
  }
  return { inserted, updated };
}

/**
 * Batch upsert Koperasi rows inside an existing transaction client.
 * Conflict key: (LOWER(TRIM(nama)), id_kelurahan) WHERE datedeleted IS NULL
 *   (requires uidx_koperasi_nama_kel partial index from migration 002)
 *
 * @param {object}   client
 * @param {object[]} rows   Array of { nama, alamat, latitude, longitude, id_kelurahan }
 * @returns {Promise<{ inserted: number, updated: number }>}
 */
async function upsertKoperasi(client, rows) {
  if (!rows.length) return { inserted: 0, updated: 0 };
  let inserted = 0, updated = 0;

  for (const row of rows) {
    const res = await client.query(`
      INSERT INTO koperasi (id_kelurahan, nama, alamat, latitude, longitude, isactive)
      VALUES ($1, $2, $3, $4, $5, TRUE)
      ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
      DO UPDATE SET
        latitude        = EXCLUDED.latitude,
        longitude       = EXCLUDED.longitude,
        alamat          = COALESCE(EXCLUDED.alamat, koperasi.alamat),
        statuschangedat = NOW()
      RETURNING (xmax = 0) AS is_insert
    `, [
      row.id_kelurahan || null,
      row.nama,
      row.alamat       || row.nama,
      row.latitude  != null && !isNaN(row.latitude)  ? row.latitude  : null,
      row.longitude != null && !isNaN(row.longitude) ? row.longitude : null,
    ]);
    if (res.rows[0]?.is_insert) inserted++;
    else                         updated++;
  }
  return { inserted, updated };
}

module.exports = {
  findAllKecamatan,
  findAllKelurahan,
  findAllPasar,
  findAllBuruanSae,
  findAllKoperasi,
  findSertifikatBySPPGId,
  fetchStats,
  findAllRelations,
  findRelationsForExport,
  upsertPasar,
  upsertBuruanSae,
  upsertKoperasi,
};

