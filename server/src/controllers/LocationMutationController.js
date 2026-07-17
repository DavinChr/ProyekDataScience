// controllers/LocationMutationController.js
// CRUD endpoints untuk Koperasi, Pasar, dan Buruan SAE
// POST = upsert berdasarkan nama+kelurahan (cegah duplikat)
// PUT  = update by id
// DELETE = soft-delete by id
// ──────────────────────────────────────────────────────
const { handle } = require('../middleware/errorHandler');
const pool = require('../database/connection');

// ── Helper ─────────────────────────────────────────────────────────────────────
function parseCoord(v) {
  const n = parseFloat(v);
  return isNaN(n) ? null : n;
}

// ══════════════════════════════════════════════════════
// KOPERASI
// ══════════════════════════════════════════════════════

/** POST /api/koperasi — upsert berdasarkan LOWER(TRIM(nama)) + id_kelurahan */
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

/** PUT /api/koperasi/:id */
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

/** DELETE /api/koperasi/:id — soft delete */
exports.deleteKoperasi = handle(async (req, res) => {
  const { id } = req.params;
  const result = await pool.query(
    `UPDATE koperasi SET datedeleted = NOW(), isactive = FALSE WHERE id_koperasi = $1 AND datedeleted IS NULL RETURNING id_koperasi`,
    [id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'Koperasi tidak ditemukan' });
  res.json({ success: true, id: parseInt(id) });
});

// ══════════════════════════════════════════════════════
// PASAR
// ══════════════════════════════════════════════════════

/** POST /api/pasar — upsert berdasarkan LOWER(TRIM(nama)) + id_kelurahan */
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

/** PUT /api/pasar/:id */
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

/** DELETE /api/pasar/:id — soft delete */
exports.deletePasar = handle(async (req, res) => {
  const { id } = req.params;
  const result = await pool.query(
    `UPDATE pasar SET datedeleted = NOW(), isactive = FALSE WHERE id_pasar = $1 AND datedeleted IS NULL RETURNING id_pasar`,
    [id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'Pasar tidak ditemukan' });
  res.json({ success: true, id: parseInt(id) });
});

// ══════════════════════════════════════════════════════
// BURUAN SAE
// ══════════════════════════════════════════════════════

/** POST /api/buruan-sae — upsert berdasarkan LOWER(TRIM(nama)) + id_kelurahan */
exports.createBuruanSae = handle(async (req, res) => {
  const { nama, alamat, latitude, longitude, id_kelurahan } = req.body;
  if (!nama) return res.status(400).json({ error: 'nama wajib diisi' });

  const result = await pool.query(`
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

  const row = result.rows[0];
  return res.status(row.is_insert ? 201 : 200).json(row);
});

/** PUT /api/buruan-sae/:id */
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

/** DELETE /api/buruan-sae/:id — soft delete */
exports.deleteBuruanSae = handle(async (req, res) => {
  const { id } = req.params;
  const result = await pool.query(
    `UPDATE buruan_sae SET datedeleted = NOW(), isactive = FALSE WHERE id_buruan = $1 AND datedeleted IS NULL RETURNING id_buruan`,
    [id]
  );
  if (!result.rows.length) return res.status(404).json({ error: 'Buruan SAE tidak ditemukan' });
  res.json({ success: true, id: parseInt(id) });
});
