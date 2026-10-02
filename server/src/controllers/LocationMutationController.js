// Handler operasi CRUD (Create, Read, Update, Delete) untuk entitas Koperasi, Pasar, dan Buruan SAE
// Mendukung upsert pintar (mencegah data ganda dengan validasi nama + kelurahan) dan soft-delete

const { handle } = require('../middleware/errorHandler');
const pool = require('../database/connection');
const { sanitizeCoord } = require('../utils/coordHelper');

// Helper: konversi nilai koordinat lintang/bujur menjadi tipe floating point yang aman
function parseCoord(v, isLat = true) {
  return sanitizeCoord(v, isLat);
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
  `, [nama.trim(), alamat || null, parseCoord(latitude, true), parseCoord(longitude, false), id_kelurahan || null]);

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
    parseCoord(latitude, true), parseCoord(longitude, false),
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
  `, [nama.trim(), alamat || null, parseCoord(latitude, true), parseCoord(longitude, false), id_kelurahan || null]);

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
    parseCoord(latitude, true), parseCoord(longitude, false),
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

// Helper: simpan komoditas Buruan SAE ke tabel bahan_baku + buruan_sae_bahan_baku
// Setiap komoditas dengan nama baru di-upsert ke bahan_baku, lalu relasi ke buruan disimpan.
async function upsertKomoditasBuruan(client, id_buruan, komoditi) {
  if (!Array.isArray(komoditi) || komoditi.length === 0) return;

  // Hapus dulu seluruh relasi komoditi lama (hard delete baris junction)
  await client.query(
    'DELETE FROM buruan_sae_bahan_baku WHERE id_buruan = $1',
    [id_buruan]
  );

  for (const k of komoditi) {
    const namaBahan = (k.nama || k.komoditi || k.nama_komoditi || '').trim();
    if (!namaBahan) continue;
    const jenisBahan = k.jenis || null;
    const rawProd = k.rata2produksi ?? k.total ?? k.volume;
    const parsedProd = rawProd != null ? parseFloat(String(rawProd).replace(',', '.')) : null;
    const rata2produksi = parsedProd != null && !isNaN(parsedProd) ? parsedProd : null;
    const is_kg = k.is_kg != null ? k.is_kg : true;

    // Cari atau buat entri di tabel master bahan_baku (find-or-create)
    let bahanRes = await client.query(
      `SELECT id_bahan FROM bahan_baku WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL LIMIT 1`,
      [namaBahan]
    );
    if (!bahanRes.rows.length) {
      bahanRes = await client.query(
        `INSERT INTO bahan_baku (nama, jenis) VALUES ($1, $2) RETURNING id_bahan`,
        [namaBahan, jenisBahan]
      );
    } else if (jenisBahan) {
      // Update jenis jika sudah ada dan jenis baru diberikan
      await client.query(
        `UPDATE bahan_baku SET jenis = $1 WHERE id_bahan = $2`,
        [jenisBahan, bahanRes.rows[0].id_bahan]
      );
    }

    const id_bahan = bahanRes.rows[0]?.id_bahan;
    if (!id_bahan) continue;

    // Simpan relasi buruan ↔ bahan_baku
    await client.query(`
      INSERT INTO buruan_sae_bahan_baku (id_buruan, id_bahan, rata2produksi, is_kg)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (id_buruan, id_bahan) DO UPDATE SET
        rata2produksi = EXCLUDED.rata2produksi,
        is_kg         = EXCLUDED.is_kg,
        datedeleted   = NULL
    `, [id_buruan, id_bahan, rata2produksi, is_kg]);
  }
}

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
    `, [nama.trim(), alamat || null, parseCoord(latitude, true), parseCoord(longitude, false), id_kelurahan || null]);

    const buruan = result.rows[0];

    // 2. Simpan daftar komoditi pangan terkait ke tabel yang benar (bahan_baku + buruan_sae_bahan_baku)
    await upsertKomoditasBuruan(client, buruan.id_buruan, komoditi);

    await client.query('COMMIT');
    return res.status(buruan.is_insert ? 201 : 200).json(buruan);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
});

// Memperbarui data titik Buruan SAE beserta komoditi berdasarkan ID
exports.updateBuruanSae = handle(async (req, res) => {
  const { id } = req.params;
  const { nama, alamat, latitude, longitude, id_kelurahan, isactive, komoditi } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Update data induk Buruan SAE
    const result = await client.query(`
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
      parseCoord(latitude, true), parseCoord(longitude, false),
      id_kelurahan || null,
      isactive != null ? isactive : null,
      id
    ]);

    if (!result.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ error: 'Buruan SAE tidak ditemukan' });
    }

    // 2. Perbarui daftar komoditi jika disertakan dalam request
    if (komoditi !== undefined) {
      await upsertKomoditasBuruan(client, parseInt(id), komoditi);
    }

    await client.query('COMMIT');
    res.json(result.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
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
