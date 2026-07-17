// repositories/SasaranRepository.js — Database queries for Sasaran domain
// ─────────────────────────────────────────────────────────────────────────────
const pool = require('../database/connection');

/**
 * Fetch all Sasaran rows with SPPG, kelurahan & kecamatan joins.
 * @param {'true'|'false'|undefined} aktif
 * @param {string|undefined} id_sppg  Filter by SPPG id
 */
async function findAll(aktif, id_sppg) {
  let whereClause = 'sa.datedeleted IS NULL';
  if (aktif === 'true')  whereClause += ' AND sa.isactive = TRUE';
  if (aktif === 'false') whereClause += ' AND sa.isactive = FALSE';
  if (id_sppg)           whereClause += ` AND sa.id_sppg = ${parseInt(id_sppg)}`;

  const result = await pool.query(`
    SELECT
      sa.id_sasaran,
      sa.nama,
      sa.alamat,
      sa.latitude,
      sa.longitude,
      sa.jumlahporsi,
      sa.tanggal_pemberian,
      sa.isactive,
      sa.datecreated,
      sa.id_sppg,
      sp.nama       AS sppg_nama,
      sp.latitude   AS sppg_latitude,
      sp.longitude  AS sppg_longitude,
      sp.nama_kepala AS sppg_nama_kepala,
      kel.nama      AS kelurahan_nama,
      kec.nama      AS kecamatan_nama
    FROM sasaran sa
    LEFT JOIN sppg sp ON sa.id_sppg = sp.id_sppg
    LEFT JOIN kelurahan kel ON sa.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE ${whereClause}
    ORDER BY sp.nama, sa.nama
  `);
  return result.rows;
}

/**
 * Check for a duplicate Sasaran (composite key: nama + id_sppg).
 * Returns the existing row or null.
 */
async function findDuplicate(nama, id_sppg) {
  const dupQuery = id_sppg
    ? 'SELECT id_sasaran, nama FROM sasaran WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND id_sppg = $2 AND datedeleted IS NULL'
    : 'SELECT id_sasaran, nama FROM sasaran WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND id_sppg IS NULL AND datedeleted IS NULL';
  const dupParams = id_sppg ? [nama.trim(), id_sppg] : [nama.trim()];
  const result = await pool.query(dupQuery, dupParams);
  return result.rows[0] || null;
}

/**
 * Insert a new Sasaran. Returns the created row.
 */
async function create({ id_sppg, id_kelurahan, id_lokasi, nama, alamat, latitude, longitude, jumlahporsi, tanggal_pemberian, isactive }) {
  const isActiveVal = isactive !== undefined ? isactive : true;
  const result = await pool.query(`
    INSERT INTO sasaran (id_sppg, id_kelurahan, id_lokasi, nama, alamat, latitude, longitude, jumlahporsi, tanggal_pemberian, isactive)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    RETURNING *
  `, [id_sppg, id_kelurahan, id_lokasi, nama, alamat, latitude, longitude, jumlahporsi, tanggal_pemberian, isActiveVal]);
  return result.rows[0];
}

/**
 * Update an existing Sasaran by id. Returns updated row or null (not found).
 */
async function update(id, { nama, alamat, latitude, longitude, jumlahporsi, id_sppg, id_kelurahan, tanggal_pemberian, isactive }) {
  const result = await pool.query(`
    UPDATE sasaran SET
      nama         = COALESCE($1, nama),
      alamat       = COALESCE($2, alamat),
      latitude     = COALESCE($3, latitude),
      longitude    = COALESCE($4, longitude),
      jumlahporsi  = COALESCE($5, jumlahporsi),
      id_sppg      = COALESCE($6, id_sppg),
      id_kelurahan = COALESCE($7, id_kelurahan),
      tanggal_pemberian = COALESCE($8, tanggal_pemberian),
      isactive     = COALESCE($9, isactive),
      statuschangedat = NOW()
    WHERE id_sasaran = $10 AND datedeleted IS NULL
    RETURNING *
  `, [nama, alamat, latitude, longitude, jumlahporsi, id_sppg, id_kelurahan, tanggal_pemberian,
      isactive !== undefined ? isactive : null, id]);
  return result.rows[0] || null;
}

/**
 * Soft-delete a Sasaran by id.
 */
async function softDelete(id) {
  await pool.query(
    'UPDATE sasaran SET datedeleted = NOW(), isactive = FALSE WHERE id_sasaran = $1',
    [id]
  );
}

/**
 * Fetch all Sasaran rows for export (with SPPG, kelurahan, kecamatan).
 */
async function findAllForExport() {
  const result = await pool.query(`
    SELECT sa.*, sp.nama AS sppg_nama, kel.nama AS kelurahan_nama, kec.nama AS kecamatan_nama
    FROM sasaran sa
    LEFT JOIN sppg sp ON sa.id_sppg = sp.id_sppg
    LEFT JOIN kelurahan kel ON sa.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE sa.datedeleted IS NULL
    ORDER BY sp.nama, sa.nama
  `);
  return result.rows;
}

/**
 * Batch upsert Sasaran rows inside an existing transaction client.
 * Conflict key: (LOWER(TRIM(nama)), id_sppg) WHERE datedeleted IS NULL
 *   (requires uidx_sasaran_nama_sppg partial index from migration 002)
 *
 * TODO: Replace name-based conflict key with NPSN (National School ID /
 *       Nomor Pokok Sekolah Nasional) when school data includes it.
 *
 * @param {object}   client  pg PoolClient (inside BEGIN…COMMIT)
 * @param {object[]} rows    Array of { id_sppg, id_kelurahan, nama, alamat, latitude, longitude, jumlahporsi }
 * @returns {Promise<{ inserted: number, updated: number }>}
 */
async function upsertBatch(client, rows) {
  if (!rows.length) return { inserted: 0, updated: 0 };

  let inserted = 0;
  let updated  = 0;

  for (const row of rows) {
    const res = await client.query(`
      INSERT INTO sasaran (id_sppg, id_kelurahan, nama, alamat, latitude, longitude, jumlahporsi, isactive)
      VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE)
      ON CONFLICT (LOWER(TRIM(nama)), id_sppg) WHERE datedeleted IS NULL
      DO UPDATE SET
        jumlahporsi     = COALESCE(EXCLUDED.jumlahporsi, sasaran.jumlahporsi),
        latitude        = EXCLUDED.latitude,
        longitude       = EXCLUDED.longitude,
        alamat          = COALESCE(EXCLUDED.alamat, sasaran.alamat),
        statuschangedat = NOW()
      RETURNING (xmax = 0) AS is_insert
    `, [
      row.id_sppg      || null,
      row.id_kelurahan || null,
      row.nama,
      row.alamat       || row.nama,
      row.latitude     != null && !isNaN(row.latitude)  ? row.latitude  : null,
      row.longitude    != null && !isNaN(row.longitude) ? row.longitude : null,
      row.jumlahporsi  != null ? parseInt(row.jumlahporsi) : null,
    ]);

    if (res.rows[0]?.is_insert) inserted++;
    else                         updated++;
  }

  return { inserted, updated };
}

module.exports = { findAll, findDuplicate, create, update, softDelete, findAllForExport, upsertBatch };

