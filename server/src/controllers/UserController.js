const pool = require('../database/connection');
const { handle } = require('../middleware/errorHandler');
const { hash } = require('../lib/crypto/bcrypt');

/**
 * GET /api/users
 * Returns list of all active users
 */
const getAllUsers = handle(async (req, res) => {
  const result = await pool.query(`
    SELECT 
      u.id_user,
      u.username,
      u.email,
      u.isactive,
      u.is_first_login,
      r.nama AS role
    FROM users u
    LEFT JOIN roles r ON u.id_role = r.id_role
    WHERE u.datedeleted IS NULL
    ORDER BY u.id_user ASC
  `);
  res.json(result.rows);
});

/**
 * POST /api/users/reset-password
 * Body: { targetUserId, newPassword }
 */
const resetPassword = handle(async (req, res) => {
  const { targetUserId, newPassword } = req.body;
  if (!targetUserId || !newPassword) {
    return res.status(400).json({ error: 'targetUserId dan newPassword wajib diisi.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'Password minimal 6 karakter.' });
  }

  const hashedPw = await hash(newPassword, 12);
  const result = await pool.query(
    'UPDATE users SET password = $1, is_first_login = false WHERE id_user = $2 RETURNING id_user, username',
    [hashedPw, targetUserId]
  );

  if (result.rowCount === 0) {
    return res.status(444).json({ error: 'User tidak ditemukan.' });
  }

  res.json({
    success: true,
    message: `Password untuk user "${result.rows[0].username}" berhasil di-reset.`,
  });
});

/**
 * POST /api/users/toggle-active
 * Body: { targetUserId, isactive }
 */
const toggleActive = handle(async (req, res) => {
  const { targetUserId, isactive } = req.body;
  if (targetUserId === undefined || isactive === undefined) {
    return res.status(400).json({ error: 'Data tidak lengkap.' });
  }

  const result = await pool.query(
    'UPDATE users SET isactive = $1 WHERE id_user = $2 RETURNING id_user, username, isactive',
    [isactive, targetUserId]
  );

  if (result.rowCount === 0) {
    return res.status(404).json({ error: 'User tidak ditemukan.' });
  }

  res.json({
    success: true,
    user: result.rows[0],
    message: `Status user "${result.rows[0].username}" berhasil diubah menjadi ${isactive ? 'Aktif' : 'Non-aktif'}.`,
  });
});

/**
 * POST /api/users/create
 * Body: { username, email, password, role }
 */
const createUser = handle(async (req, res) => {
  const { username, email, password, role } = req.body;
  if (!username || !password || !role) {
    return res.status(400).json({ error: 'Username, password, dan role wajib diisi.' });
  }

  // Find role ID
  const roleRes = await pool.query('SELECT id_role FROM roles WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1))', [role]);
  if (roleRes.rowCount === 0) {
    return res.status(400).json({ error: `Role "${role}" tidak valid.` });
  }
  const roleId = roleRes.rows[0].id_role;

  // Check if username exists
  const existing = await pool.query('SELECT id_user FROM users WHERE username = $1', [username]);
  if (existing.rowCount > 0) {
    return res.status(400).json({ error: `Username "${username}" sudah digunakan.` });
  }

  const hashedPw = await hash(password, 12);
  const inserted = await pool.query(
    `INSERT INTO users (id_role, username, email, password, isactive, is_first_login)
     VALUES ($1, $2, $3, $4, TRUE, FALSE)
     RETURNING id_user, username, email`,
    [roleId, username, email || `${username}@mbg.local`, hashedPw]
  );

  res.status(201).json({
    success: true,
    user: { ...inserted.rows[0], role },
    message: `User "${username}" (Role: ${role}) berhasil dibuat.`,
  });
});

module.exports = { getAllUsers, resetPassword, toggleActive, createUser };
