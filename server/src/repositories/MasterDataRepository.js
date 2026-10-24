// server/src/repositories/MasterDataRepository.js — Akses basis data untuk Master JENIS & KOMODITAS
const pool = require('../database/connection');

// Mengambil seluruh master jenis (kategori) dengan filter status opsional
async function findAllJenis({ status = 'ACTIVE' } = {}) {
  const conditions = [];
  const params = [];

  if (status && status !== 'ALL') {
    params.push(status);
    conditions.push(`status = $${params.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const query = `
    SELECT id, kode, nama, status, created_at, updated_at
    FROM master_jenis
    ${whereClause}
    ORDER BY nama ASC
  `;

  const result = await pool.query(query, params);
  return result.rows;
}

// Mengambil satu jenis berdasarkan ID
async function findJenisById(id) {
  const result = await pool.query(
    'SELECT id, kode, nama, status, created_at, updated_at FROM master_jenis WHERE id = $1',
    [id]
  );
  return result.rows[0] || null;
}

// Mengambil satu jenis berdasarkan Nama (case-insensitive)
async function findJenisByNama(nama) {
  if (!nama) return null;
  const result = await pool.query(
    'SELECT id, kode, nama, status, created_at, updated_at FROM master_jenis WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1))',
    [nama.trim()]
  );
  return result.rows[0] || null;
}

// Mengambil seluruh master komoditas dengan opsi filter jenis_id, nama jenis, dan status
// Mendukung relasi Many-to-Many melalui junction table master_komoditas_jenis
async function findAllKomoditas({ jenis_id, jenis, status = 'ACTIVE' } = {}) {
  const conditions = [];
  const params = [];

  if (status && status !== 'ALL') {
    params.push(status);
    conditions.push(`k.status = $${params.length}`);
  }

  if (jenis_id) {
    params.push(parseInt(jenis_id));
    conditions.push(`EXISTS (
      SELECT 1 FROM master_komoditas_jenis mkj_sub
      WHERE mkj_sub.komoditas_id = k.id AND mkj_sub.jenis_id = $${params.length}
    )`);
  }

  if (jenis) {
    params.push(jenis.trim());
    conditions.push(`EXISTS (
      SELECT 1 FROM master_komoditas_jenis mkj_sub
      JOIN master_jenis j_sub ON mkj_sub.jenis_id = j_sub.id
      WHERE mkj_sub.komoditas_id = k.id AND LOWER(TRIM(j_sub.nama)) = LOWER(TRIM($${params.length}))
    )`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const query = `
    SELECT
      k.id,
      k.kode,
      k.nama,
      k.status,
      COALESCE(
        json_agg(
          json_build_object('id', j.id, 'kode', j.kode, 'nama', j.nama)
          ORDER BY j.nama
        ) FILTER (WHERE j.id IS NOT NULL),
        '[]'::json
      ) AS jenis_list,
      string_agg(j.nama, ', ' ORDER BY j.nama) AS jenis,
      MIN(j.id) AS jenis_id,
      k.created_at,
      k.updated_at
    FROM master_komoditas k
    LEFT JOIN master_komoditas_jenis mkj ON k.id = mkj.komoditas_id
    LEFT JOIN master_jenis j ON mkj.jenis_id = j.id
    ${whereClause}
    GROUP BY k.id, k.kode, k.nama, k.status, k.created_at, k.updated_at
    ORDER BY k.nama ASC
  `;

  const result = await pool.query(query, params);
  return result.rows;
}

// Mengambil satu komoditas berdasarkan ID
async function findKomoditasById(id) {
  const result = await pool.query(`
    SELECT
      k.id,
      k.kode,
      k.nama,
      k.status,
      COALESCE(
        json_agg(
          json_build_object('id', j.id, 'kode', j.kode, 'nama', j.nama)
          ORDER BY j.nama
        ) FILTER (WHERE j.id IS NOT NULL),
        '[]'::json
      ) AS jenis_list,
      string_agg(j.nama, ', ' ORDER BY j.nama) AS jenis,
      MIN(j.id) AS jenis_id,
      k.created_at,
      k.updated_at
    FROM master_komoditas k
    LEFT JOIN master_komoditas_jenis mkj ON k.id = mkj.komoditas_id
    LEFT JOIN master_jenis j ON mkj.jenis_id = j.id
    WHERE k.id = $1
    GROUP BY k.id, k.kode, k.nama, k.status, k.created_at, k.updated_at
  `, [id]);
  return result.rows[0] || null;
}

// Mengambil komoditas berdasarkan nama (case-insensitive)
async function findKomoditasByNama(nama) {
  if (!nama) return null;
  const result = await pool.query(`
    SELECT
      k.id,
      k.kode,
      k.nama,
      k.status,
      COALESCE(
        json_agg(
          json_build_object('id', j.id, 'kode', j.kode, 'nama', j.nama)
          ORDER BY j.nama
        ) FILTER (WHERE j.id IS NOT NULL),
        '[]'::json
      ) AS jenis_list,
      string_agg(j.nama, ', ' ORDER BY j.nama) AS jenis,
      MIN(j.id) AS jenis_id,
      k.created_at,
      k.updated_at
    FROM master_komoditas k
    LEFT JOIN master_komoditas_jenis mkj ON k.id = mkj.komoditas_id
    LEFT JOIN master_jenis j ON mkj.jenis_id = j.id
    WHERE LOWER(TRIM(k.nama)) = LOWER(TRIM($1))
    GROUP BY k.id, k.kode, k.nama, k.status, k.created_at, k.updated_at
    LIMIT 1
  `, [nama.trim()]);
  return result.rows[0] || null;
}

// CRUD Ready helpers untuk pengembangan modul Admin di masa depan
async function createJenis({ kode, nama, status = 'ACTIVE' }) {
  const result = await pool.query(
    'INSERT INTO master_jenis (kode, nama, status) VALUES ($1, $2, $3) RETURNING *',
    [kode.trim(), nama.trim(), status]
  );
  return result.rows[0];
}

async function updateJenis(id, { kode, nama, status }) {
  const result = await pool.query(`
    UPDATE master_jenis SET
      kode = COALESCE($1, kode),
      nama = COALESCE($2, nama),
      status = COALESCE($3, status),
      updated_at = NOW()
    WHERE id = $4
    RETURNING *
  `, [kode ? kode.trim() : null, nama ? nama.trim() : null, status || null, id]);
  return result.rows[0] || null;
}

// CRUD Ready helpers untuk master komoditas
async function createKomoditas({ kode, nama, jenis_ids = [], status = 'ACTIVE' }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(
      'INSERT INTO master_komoditas (kode, nama, status) VALUES ($1, $2, $3) RETURNING *',
      [kode.trim(), nama.trim(), status]
    );
    const komoditas = result.rows[0];

    if (Array.isArray(jenis_ids) && jenis_ids.length > 0) {
      for (const jId of jenis_ids) {
        await client.query(
          'INSERT INTO master_komoditas_jenis (komoditas_id, jenis_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [komoditas.id, parseInt(jId)]
        );
      }
    }

    await client.query('COMMIT');
    return komoditas;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function updateKomoditas(id, { kode, nama, jenis_ids, status }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await client.query(`
      UPDATE master_komoditas SET
        kode = COALESCE($1, kode),
        nama = COALESCE($2, nama),
        status = COALESCE($3, status),
        updated_at = NOW()
      WHERE id = $4
      RETURNING *
    `, [
      kode ? kode.trim() : null,
      nama ? nama.trim() : null,
      status || null,
      id
    ]);

    if (Array.isArray(jenis_ids)) {
      await client.query('DELETE FROM master_komoditas_jenis WHERE komoditas_id = $1', [id]);
      for (const jId of jenis_ids) {
        await client.query(
          'INSERT INTO master_komoditas_jenis (komoditas_id, jenis_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [id, parseInt(jId)]
        );
      }
    }

    await client.query('COMMIT');
    return result.rows[0] || null;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  findAllJenis,
  findJenisById,
  findJenisByNama,
  findAllKomoditas,
  findKomoditasById,
  findKomoditasByNama,
  createJenis,
  updateJenis,
  createKomoditas,
  updateKomoditas,
};
