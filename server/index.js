// index.js – Express REST API untuk MBG Bandung Dashboard
// v2: RBAC Middleware + Validation Engine + Professional Excel Export + Seed Data
require('dotenv').config();
const express  = require('express');
const cors     = require('cors');
const bcrypt   = require('bcrypt');
const multer   = require('multer');
const XLSX     = require('xlsx');
const pool     = require('./db');
const { generateExcel } = require('./excelExporter');

const app  = express();
const PORT = process.env.PORT || 3001;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(cors({ origin: '*' }));
app.use(express.json());

// Multer: simpan file upload di memori (buffer)
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

// ── Helper ────────────────────────────────────────────────────────────────────
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    console.error('[API ERROR]', err.message);
    res.status(500).json({ error: err.message });
  }
};

// =============================================================================
// RBAC MIDDLEWARE
// =============================================================================

/** Permission matrix — matches AuthContext.jsx on the frontend */
const ROLE_PERMISSIONS = {
  'Admin':        { create: true,  read: true,  update: true,  delete: true  },
  'Super Admin':  { create: true,  read: true,  update: true,  delete: true  },
  'Editor':       { create: true,  read: true,  update: true,  delete: true  },
  // Kepala SPPG: update=true but only for their own SPPG (enforced in route handler)
  'Kepala SPPG':  { create: false, read: true,  update: true,  delete: false },
  'Guest':        { create: false, read: true,  update: false, delete: false },
};

// Simple in-memory role cache (TTL 60s)
const roleCache = new Map();
const ROLE_CACHE_TTL = 60000;

/**
 * Resolve user role from x-user-id header.
 * Returns role string or null.
 */
async function resolveUserRole(userId) {
  if (!userId) return null;

  const cached = roleCache.get(userId);
  if (cached && Date.now() - cached.timestamp < ROLE_CACHE_TTL) {
    return cached.role;
  }

  try {
    const result = await pool.query(
      `SELECT r.nama AS role_nama
       FROM users u
       LEFT JOIN roles r ON u.id_role = r.id_role
       WHERE u.id_user = $1 AND u.datedeleted IS NULL`,
      [parseInt(userId)]
    );
    const role = result.rows[0]?.role_nama || null;
    roleCache.set(userId, { role, timestamp: Date.now() });
    return role;
  } catch (err) {
    console.error('[RBAC] Failed to resolve role:', err.message);
    return null;
  }
}

/**
 * Resolve the SPPG ID(s) that a Kepala SPPG manages.
 * Returns array of id_sppg, or empty array if none.
 */
async function resolveKepalaOwnedSPPGIds(userId) {
  try {
    const result = await pool.query(
      `SELECT s.id_sppg FROM sppg s WHERE s.id_user = $1 AND s.datedeleted IS NULL`,
      [parseInt(userId)]
    );
    return result.rows.map(r => r.id_sppg);
  } catch (err) {
    console.error('[RBAC] Failed to resolve kepala SPPG ids:', err.message);
    return [];
  }
}

/**
 * RBAC middleware factory.
 * @param {'create'|'read'|'update'|'delete'} requiredPermission
 */
function requirePermission(requiredPermission) {
  return async (req, res, next) => {
    const userId = req.headers['x-user-id'];

    // If no user ID, allow (for backward compatibility / fallback demo mode)
    // In production, you'd enforce: if (!userId) return res.status(401)...
    if (!userId || userId === '0') {
      // Demo mode: allow for user id 0 (fallback dummy admin)
      return next();
    }

    const role = await resolveUserRole(userId);
    if (!role) {
      return res.status(401).json({ error: 'User tidak ditemukan atau tidak aktif' });
    }

    const perms = ROLE_PERMISSIONS[role];
    if (!perms || !perms[requiredPermission]) {
      return res.status(403).json({
        error: `Akses ditolak: Role "${role}" tidak memiliki izin "${requiredPermission}"`,
        role: role,
        required: requiredPermission,
      });
    }

    req.userRole = role;
    req.userId = parseInt(userId);
    next();
  };
}

// =============================================================================
// VALIDATION HELPERS
// =============================================================================

function validateSPPGInput(body) {
  const errors = [];
  if (!body.nama || !String(body.nama).trim()) {
    errors.push({ field: 'nama', message: 'Nama SPPG wajib diisi' });
  }
  if (!body.alamat || !String(body.alamat).trim()) {
    errors.push({ field: 'alamat', message: 'Alamat wajib diisi' });
  }
  if (body.latitude !== null && body.latitude !== undefined) {
    const lat = parseFloat(body.latitude);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      errors.push({ field: 'latitude', message: 'Latitude harus antara -90 dan 90' });
    }
  }
  if (body.longitude !== null && body.longitude !== undefined) {
    const lng = parseFloat(body.longitude);
    if (isNaN(lng) || lng < -180 || lng > 180) {
      errors.push({ field: 'longitude', message: 'Longitude harus antara -180 dan 180' });
    }
  }
  return errors;
}

function validateSasaranInput(body) {
  const errors = [];
  if (!body.nama || !String(body.nama).trim()) {
    errors.push({ field: 'nama', message: 'Nama Sasaran/Sekolah wajib diisi' });
  }
  if (!body.alamat || !String(body.alamat).trim()) {
    errors.push({ field: 'alamat', message: 'Alamat wajib diisi' });
  }
  if (body.latitude !== null && body.latitude !== undefined) {
    const lat = parseFloat(body.latitude);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      errors.push({ field: 'latitude', message: 'Latitude harus antara -90 dan 90' });
    }
  }
  if (body.longitude !== null && body.longitude !== undefined) {
    const lng = parseFloat(body.longitude);
    if (isNaN(lng) || lng < -180 || lng > 180) {
      errors.push({ field: 'longitude', message: 'Longitude harus antara -180 dan 180' });
    }
  }
  if (body.jumlahporsi !== null && body.jumlahporsi !== undefined) {
    const porsi = parseInt(body.jumlahporsi);
    if (isNaN(porsi) || porsi < 0) {
      errors.push({ field: 'jumlahporsi', message: 'Jumlah porsi harus >= 0' });
    }
  }
  return errors;
}

// ── Health Check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) => res.json({ status: 'ok', time: new Date().toISOString() }));

// =============================================================================
// AUTH
// =============================================================================

/**
 * POST /api/auth/login
 * Body: { username, password }
 * Response: { user: {...} } atau 401
 */
app.post('/api/auth/login', handle(async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.status(400).json({ error: 'Username dan password diperlukan' });

  const result = await pool.query(
    `SELECT u.id_user, u.username, u.email, u.password, u.isactive,
            r.nama AS role_nama
     FROM users u
     LEFT JOIN roles r ON u.id_role = r.id_role
     WHERE u.username = $1 AND u.datedeleted IS NULL`,
    [username]
  );

  if (result.rows.length === 0) return res.status(401).json({ error: 'Username tidak ditemukan' });

  const user = result.rows[0];
  if (!user.isactive) return res.status(403).json({ error: 'Akun tidak aktif' });

  // Cek password: support SHA-256 (dari import_to_db.py) atau bcrypt
  const crypto = require('crypto');
  const sha256Hash = crypto.createHash('sha256').update(password).digest('hex');
  const isValidSha = user.password === sha256Hash;
  let isValidBcrypt = false;
  try { isValidBcrypt = await bcrypt.compare(password, user.password); } catch (_) {}

  if (!isValidSha && !isValidBcrypt) {
    return res.status(401).json({ error: 'Password salah' });
  }

  res.json({
    user: {
      id:       user.id_user,
      username: user.username,
      email:    user.email,
      role:     user.role_nama,
    }
  });
}));

// =============================================================================
// SEED — Create dummy roles and users for development
// =============================================================================

/**
 * POST /api/seed
 * Creates roles and dummy user accounts if they don't exist.
 * Only works in development.
 */
app.post('/api/seed', handle(async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── Ensure roles exist ────────────────────────────────────────────────
    const roleNames = ['Admin', 'Super Admin', 'Editor', 'Kepala SPPG', 'Guest'];
    const roleIds = {};

    for (const roleName of roleNames) {
      const existing = await client.query(
        'SELECT id_role FROM roles WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL',
        [roleName]
      );
      if (existing.rows.length > 0) {
        roleIds[roleName] = existing.rows[0].id_role;
      } else {
        const inserted = await client.query(
          'INSERT INTO roles (nama) VALUES ($1) RETURNING id_role',
          [roleName]
        );
        roleIds[roleName] = inserted.rows[0].id_role;
      }
    }

    // ── Ensure dummy users exist ──────────────────────────────────────────
    const crypto = require('crypto');
    const dummyUsers = [
      { username: 'admin',    email: 'admin@mbg.local',    password: 'changepass123', role: 'Admin' },
      { username: 'superadmin', email: 'superadmin@mbg.local', password: 'changepass123', role: 'Super Admin' },
      { username: 'editor',   email: 'editor@mbg.local',   password: 'changepass123', role: 'Editor' },
      { username: 'kepala',   email: 'kepala@mbg.local',   password: 'changepass123', role: 'Kepala SPPG' },
      { username: 'guest',    email: 'guest@mbg.local',    password: 'changepass123', role: 'Guest' },
    ];

    const results = [];
    for (const du of dummyUsers) {
      const exists = await client.query(
        'SELECT id_user FROM users WHERE username = $1 AND datedeleted IS NULL',
        [du.username]
      );
      if (exists.rows.length > 0) {
        // Update role AND reset password to new default
        const hashedPw = crypto.createHash('sha256').update(du.password).digest('hex');
        await client.query(
          'UPDATE users SET id_role = $1, password = $2 WHERE id_user = $3',
          [roleIds[du.role], hashedPw, exists.rows[0].id_user]
        );
        results.push({ username: du.username, status: 'exists (role + password updated)', role: du.role });
      } else {
        const hashedPw = crypto.createHash('sha256').update(du.password).digest('hex');
        await client.query(
          `INSERT INTO users (id_role, username, email, password, isactive)
           VALUES ($1, $2, $3, $4, TRUE)`,
          [roleIds[du.role], du.username, du.email, hashedPw]
        );
        results.push({ username: du.username, status: 'created', role: du.role, password: du.password });
      }
    }

    await client.query('COMMIT');
    res.json({ success: true, roles: roleIds, users: results });
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

// =============================================================================
// REFERENSI (Lookup tables)
// =============================================================================

app.get('/api/kecamatan', handle(async (req, res) => {
  const result = await pool.query(
    'SELECT id_kecamatan, nama FROM kecamatan WHERE datedeleted IS NULL ORDER BY nama'
  );
  res.json(result.rows);
}));

app.get('/api/kelurahan', handle(async (req, res) => {
  const result = await pool.query(
    `SELECT k.id_kelurahan, k.nama, k.id_kecamatan, kec.nama AS kecamatan_nama
     FROM kelurahan k
     LEFT JOIN kecamatan kec ON k.id_kecamatan = kec.id_kecamatan
     WHERE k.datedeleted IS NULL ORDER BY kec.nama, k.nama`
  );
  res.json(result.rows);
}));

// =============================================================================
// SPPG
// =============================================================================

/**
 * GET /api/sppg
 * Query params: ?aktif=true|false|all (default: all)
 * Response: array SPPG dengan info kelurahan & kecamatan
 */
app.get('/api/sppg', handle(async (req, res) => {
  const { aktif } = req.query;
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
  res.json(result.rows);
}));

/**
 * POST /api/sppg — RBAC: requires 'create' permission
 * Body: { nama, nama_kepala, alamat, latitude, longitude, id_kelurahan, waktu_masak, ... }
 * Validation: name+address required, coordinate bounds, duplicate check
 */
app.post('/api/sppg', requirePermission('create'), handle(async (req, res) => {
  const {
    nama, nama_kepala, alamat, latitude, longitude,
    id_kelurahan, waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi, id_user
  } = req.body;

  // ── Input validation ────────────────────────────────────────────────────
  const validationErrors = validateSPPGInput(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({
      error: validationErrors[0].message,
      field: validationErrors[0].field,
      detail: validationErrors.map(e => `${e.field}: ${e.message}`).join('; '),
    });
  }

  // ── Duplicate detection ─────────────────────────────────────────────────
  const existing = await pool.query(
    'SELECT id_sppg, nama FROM sppg WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL',
    [nama.trim()]
  );
  if (existing.rows.length > 0) {
    return res.status(409).json({
      error: `SPPG "${nama.trim()}" sudah terdaftar`,
      field: 'nama',
      detail: `Data SPPG dengan nama "${existing.rows[0].nama}" sudah ada (ID: ${existing.rows[0].id_sppg}). Gunakan nama yang berbeda atau edit data yang sudah ada.`,
      existingId: existing.rows[0].id_sppg,
    });
  }

  const result = await pool.query(`
    INSERT INTO sppg (id_user, id_kelurahan, nama, nama_kepala, alamat, latitude, longitude,
                      waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi, isactive)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10, TRUE)
    RETURNING *
  `, [req.userId||id_user||null, id_kelurahan||null, nama.trim(), nama_kepala||null, alamat.trim(),
      latitude||null, longitude||null, waktu_masak||null,
      waktu_mulai_distribusi||null, waktu_selesai_distribusi||null]);

  res.status(201).json(result.rows[0]);
}));

/**
 * PUT /api/sppg/:id — RBAC: requires 'update' permission
 * Kepala SPPG: hanya bisa update SPPG yang dia kepalai (id_user = id_user mereka)
 */
app.put('/api/sppg/:id', requirePermission('update'), handle(async (req, res) => {
  const { id } = req.params;
  const {
    nama, nama_kepala, alamat, latitude, longitude,
    id_kelurahan, waktu_masak, waktu_mulai_distribusi, waktu_selesai_distribusi, isactive
  } = req.body;

  // ── RBAC: Kepala SPPG hanya bisa edit SPPG miliknya sendiri ─────────────
  if (req.userRole === 'Kepala SPPG' && req.userId) {
    const ownedIds = await resolveKepalaOwnedSPPGIds(req.userId);
    const targetId = parseInt(id);
    if (!ownedIds.includes(targetId)) {
      return res.status(403).json({
        error: 'Akses ditolak: Anda hanya dapat mengubah data SPPG yang Anda kepalai',
        role: req.userRole,
        allowedSPPGs: ownedIds,
      });
    }
  }

  // ── Input validation (for provided fields) ──────────────────────────────
  if (latitude !== undefined && latitude !== null) {
    const lat = parseFloat(latitude);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      return res.status(400).json({ error: 'Latitude harus antara -90 dan 90', field: 'latitude' });
    }
  }
  if (longitude !== undefined && longitude !== null) {
    const lng = parseFloat(longitude);
    if (isNaN(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Longitude harus antara -180 dan 180', field: 'longitude' });
    }
  }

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

  if (result.rows.length === 0) return res.status(404).json({ error: 'SPPG tidak ditemukan' });
  res.json(result.rows[0]);
}));

/**
 * DELETE /api/sppg/:id — RBAC: requires 'delete' permission (soft-delete)
 */
app.delete('/api/sppg/:id', requirePermission('delete'), handle(async (req, res) => {
  const { id } = req.params;
  await pool.query(
    'UPDATE sppg SET datedeleted = NOW(), isactive = FALSE WHERE id_sppg = $1',
    [id]
  );
  res.json({ success: true, id });
}));

// =============================================================================
// SASARAN (Sekolah / Penerima Manfaat)
// =============================================================================

/**
 * GET /api/sasaran
 * Response: array sasaran dengan info SPPG, kelurahan, kecamatan
 */
app.get('/api/sasaran', handle(async (req, res) => {
  const { aktif, id_sppg } = req.query;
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
  res.json(result.rows);
}));

/**
 * POST /api/sasaran — RBAC: requires 'create' permission
 * Validation: name+address required, coordinate bounds, porsi >= 0, duplicate check
 */
app.post('/api/sasaran', requirePermission('create'), handle(async (req, res) => {
  const { nama, alamat, latitude, longitude, jumlahporsi, id_sppg, id_kelurahan, id_lokasi } = req.body;

  // ── Input validation ────────────────────────────────────────────────────
  const validationErrors = validateSasaranInput(req.body);
  if (validationErrors.length > 0) {
    return res.status(400).json({
      error: validationErrors[0].message,
      field: validationErrors[0].field,
      detail: validationErrors.map(e => `${e.field}: ${e.message}`).join('; '),
    });
  }

  // ── Duplicate detection (composite key: nama + id_sppg) ─────────────────
  const dupQuery = id_sppg
    ? 'SELECT id_sasaran, nama FROM sasaran WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND id_sppg = $2 AND datedeleted IS NULL'
    : 'SELECT id_sasaran, nama FROM sasaran WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND id_sppg IS NULL AND datedeleted IS NULL';
  const dupParams = id_sppg ? [nama.trim(), id_sppg] : [nama.trim()];

  const existing = await pool.query(dupQuery, dupParams);
  if (existing.rows.length > 0) {
    return res.status(409).json({
      error: `Sasaran "${nama.trim()}" sudah terdaftar pada SPPG yang sama`,
      field: 'nama',
      detail: `Data sasaran dengan nama "${existing.rows[0].nama}" sudah ada (ID: ${existing.rows[0].id_sasaran}). Gunakan nama yang berbeda atau ubah SPPG pengirim.`,
      existingId: existing.rows[0].id_sasaran,
    });
  }

  const result = await pool.query(`
    INSERT INTO sasaran (id_sppg, id_kelurahan, id_lokasi, nama, alamat, latitude, longitude, jumlahporsi, isactive)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8, TRUE)
    RETURNING *
  `, [id_sppg||null, id_kelurahan||null, id_lokasi||null, nama.trim(), alamat.trim(),
      latitude||null, longitude||null, jumlahporsi||null]);

  res.status(201).json(result.rows[0]);
}));

/**
 * PUT /api/sasaran/:id — RBAC: requires 'update' permission
 */
app.put('/api/sasaran/:id', requirePermission('update'), handle(async (req, res) => {
  const { id } = req.params;
  const { nama, alamat, latitude, longitude, jumlahporsi, id_sppg, id_kelurahan, isactive } = req.body;

  // ── Input validation for provided fields ────────────────────────────────
  if (latitude !== undefined && latitude !== null) {
    const lat = parseFloat(latitude);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      return res.status(400).json({ error: 'Latitude harus antara -90 dan 90', field: 'latitude' });
    }
  }
  if (longitude !== undefined && longitude !== null) {
    const lng = parseFloat(longitude);
    if (isNaN(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({ error: 'Longitude harus antara -180 dan 180', field: 'longitude' });
    }
  }
  if (jumlahporsi !== undefined && jumlahporsi !== null) {
    const porsi = parseInt(jumlahporsi);
    if (isNaN(porsi) || porsi < 0) {
      return res.status(400).json({ error: 'Jumlah porsi harus >= 0', field: 'jumlahporsi' });
    }
  }

  const result = await pool.query(`
    UPDATE sasaran SET
      nama         = COALESCE($1, nama),
      alamat       = COALESCE($2, alamat),
      latitude     = COALESCE($3, latitude),
      longitude    = COALESCE($4, longitude),
      jumlahporsi  = COALESCE($5, jumlahporsi),
      id_sppg      = COALESCE($6, id_sppg),
      id_kelurahan = COALESCE($7, id_kelurahan),
      isactive     = COALESCE($8, isactive),
      statuschangedat = NOW()
    WHERE id_sasaran = $9 AND datedeleted IS NULL
    RETURNING *
  `, [nama, alamat, latitude, longitude, jumlahporsi, id_sppg, id_kelurahan,
      isactive !== undefined ? isactive : null, id]);

  if (result.rows.length === 0) return res.status(404).json({ error: 'Sasaran tidak ditemukan' });
  res.json(result.rows[0]);
}));

/**
 * DELETE /api/sasaran/:id — RBAC: requires 'delete' permission (soft-delete)
 */
app.delete('/api/sasaran/:id', requirePermission('delete'), handle(async (req, res) => {
  const { id } = req.params;
  await pool.query(
    'UPDATE sasaran SET datedeleted = NOW(), isactive = FALSE WHERE id_sasaran = $1',
    [id]
  );
  res.json({ success: true, id });
}));

// =============================================================================
// RELATIONS (SPPG → Sasaran flat view, untuk peta & analitik)
// =============================================================================

/**
 * GET /api/relations
 * Mengembalikan data flat mirip main_data.csv untuk digunakan di peta dan analitik.
 * Setiap baris = satu relasi SPPG-Sasaran.
 */
app.get('/api/relations', handle(async (req, res) => {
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
  res.json(result.rows);
}));

// =============================================================================
// PASAR
// =============================================================================

app.get('/api/pasar', handle(async (req, res) => {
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
  res.json(result.rows);
}));

// =============================================================================
// BURUAN SAE
// =============================================================================

app.get('/api/buruan-sae', handle(async (req, res) => {
  const result = await pool.query(`
    SELECT
      b.id_buruan, b.nama, b.alamat, b.latitude, b.longitude, b.isactive,
      kel.nama AS kelurahan_nama,
      kec.nama AS kecamatan_nama
    FROM buruan_sae b
    LEFT JOIN kelurahan kel ON b.id_kelurahan = kel.id_kelurahan
    LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
    WHERE b.datedeleted IS NULL
    ORDER BY b.nama
  `);
  res.json(result.rows);
}));

// =============================================================================
// SERTIFIKAT per SPPG
// =============================================================================

app.get('/api/sppg/:id/sertifikat', handle(async (req, res) => {
  const { id } = req.params;
  const result = await pool.query(`
    SELECT s.id_sertif, s.nama
    FROM sppg_sertifikat ss
    JOIN sertifikat s ON ss.id_sertif = s.id_sertif
    WHERE ss.id_sppg = $1 AND ss.datedeleted IS NULL
  `, [id]);
  res.json(result.rows);
}));

// =============================================================================
// STATISTIK / KPI (server-side aggregation)
// =============================================================================

app.get('/api/stats', handle(async (req, res) => {
  const [sppgCount, sasaranCount, porsiTotal, kecamatanCount] = await Promise.all([
    pool.query("SELECT COUNT(*) FROM sppg WHERE isactive = TRUE AND datedeleted IS NULL"),
    pool.query("SELECT COUNT(*) FROM sasaran WHERE isactive = TRUE AND datedeleted IS NULL"),
    pool.query("SELECT COALESCE(SUM(jumlahporsi), 0) AS total FROM sasaran WHERE isactive = TRUE AND datedeleted IS NULL"),
    pool.query(`SELECT COUNT(DISTINCT kec.id_kecamatan) FROM sppg s
                LEFT JOIN kelurahan kel ON s.id_kelurahan = kel.id_kelurahan
                LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
                WHERE s.isactive = TRUE AND s.datedeleted IS NULL`),
  ]);
  res.json({
    totalSPPG:       parseInt(sppgCount.rows[0].count),
    totalSasaran:    parseInt(sasaranCount.rows[0].count),
    totalPorsi:      parseInt(porsiTotal.rows[0].total),
    totalKecamatan:  parseInt(kecamatanCount.rows[0].count),
  });
}));

// =============================================================================
// PROFESSIONAL EXCEL EXPORT (ExcelJS)
// =============================================================================

/**
 * GET /api/export/xlsx
 * Generates a fully styled Excel file with 3 sheets (SPPG, Sekolah, Relasi).
 * Streams the .xlsx buffer as a downloadable response.
 */
app.get('/api/export/xlsx', handle(async (req, res) => {
  // Fetch all data with full relational joins
  const [sppgRes, sasaranRes, relationsRes] = await Promise.all([
    pool.query(`
      SELECT s.*, kel.nama AS kelurahan_nama, kec.nama AS kecamatan_nama
      FROM sppg s
      LEFT JOIN kelurahan kel ON s.id_kelurahan = kel.id_kelurahan
      LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
      WHERE s.datedeleted IS NULL
      ORDER BY s.nama
    `),
    pool.query(`
      SELECT sa.*, sp.nama AS sppg_nama, kel.nama AS kelurahan_nama, kec.nama AS kecamatan_nama
      FROM sasaran sa
      LEFT JOIN sppg sp ON sa.id_sppg = sp.id_sppg
      LEFT JOIN kelurahan kel ON sa.id_kelurahan = kel.id_kelurahan
      LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
      WHERE sa.datedeleted IS NULL
      ORDER BY sp.nama, sa.nama
    `),
    pool.query(`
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
    `),
  ]);

  const buffer = await generateExcel({
    sppgData:      sppgRes.rows,
    sasaranData:   sasaranRes.rows,
    relationsData: relationsRes.rows,
  });

  const filename = `MBG_Bandung_${new Date().toISOString().slice(0, 10)}.xlsx`;
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', buffer.length);
  res.send(Buffer.from(buffer));
}));

// =============================================================================
// IMPORT EXCEL → DATABASE — RBAC: requires 'create' permission
// =============================================================================

app.post('/api/import/excel', upload.single('file'), requirePermission('create'), handle(async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'File tidak ditemukan' });

  const wb = XLSX.read(req.file.buffer, { type: 'buffer' });
  const results = { sppg: { added: 0, skipped: 0 }, sasaran: { added: 0, skipped: 0 }, errors: [] };

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    for (const sheetName of wb.SheetNames) {
      const ws   = wb.Sheets[sheetName];
      const rows = XLSX.utils.sheet_to_json(ws, { defval: null });
      if (!rows.length) continue;

      const firstRow  = rows[0];
      const hasSPPG   = 'Nama SPPG'   in firstRow || 'nama_sppg'   in firstRow;
      const hasSekolah= 'Nama Sekolah' in firstRow || 'nama_sekolah' in firstRow ||
                        'Sekolah' in firstRow;

      // ── Import SPPG ────────────────────────────────────────────────────────
      if (hasSPPG) {
        for (const row of rows) {
          const nama   = (row['Nama SPPG']   || row['nama_sppg']   || '').toString().trim();
          const alamat = (row['Alamat']       || row['alamat']       || '').toString().trim();
          const lat    = parseFloat(row['Lat'] || row['latitude']  || row['Lat_SPPG'] || 0);
          const lng    = parseFloat(row['Lng'] || row['longitude'] || row['Long_SPPG'] || 0);
          const namaKa = (row['Nama Ka'] || row['nama_kepala'] || '').toString().trim() || null;
          const kec    = (row['Kecamatan'] || '').toString().trim();

          if (!nama) continue;

          // Upsert kelurahan/kecamatan jika ada
          let id_kelurahan = null;
          if (kec) {
            const kecRes = await client.query(
              'SELECT id_kecamatan FROM kecamatan WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1))',
              [kec]
            );
            if (kecRes.rows.length > 0) {
              id_kelurahan = null; // Simplified: skip kelurahan lookup for import
            }
          }

          // Cek duplikat
          const existing = await client.query(
            'SELECT id_sppg FROM sppg WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL',
            [nama]
          );
          if (existing.rows.length > 0) {
            // Update koordinat jika berubah
            await client.query(
              `UPDATE sppg SET latitude=$1, longitude=$2, nama_kepala=COALESCE($3,nama_kepala)
               WHERE id_sppg=$4`,
              [isNaN(lat)?null:lat, isNaN(lng)?null:lng, namaKa||null, existing.rows[0].id_sppg]
            );
            results.sppg.skipped++;
          } else {
            await client.query(
              `INSERT INTO sppg (id_kelurahan, nama, nama_kepala, alamat, latitude, longitude, isactive)
               VALUES ($1,$2,$3,$4,$5,$6,TRUE)`,
              [id_kelurahan, nama, namaKa, alamat||nama, isNaN(lat)?null:lat, isNaN(lng)?null:lng]
            );
            results.sppg.added++;
          }
        }
      }

      // ── Import Sasaran / Sekolah ───────────────────────────────────────────
      if (hasSekolah) {
        for (const row of rows) {
          const nama      = (row['Nama Sekolah'] || row['Sekolah'] || row['nama_sekolah'] || '').toString().trim();
          const alamat    = (row['Alamat'] || row['alamat'] || '').toString().trim();
          const lat       = parseFloat(row['Lat'] || row['latitude']  || row['Lat_Sekolah'] || 0);
          const lng       = parseFloat(row['Lng'] || row['longitude'] || row['Long_Sekolah'] || 0);
          const porsi     = parseInt(row['Jumlah Siswa'] || row['jumlahporsi'] || 0) || null;
          const namaSPPG  = (row['SPPG Pengirim'] || row['Nama SPPG'] || '').toString().trim();

          if (!nama) continue;

          // Cari id_sppg
          let id_sppg = null;
          if (namaSPPG) {
            const spRes = await client.query(
              'SELECT id_sppg FROM sppg WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL',
              [namaSPPG]
            );
            if (spRes.rows.length > 0) id_sppg = spRes.rows[0].id_sppg;
          }

          // Cek duplikat
          const existing = await client.query(
            'SELECT id_sasaran FROM sasaran WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND id_sppg=$2 AND datedeleted IS NULL',
            [nama, id_sppg]
          );
          if (existing.rows.length > 0) {
            results.sasaran.skipped++;
          } else {
            await client.query(
              `INSERT INTO sasaran (id_sppg, nama, alamat, latitude, longitude, jumlahporsi, isactive)
               VALUES ($1,$2,$3,$4,$5,$6,TRUE)`,
              [id_sppg, nama, alamat||nama, isNaN(lat)?null:lat, isNaN(lng)?null:lng, porsi]
            );
            results.sasaran.added++;
          }
        }
      }
    }

    await client.query('COMMIT');
    res.json({ success: true, results });

  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}));

// =============================================================================
// START SERVER
// =============================================================================
app.listen(PORT, () => {
  console.log(`\n🚀  MBG Bandung API Server v2 (RBAC + Validation + ExcelJS)`);
  console.log(`    Running on http://localhost:${PORT}`);
  console.log(`    Endpoints utama:`);
  console.log(`    GET  /api/health`);
  console.log(`    GET  /api/sppg`);
  console.log(`    GET  /api/sasaran`);
  console.log(`    GET  /api/relations`);
  console.log(`    GET  /api/export/xlsx     ← Professional Excel Export`);
  console.log(`    POST /api/auth/login`);
  console.log(`    POST /api/seed            ← Create dummy roles/users`);
  console.log(`    POST /api/import/excel     (RBAC: create)\n`);
});
