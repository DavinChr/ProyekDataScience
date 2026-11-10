// Handler operasi CRUD (Create, Read, Update, Delete) untuk entitas Koperasi, Pasar, dan Buruan SAE
// Mendukung upsert pintar (mencegah data ganda dengan validasi nama + kelurahan) dan soft-delete

const { handle } = require('../middleware/errorHandler');
const pool = require('../database/connection');
const { sanitizeCoord } = require('../utils/coordHelper');
const MasterDataService = require('../services/MasterDataService');
const AuditLog = require('../repositories/AuditLogRepository');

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
  await AuditLog.createLog({
    id_user: req.userId || null,
    action: row.is_insert ? 'CREATE' : 'UPDATE',
    entity_type: 'koperasi',
    entity_id: row.id_koperasi,
    entity_name: row.nama,
    ip_address: req.ip || null,
    new_values: row,
    note: `${row.is_insert ? 'Menambahkan' : 'Memperbarui'} koperasi: ${row.nama}`,
  });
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
  const row = result.rows[0];
  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'UPDATE',
    entity_type: 'koperasi',
    entity_id: row.id_koperasi,
    entity_name: row.nama,
    ip_address: req.ip || null,
    new_values: row,
    note: `Memperbarui koperasi ID ${id}: ${row.nama}`,
  });
  res.json(row);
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
  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'DELETE',
    entity_type: 'koperasi',
    entity_id: parseInt(id),
    ip_address: req.ip || null,
    note: `Menghapus koperasi ID ${id}`,
  });
  res.json({ success: true, id_koperasi: parseInt(id) });
});

// Menghapus banyak data Koperasi sekaligus (bulk delete)
exports.bulkDeleteKoperasi = handle(async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Body harus berisi array "ids" yang tidak kosong' });
  }
  if (ids.length > 500) {
    return res.status(400).json({ error: 'Maksimal 500 ID per sekali bulk delete' });
  }
  const result = await pool.query(`
    UPDATE koperasi SET datedeleted = NOW(), isactive = FALSE
    WHERE id_koperasi = ANY($1::int[]) AND datedeleted IS NULL
    RETURNING id_koperasi
  `, [ids]);

  const deletedIds = result.rows.map(r => r.id_koperasi);
  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'BULK_DELETE',
    entity_type: 'koperasi',
    ip_address: req.ip || null,
    note: `Menghapus ${deletedIds.length} koperasi (IDs: ${deletedIds.join(', ')})`,
  });

  res.json({ success: true, deleted: deletedIds.length, ids: deletedIds });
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
  await AuditLog.createLog({
    id_user: req.userId || null,
    action: row.is_insert ? 'CREATE' : 'UPDATE',
    entity_type: 'pasar',
    entity_id: row.id_pasar,
    entity_name: row.nama,
    ip_address: req.ip || null,
    new_values: row,
    note: `${row.is_insert ? 'Menambahkan' : 'Memperbarui'} pasar: ${row.nama}`,
  });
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
  const row = result.rows[0];
  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'UPDATE',
    entity_type: 'pasar',
    entity_id: row.id_pasar,
    entity_name: row.nama,
    ip_address: req.ip || null,
    new_values: row,
    note: `Memperbarui pasar ID ${id}: ${row.nama}`,
  });
  res.json(row);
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
  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'DELETE',
    entity_type: 'pasar',
    entity_id: parseInt(id),
    ip_address: req.ip || null,
    note: `Menghapus pasar ID ${id}`,
  });
  res.json({ success: true, id_pasar: parseInt(id) });
});

// Menghapus banyak data Pasar sekaligus (bulk delete)
exports.bulkDeletePasar = handle(async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Body harus berisi array "ids" yang tidak kosong' });
  }
  if (ids.length > 500) {
    return res.status(400).json({ error: 'Maksimal 500 ID per sekali bulk delete' });
  }
  const result = await pool.query(`
    UPDATE pasar SET datedeleted = NOW(), isactive = FALSE
    WHERE id_pasar = ANY($1::int[]) AND datedeleted IS NULL
    RETURNING id_pasar
  `, [ids]);

  const deletedIds = result.rows.map(r => r.id_pasar);
  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'BULK_DELETE',
    entity_type: 'pasar',
    ip_address: req.ip || null,
    note: `Menghapus ${deletedIds.length} pasar (IDs: ${deletedIds.join(', ')})`,
  });

  res.json({ success: true, deleted: deletedIds.length, ids: deletedIds });
});

// ─────────────────────────────────────────────────────────────────────────────
// BURUAN SAE
// ─────────────────────────────────────────────────────────────────────────────

// Helper: validasi relasi jenis ↔ komoditas dan nilai non-negatif komoditi
async function validateKomoditiPayload(komoditi) {
  if (!Array.isArray(komoditi)) return null;

  for (const k of komoditi) {
    const rawProd = k.rata2produksi ?? k.total ?? k.volume;
    if (rawProd != null && rawProd !== '') {
      const parsed = parseFloat(String(rawProd).replace(',', '.'));
      if (isNaN(parsed) || parsed < 0) {
        return 'Total panen komoditas tidak boleh bernilai negatif (< 0)';
      }
    }

    const namaBahan = (k.nama || k.komoditi || k.nama_komoditi || '').trim();
    const jenisBahan = (k.jenis || k.jenis_nama || '').trim();
    const komoditasId = k.id_komoditas || k.komoditas_id || null;
    const jenisId = k.id_jenis || k.jenis_id || k.jenisId || null;

    if (namaBahan || komoditasId) {
      const match = await MasterDataService.validateKomoditasMatch({
        komoditasId,
        komoditasNama: namaBahan,
        jenisId,
        jenisNama: jenisBahan,
      });
      if (!match.valid) {
        return match.error;
      }
    }
  }
  return null;
}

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
    const jenisBahan = (k.jenis || k.jenis_nama || '').trim() || null;
    const rawProd = k.rata2produksi ?? k.total ?? k.volume;
    const parsedProd = rawProd != null ? parseFloat(String(rawProd).replace(',', '.')) : null;
    const rata2produksi = parsedProd != null && !isNaN(parsedProd) ? Math.max(0, parsedProd) : null;
    const is_kg = k.is_kg != null ? k.is_kg : true;

    // Cari referensi master_komoditas jika ada
    const match = await MasterDataService.validateKomoditasMatch({
      komoditasId: k.id_komoditas || k.komoditas_id || null,
      komoditasNama: namaBahan,
      jenisId: k.id_jenis || k.jenis_id || k.jenisId || null,
      jenisNama: jenisBahan
    });

    const id_komoditas = match.komoditas?.id || null;
    const id_jenis = match.jenis?.id || match.komoditas?.jenis_id || null;
    const resolvedJenis = match.jenis?.nama || jenisBahan || match.komoditas?.jenis;

    // Cari atau buat entri di tabel master bahan_baku (find-or-create)
    let bahanRes = await client.query(
      `SELECT id_bahan FROM bahan_baku WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL LIMIT 1`,
      [namaBahan]
    );
    if (!bahanRes.rows.length) {
      bahanRes = await client.query(
        `INSERT INTO bahan_baku (nama, jenis, id_komoditas, id_jenis) VALUES ($1, $2, $3, $4) RETURNING id_bahan`,
        [namaBahan, resolvedJenis, id_komoditas, id_jenis]
      );
    } else {
      // Update jenis dan referensi master jika belum ada
      await client.query(
        `UPDATE bahan_baku SET
           jenis = COALESCE($1, jenis),
           id_komoditas = COALESCE($2, id_komoditas),
           id_jenis = COALESCE($3, id_jenis)
         WHERE id_bahan = $4`,
        [resolvedJenis, id_komoditas, id_jenis, bahanRes.rows[0].id_bahan]
      );
    }

    const id_bahan = bahanRes.rows[0]?.id_bahan;
    if (!id_bahan) continue;

    // Simpan relasi buruan ↔ bahan_baku
    await client.query(`
      INSERT INTO buruan_sae_bahan_baku (id_buruan, id_bahan, rata2produksi, is_kg, id_komoditas)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (id_buruan, id_bahan) DO UPDATE SET
        rata2produksi = EXCLUDED.rata2produksi,
        is_kg         = EXCLUDED.is_kg,
        id_komoditas  = COALESCE(EXCLUDED.id_komoditas, buruan_sae_bahan_baku.id_komoditas),
        datedeleted   = NULL
    `, [id_buruan, id_bahan, rata2produksi, is_kg, id_komoditas]);
  }
}

// Menambah atau memperbarui (upsert) titik Buruan SAE beserta daftar komoditi tanamannya
exports.createBuruanSae = handle(async (req, res) => {
  const { nama, alamat, latitude, longitude, id_kelurahan, komoditi } = req.body;
  if (!nama) return res.status(400).json({ error: 'nama wajib diisi' });

  // Validasi relasi komoditas dan total non-negatif sebelum mutasi
  const komoditiErr = await validateKomoditiPayload(komoditi);
  if (komoditiErr) return res.status(400).json({ error: komoditiErr });

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Simpan atau perbarui entitas induk Buruan SAE (unique berdasarkan komposit nama + kelurahan + alamat/RW)
    const result = await client.query(`
      INSERT INTO buruan_sae (nama, alamat, latitude, longitude, id_kelurahan, isactive, statuschangedat)
      VALUES ($1, $2, $3, $4, $5, TRUE, NOW())
      ON CONFLICT (LOWER(TRIM(nama)), COALESCE(id_kelurahan, 0), LOWER(TRIM(COALESCE(alamat, '')))) WHERE datedeleted IS NULL
      DO UPDATE SET
        alamat          = COALESCE(EXCLUDED.alamat, buruan_sae.alamat),
        latitude        = COALESCE(EXCLUDED.latitude, buruan_sae.latitude),
        longitude       = COALESCE(EXCLUDED.longitude, buruan_sae.longitude),
        statuschangedat = NOW()
      RETURNING *, (xmax = 0) AS is_insert
    `, [nama.trim(), alamat ? alamat.trim() : null, parseCoord(latitude, true), parseCoord(longitude, false), id_kelurahan || null]);

    const buruan = result.rows[0];

    // 2. Simpan daftar komoditi pangan terkait ke tabel yang benar (bahan_baku + buruan_sae_bahan_baku)
    await upsertKomoditasBuruan(client, buruan.id_buruan, komoditi);

    await client.query('COMMIT');

    await AuditLog.createLog({
      id_user: req.userId || null,
      action: buruan.is_insert ? 'CREATE' : 'UPDATE',
      entity_type: 'buruan_sae',
      entity_id: buruan.id_buruan,
      entity_name: buruan.nama,
      ip_address: req.ip || null,
      new_values: buruan,
      note: `${buruan.is_insert ? 'Menambahkan' : 'Memperbarui'} Buruan SAE: ${buruan.nama}`,
    });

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

  // Validasi relasi komoditas jika payload disertakan
  if (komoditi !== undefined) {
    const komoditiErr = await validateKomoditiPayload(komoditi);
    if (komoditiErr) return res.status(400).json({ error: komoditiErr });
  }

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
    const updatedBuruan = result.rows[0];

    await AuditLog.createLog({
      id_user: req.userId || null,
      action: 'UPDATE',
      entity_type: 'buruan_sae',
      entity_id: updatedBuruan.id_buruan,
      entity_name: updatedBuruan.nama,
      ip_address: req.ip || null,
      new_values: updatedBuruan,
      note: `Memperbarui Buruan SAE ID ${id}: ${updatedBuruan.nama}`,
    });

    res.json(updatedBuruan);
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

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'DELETE',
    entity_type: 'buruan_sae',
    entity_id: parseInt(id),
    ip_address: req.ip || null,
    note: `Menghapus Buruan SAE ID ${id}`,
  });

  res.json({ success: true, id_buruan: parseInt(id) });
});

// Menghapus banyak data Buruan SAE sekaligus (bulk delete)
exports.bulkDeleteBuruanSae = handle(async (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) {
    return res.status(400).json({ error: 'Body harus berisi array "ids" yang tidak kosong' });
  }
  if (ids.length > 500) {
    return res.status(400).json({ error: 'Maksimal 500 ID per sekali bulk delete' });
  }
  const result = await pool.query(`
    UPDATE buruan_sae SET datedeleted = NOW(), isactive = FALSE
    WHERE id_buruan = ANY($1::int[]) AND datedeleted IS NULL
    RETURNING id_buruan
  `, [ids]);

  const deletedIds = result.rows.map(r => r.id_buruan);
  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'BULK_DELETE',
    entity_type: 'buruan_sae',
    ip_address: req.ip || null,
    note: `Menghapus ${deletedIds.length} Buruan SAE (IDs: ${deletedIds.join(', ')})`,
  });

  res.json({ success: true, deleted: deletedIds.length, ids: deletedIds });
});
