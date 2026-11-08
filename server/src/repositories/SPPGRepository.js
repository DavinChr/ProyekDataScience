// Query database untuk domain Satuan Pelayanan Pangan Gizi (SPPG)
// Mengelola operasi pencarian, penambahan, pembaruan, soft-delete, dan batch upsert data SPPG

const pool = require('../database/connection');

// Mengambil seluruh data SPPG aktif/semua dengan relasi nama kelurahan dan kecamatan
async function findAll(aktif) {
  let whereClause = 's.datedeleted IS NULL';
  if (aktif === 'true') whereClause += ' AND s.isactive = TRUE';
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
      s.nama_yayasan,
      s.email_kepala,
      s.nohp_kepala,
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

// Memeriksa keberadaan nama SPPG ganda di database (case-insensitive)
async function findDuplicateByName(nama) {
  const result = await pool.query(
    'SELECT id_sppg, nama FROM sppg WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL',
    [nama.trim()]
  );
  return result.rows[0] || null;
}

// Menambahkan data unit SPPG baru ke database
async function create({ userId, id_kelurahan, nama, nama_kepala, alamat, latitude, longitude,
  waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi,
  nama_yayasan, email_kepala, nohp_kepala }) {
  const result = await pool.query(`
    INSERT INTO sppg (id_user, id_kelurahan, nama, nama_kepala, alamat, latitude, longitude,
                      waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi, 
                      nama_yayasan, email_kepala, nohp_kepala, isactive)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13, TRUE)
    RETURNING *
  `, [userId, id_kelurahan, nama, nama_kepala, alamat, latitude, longitude,
    waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi,
    nama_yayasan, email_kepala, nohp_kepala]);
  return result.rows[0];
}

// Memperbarui atribut data SPPG yang sudah ada berdasarkan id_sppg
async function update(id, { nama, nama_kepala, alamat, latitude, longitude, id_kelurahan,
  waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi, isactive,
  nama_yayasan, email_kepala, nohp_kepala }) {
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
      nama_yayasan = COALESCE($11, nama_yayasan),
      email_kepala = COALESCE($12, email_kepala),
      nohp_kepala = COALESCE($13, nohp_kepala),
      statuschangedat = NOW()
    WHERE id_sppg = $14 AND datedeleted IS NULL
    RETURNING *
  `, [nama, nama_kepala, alamat, latitude, longitude, id_kelurahan,
    waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi,
    isactive !== undefined ? isactive : null,
    nama_yayasan, email_kepala, nohp_kepala,
    id]);
  return result.rows[0] || null;
}

// Menghapus lunak (soft-delete) data SPPG dengan menandai datedeleted dan isactive = false
async function softDelete(id) {
  await pool.query(
    'UPDATE sppg SET datedeleted = NOW(), isactive = FALSE WHERE id_sppg = $1',
    [id]
  );
}

// Mengambil seluruh data SPPG lengkap untuk kebutuhan ekspor Excel
async function findAllForExport() {
  const result = await pool.query(`
    SELECT s.*, kel.nama AS kelurahan_nama, kec.nama AS kecamatan_nama,
           COALESCE((SELECT SUM(sa.jumlahporsi) FROM sasaran sa WHERE sa.id_sppg = s.id_sppg AND sa.datedeleted IS NULL), 0) AS total_siswa
    FROM sppg s
    LEFT JOIN kelurahan kel ON s.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE s.datedeleted IS NULL
    ORDER BY s.nama
  `);
  return result.rows;
}

// Batch upsert baris data SPPG di dalam transaksi (kunci konflik: LOWER(TRIM(nama)))
async function upsertBatch(client, rows) {
  if (!rows.length) return { inserted: 0, updated: 0 };

  let inserted = 0;
  let updated = 0;

  for (const row of rows) {
    const res = await client.query(`
      INSERT INTO sppg (id_kelurahan, nama, nama_kepala, alamat, latitude, longitude, isactive)
      VALUES ($1, $2, $3, $4, $5, $6, TRUE)
      ON CONFLICT (LOWER(TRIM(nama))) WHERE datedeleted IS NULL
      DO UPDATE SET
        latitude    = EXCLUDED.latitude,
        longitude   = EXCLUDED.longitude,
        nama_kepala = COALESCE(EXCLUDED.nama_kepala, sppg.nama_kepala),
        alamat      = COALESCE(EXCLUDED.alamat, sppg.alamat),
        statuschangedat = NOW()
      RETURNING (xmax = 0) AS is_insert
    `, [
      row.id_kelurahan || null,
      row.nama,
      row.nama_kepala || null,
      row.alamat || row.nama,
      row.latitude != null && !isNaN(row.latitude) ? row.latitude : null,
      row.longitude != null && !isNaN(row.longitude) ? row.longitude : null,
    ]);

    if (res.rows[0]?.is_insert) inserted++;
    else updated++;
  }

  return { inserted, updated };
}

// Menghapus lunak (soft-delete) banyak data SPPG sekaligus berdasarkan array ID
async function bulkSoftDelete(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return { deleted: 0, ids: [] };
  const intIds = ids.map(id => parseInt(id)).filter(id => !isNaN(id));
  if (!intIds.length) return { deleted: 0, ids: [] };

  const result = await pool.query(
    'UPDATE sppg SET datedeleted = NOW(), isactive = FALSE WHERE id_sppg = ANY($1::int[]) AND datedeleted IS NULL RETURNING id_sppg',
    [intIds]
  );
  return { deleted: result.rowCount, ids: result.rows.map(r => r.id_sppg) };
}

module.exports = { findAll, findDuplicateByName, create, update, softDelete, findAllForExport, upsertBatch, bulkSoftDelete };

