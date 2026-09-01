// Handler operasi CRUD (Create, Read, Update, Delete) untuk entitas Koperasi, Pasar, dan Buruan SAE
// Mendukung upsert pintar (mencegah data ganda dengan validasi nama + kelurahan) dan soft-delete

const { handle } = require('../middleware/errorHandler');
const pool = require('../database/connection');

// Helper: konversi nilai koordinat lintang/bujur menjadi tipe floating point yang aman
function parseCoord(v) {
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}

// ─────────────────────────────────────────────────────────────────────────────
// KOPERASI
// ─────────────────────────────────────────────────────────────────────────────

// Menambah atau memperbarui (upsert) data Koperasi berdasarkan nama dan kelurahan
exports.createKoperasi = handle(async (req, res) => {
  const { nama, alamat, latitude, longitude, id_kelurahan } = req.body;
  if (!nama) return res.status(400).json({ error: 'nama wajib diisi' });

  const result = await pool.query(`
    INSERT INTO koperasi (nama, alamat, latitude, longitude, id_kelurahan, isactive, statuschangedat)
    VALUES ($1, $2, $3, $4, $5, TRUE, NOW())
    ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
    DO UPDATE SET
      alamat          = COALESCE(EXCLUDED.alamat, koperasi.alamat),
      latitude        = COALESCE(EXCLUDED.latitude, koperasi.latitude),
      longitude       = COALESCE(EXCLUDED.longitude, koperasi.longitude),
      statuschangedat = NOW()
    RETURNING *, (xmax = 0) AS is_insert
  `, [nama.trim(), alamat || null, parseCoord(latitude), parseCoord(longitude), id_kelurahan || null]);

  const row = result.rows[0];
  return res.status(row.is_insert ? 201 : 200).json(row);
});

// Memperbarui atribut data Koperasi berdasarkan ID
exports.updateKoperasi = handle(async (req, res) => {
  const { id } = req.params;
  const { nama, alamat, latitude, longitude, id_kelurahan, isactive } = req.body;

  const result = await pool.query(`
    UPDATE koperasi SET
      nama            = COALESCE($1, nama),
      alamat          = COALESCE($2, alamat),
      latitude        = COALESCE($3, latitude),
      longitude       = COALESCE($4, longitude),
      id_kelurahan    = COALESCE($5, id_kelurahan),
      isactive        = COALESCE($6, isactive),
      statuschangedat = NOW()
    WHERE id_koperasi = $7 AND datedeleted IS NULL
    RETURNING *
  `, [
    nama?.trim() || null, alamat || null,
    parseCoord(latitude), parseCoord(longitude),
    id_kelurahan || null,
    isactive != null ? isactive : null,
    id
  ]);

  if (!result.rows.length) return res.status(404).json({ error: 'Koperasi tidak ditemukan' });
  res.json(result.rows[0]);
});

// Menghapus lunak (soft-delete) data Koperasi
exports.deleteKoperasi = handle(async (req, res) => {
  const { id } = req.params;
  const result = await pool.query(`
    UPDATE koperasi SET datedeleted = NOW(), isactive = FALSE
    WHERE id_koperasi = $1 AND datedeleted IS NULL
    RETURNING id_koperasi
  `, [id]);

  if (!result.rows.length) return res.status(404).json({ error: 'Koperasi tidak ditemukan' });
  res.json({ success: true, id_koperasi: parseInt(id) });
});

// ─────────────────────────────────────────────────────────────────────────────
// PASAR
// ─────────────────────────────────────────────────────────────────────────────

// Menambah atau memperbarui (upsert) data Pasar berdasarkan nama dan kelurahan
exports.createPasar = handle(async (req, res) => {
  const { nama, alamat, latitude, longitude, id_kelurahan } = req.body;
  if (!nama) return res.status(400).json({ error: 'nama wajib diisi' });

  const result = await pool.query(`
    INSERT INTO pasar (nama, alamat, latitude, longitude, id_kelurahan, isactive, statuschangedat)
    VALUES ($1, $2, $3, $4, $5, TRUE, NOW())
    ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
    DO UPDATE SET
      alamat          = COALESCE(EXCLUDED.alamat, pasar.alamat),
      latitude        = COALESCE(EXCLUDED.latitude, pasar.latitude),
      longitude       = COALESCE(EXCLUDED.longitude, pasar.longitude),
      statuschangedat = NOW()
    RETURNING *, (xmax = 0) AS is_insert
  `, [nama.trim(), alamat || null, parseCoord(latitude), parseCoord(longitude), id_kelurahan || null]);

  const row = result.rows[0];
  return res.status(row.is_insert ? 201 : 200).json(row);
});

// Memperbarui data atribut Pasar berdasarkan ID
exports.updatePasar = handle(async (req, res) => {
  const { id } = req.params;
  const { nama, alamat, latitude, longitude, id_kelurahan, isactive } = req.body;

  const result = await pool.query(`
    UPDATE pasar SET
      nama            = COALESCE($1, nama),
      alamat          = COALESCE($2, alamat),
      latitude        = COALESCE($3, latitude),
      longitude       = COALESCE($4, longitude),
      id_kelurahan    = COALESCE($5, id_kelurahan),
      isactive        = COALESCE($6, isactive),
      statuschangedat = NOW()
    WHERE id_pasar = $7 AND datedeleted IS NULL
    RETURNING *
  `, [
    nama?.trim() || null, alamat || null,
    parseCoord(latitude), parseCoord(longitude),
    id_kelurahan || null,
    isactive != null ? isactive : null,
    id
  ]);

  if (!result.rows.length) return res.status(404).json({ error: 'Pasar tidak ditemukan' });
  res.json(result.rows[0]);
});

// Menghapus lunak (soft-delete) data Pasar
exports.deletePasar = handle(async (req, res) => {
  const { id } = req.params;
  const result = await pool.query(`
    UPDATE pasar SET datedeleted = NOW(), isactive = FALSE
    WHERE id_pasar = $1 AND datedeleted IS NULL
    RETURNING id_pasar
  `, [id]);

  if (!result.rows.length) return res.status(404).json({ error: 'Pasar tidak ditemukan' });
  res.json({ success: true, id_pasar: parseInt(id) });
});

// ─────────────────────────────────────────────────────────────────────────────
// BURUAN SAE
// ─────────────────────────────────────────────────────────────────────────────

// Menambah atau memperbarui (upsert) titik Buruan SAE beserta daftar komoditi tanamannya
exports.createBuruanSae = handle(async (req, res) => {
  const { nama, alamat, latitude, longitude, id_kelurahan, komoditi } = req.body;
  if (!nama) return res.status(400).json({ error: 'nama wajib diisi' });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Simpan atau perbarui entitas induk Buruan SAE
    const result = await client.query(`
      INSERT INTO buruan_sae (nama, alamat, latitude, longitude, id_kelurahan, isactive, statuschangedat)
      VALUES ($1, $2, $3, $4, $5, TRUE, NOW())
      ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0)) WHERE datedeleted IS NULL
      DO UPDATE SET
        alamat          = COALESCE(EXCLUDED.alamat, buruan_sae.alamat),
        latitude        = COALESCE(EXCLUDED.latitude, buruan_sae.latitude),
        longitude       = COALESCE(EXCLUDED.longitude, buruan_sae.longitude),
        statuschangedat = NOW()
      RETURNING *, (xmax = 0) AS is_insert
    `, [nama.trim(), alamat || null, parseCoord(latitude), parseCoord(longitude), id_kelurahan || null]);

    const buruan = result.rows[0];

    // 2. Simpan daftar komoditi pangan terkait jika disertakan
    if (Array.isArray(komoditi) && komoditi.length > 0) {
      for (const k of komoditi) {
        if (!k.nama_komoditi) continue;
        await client.query(`
          INSERT INTO buruan_sae_komoditi (id_buruan, nama_komoditi, jenis, volume, satuan)
          VALUES ($1, $2, $3, $4, $5)
          ON CONFLICT (id_buruan, LOWER(TRIM(nama_komoditi))) WHERE datedeleted IS NULL
          DO UPDATE SET
            jenis   = COALESCE(EXCLUDED.jenis, buruan_sae_komoditi.jenis),
            volume  = COALESCE(EXCLUDED.volume, buruan_sae_komoditi.volume),
            satuan  = COALESCE(EXCLUDED.satuan, buruan_sae_komoditi.satuan)
        `, [buruan.id_buruan, k.nama_komoditi.trim(), k.jenis || null, parseFloat(k.volume) || null, k.satuan || null]);
      }
    }

    await client.query('COMMIT');
    return res.status(buruan.is_insert ? 201 : 200).json(buruan);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
});

// Memperbarui data titik Buruan SAE berdasarkan ID
exports.updateBuruanSae = handle(async (req, res) => {
  const { id } = req.params;
  const { nama, alamat, latitude, longitude, id_kelurahan, isactive } = req.body;

  const result = await pool.query(`
    UPDATE buruan_sae SET
      nama            = COALESCE($1, nama),
      alamat          = COALESCE($2, alamat),
      latitude        = COALESCE($3, latitude),
      longitude       = COALESCE($4, longitude),
      id_kelurahan    = COALESCE($5, id_kelurahan),
      isactive        = COALESCE($6, isactive),
      statuschangedat = NOW()
    WHERE id_buruan = $7 AND datedeleted IS NULL
    RETURNING *
  `, [
    nama?.trim() || null, alamat || null,
    parseCoord(latitude), parseCoord(longitude),
    id_kelurahan || null,
    isactive != null ? isactive : null,
    id
  ]);

  if (!result.rows.length) return res.status(404).json({ error: 'Buruan SAE tidak ditemukan' });
  res.json(result.rows[0]);
});

// Menghapus lunak (soft-delete) data Buruan SAE
exports.deleteBuruanSae = handle(async (req, res) => {
  const { id } = req.params;
  const result = await pool.query(`
    UPDATE buruan_sae SET datedeleted = NOW(), isactive = FALSE
    WHERE id_buruan = $1 AND datedeleted IS NULL
    RETURNING id_buruan
  `, [id]);

  if (!result.rows.length) return res.status(404).json({ error: 'Buruan SAE tidak ditemukan' });
  res.json({ success: true, id_buruan: parseInt(id) });
});
