// Query database untuk domain Sasaran Penerima Manfaat (Sekolah & Lembaga)
// Mengelola data sekolah penerima, jumlah porsi siswa, relasi ke SPPG, dan batch upsert

const pool = require('../database/connection');

// Mengambil seluruh data sasaran dengan join ke tabel sppg, kelurahan, dan kecamatan
async function findAll(aktif, id_sppg) {
  const conditions = ['sa.datedeleted IS NULL'];
  const params = [];

  if (aktif === 'true') {
    conditions.push('sa.isactive = TRUE');
  } else if (aktif === 'false') {
    conditions.push('sa.isactive = FALSE');
  }

  if (id_sppg !== undefined && id_sppg !== null && id_sppg !== '') {
    const parsedId = parseInt(id_sppg, 10);
    if (!isNaN(parsedId)) {
      params.push(parsedId);
      conditions.push(`sa.id_sppg = $${params.length}`);
    } else {
      conditions.push('1 = 0');
    }
  }

  const whereClause = conditions.join(' AND ');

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
  `, params);
  return result.rows;
}

// Memeriksa keberadaan data sekolah ganda pada SPPG yang sama (composite key: nama + id_sppg)
async function findDuplicate(nama, id_sppg) {
  const dupQuery = id_sppg
    ? 'SELECT id_sasaran, nama FROM sasaran WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND id_sppg = $2 AND datedeleted IS NULL'
    : 'SELECT id_sasaran, nama FROM sasaran WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND id_sppg IS NULL AND datedeleted IS NULL';
  const dupParams = id_sppg ? [nama.trim(), id_sppg] : [nama.trim()];
  const result = await pool.query(dupQuery, dupParams);
  return result.rows[0] || null;
}

// Menambahkan data sasaran sekolah baru
async function create({ id_sppg, id_kelurahan, id_lokasi, nama, alamat, latitude, longitude, jumlahporsi, tanggal_pemberian, isactive }) {
  const isActiveVal = isactive !== undefined ? isactive : true;
  const result = await pool.query(`
    INSERT INTO sasaran (id_sppg, id_kelurahan, id_lokasi, nama, alamat, latitude, longitude, jumlahporsi, tanggal_pemberian, isactive)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    RETURNING *
  `, [id_sppg, id_kelurahan, id_lokasi, nama, alamat, latitude, longitude, jumlahporsi, tanggal_pemberian, isActiveVal]);
  return result.rows[0];
}

// Memperbarui atribut data sasaran sekolah berdasarkan id_sasaran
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

// Mengambil satu data sasaran sekolah berdasarkan ID
async function findById(id) {
  const result = await pool.query(
    'SELECT * FROM sasaran WHERE id_sasaran = $1 AND datedeleted IS NULL',
    [parseInt(id)]
  );
  return result.rows[0] || null;
}

// Menghapus lunak (soft-delete) data sasaran sekolah
async function softDelete(id) {
  await pool.query(
    'UPDATE sasaran SET datedeleted = NOW(), isactive = FALSE WHERE id_sasaran = $1',
    [id]
  );
}

// Mengambil seluruh data sasaran sekolah lengkap untuk ekspor Excel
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

// Batch upsert baris data sasaran sekolah di dalam transaksi (kunci konflik: LOWER(TRIM(nama)) + id_sppg)
async function upsertBatch(client, rows) {
  if (!rows.length) return { inserted: 0, updated: 0 };

  let inserted = 0;
  let updated = 0;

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
      row.id_sppg || null,
      row.id_kelurahan || null,
      row.nama,
      row.alamat || row.nama,
      row.latitude != null && !isNaN(row.latitude) ? row.latitude : null,
      row.longitude != null && !isNaN(row.longitude) ? row.longitude : null,
      row.jumlahporsi != null ? parseInt(row.jumlahporsi) : null,
    ]);

    if (res.rows[0]?.is_insert) inserted++;
    else updated++;
  }

  return { inserted, updated };
}

// Menghapus lunak (soft-delete) banyak data sasaran sekaligus berdasarkan array ID
async function bulkSoftDelete(ids) {
  if (!Array.isArray(ids) || ids.length === 0) return { deleted: 0, ids: [] };
  const intIds = ids.map(id => parseInt(id)).filter(id => !isNaN(id));
  if (!intIds.length) return { deleted: 0, ids: [] };

  const result = await pool.query(
    'UPDATE sasaran SET datedeleted = NOW(), isactive = FALSE WHERE id_sasaran = ANY($1::int[]) AND datedeleted IS NULL RETURNING id_sasaran',
    [intIds]
  );
  return { deleted: result.rowCount, ids: result.rows.map(r => r.id_sasaran) };
}

module.exports = { findAll, findById, findDuplicate, create, update, softDelete, findAllForExport, upsertBatch, bulkSoftDelete };

