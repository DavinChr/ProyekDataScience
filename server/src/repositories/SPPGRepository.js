// repositories/SPPGRepository.js — Database queries for SPPG domain
// ─────────────────────────────────────────────────────────────────────────────
const pool = require('../database/connection');

/**
 * Fetch all SPPG rows with kelurahan & kecamatan joins.
 * @param {'true'|'false'|undefined} aktif  Filter by isactive
 */
async function findAll(aktif) {
  let whereClause = 's.datedeleted IS NULL';
  if (aktif === 'true')  whereClause += ' AND s.isactive = TRUE';
  if (aktif === 'false') whereClause += ' AND s.isactive = FALSE';

  const result = await pool.query(`
    SELECT
      s.id_sppg,
      s.nama,
      s.nama_kepala,
      s.alamat,
      s.latitude,
      s.longitude,
      s.waktu_masak,
      s.waktu_mulai_distribusi,
      s.waktu_selesai_distribusi,
      s.isactive,
      s.datecreated,
      kel.nama       AS kelurahan_nama,
      kec.nama       AS kecamatan_nama,
      kec.id_kecamatan,
      kel.id_kelurahan
    FROM sppg s
    LEFT JOIN kelurahan kel ON s.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE ${whereClause}
    ORDER BY s.nama
  `);
  return result.rows;
}

/**
 * Check for a duplicate SPPG by name (case-insensitive, trimmed).
 * Returns the existing row or null.
 */
async function findDuplicateByName(nama) {
  const result = await pool.query(
    'SELECT id_sppg, nama FROM sppg WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL',
    [nama.trim()]
  );
  return result.rows[0] || null;
}

/**
 * Insert a new SPPG. Returns the created row.
 */
async function create({ userId, id_kelurahan, nama, nama_kepala, alamat, latitude, longitude,
                        waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi }) {
  const result = await pool.query(`
    INSERT INTO sppg (id_user, id_kelurahan, nama, nama_kepala, alamat, latitude, longitude,
                      waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi, isactive)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, TRUE)
    RETURNING *
  `, [userId, id_kelurahan, nama, nama_kepala, alamat, latitude, longitude,
      waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi]);
  return result.rows[0];
}

/**
 * Update an existing SPPG by id. Returns updated row or null (not found).
 */
async function update(id, { nama, nama_kepala, alamat, latitude, longitude, id_kelurahan,
                             waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi, isactive }) {
  const result = await pool.query(`
    UPDATE sppg SET
      nama = COALESCE($1, nama),
      nama_kepala = COALESCE($2, nama_kepala),
      alamat = COALESCE($3, alamat),
      latitude = COALESCE($4, latitude),
      longitude = COALESCE($5, longitude),
      id_kelurahan = COALESCE($6, id_kelurahan),
      waktu_masak = COALESCE($7, waktu_masak),
      waktu_mulai_distribusi = COALESCE($8, waktu_mulai_distribusi),
      waktu_selesai_distribusi = COALESCE($9, waktu_selesai_distribusi),
      isactive = COALESCE($10, isactive),
      statuschangedat = NOW()
    WHERE id_sppg = $11 AND datedeleted IS NULL
    RETURNING *
  `, [nama, nama_kepala, alamat, latitude, longitude, id_kelurahan,
      waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi,
      isactive !== undefined ? isactive : null,
      id]);
  return result.rows[0] || null;
}

/**
 * Soft-delete a SPPG by id.
 */
async function softDelete(id) {
  await pool.query(
    'UPDATE sppg SET datedeleted = NOW(), isactive = FALSE WHERE id_sppg = $1',
    [id]
  );
}

/**
 * Fetch all SPPG rows for export (with kelurahan & kecamatan).
 */
async function findAllForExport() {
  const result = await pool.query(`
    SELECT s.*, kel.nama AS kelurahan_nama, kec.nama AS kecamatan_nama
    FROM sppg s
    LEFT JOIN kelurahan kel ON s.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE s.datedeleted IS NULL
    ORDER BY s.nama
  `);
  return result.rows;
}

module.exports = { findAll, findDuplicateByName, create, update, softDelete, findAllForExport };
