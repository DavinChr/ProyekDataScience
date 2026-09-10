// Query database untuk domain autentikasi pengguna dan pengelolaan token
// Mengatur pencarian akun, pembuatan user baru, hashing password, dan blacklist token JWT

const pool = require('../database/connection');

// Mengambil data user lengkap berdasarkan username (tidak termasuk akun yang dihapus)
async function findUserByUsername(username) {
  const result = await pool.query(
    `SELECT u.id_user, u.username, u.email, u.password, u.isactive, u.is_first_login,
            r.nama AS role_nama
     FROM users u
     LEFT JOIN roles r ON u.id_role = r.id_role
     WHERE u.username = $1 AND u.datedeleted IS NULL`,
    [username]
  );
  return result.rows[0] || null;
}

// Mencari role berdasarkan nama peran
async function findRoleByName(client, roleName) {
  const result = await client.query(
    'SELECT id_role FROM roles WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL',
    [roleName]
  );
  return result.rows[0] || null;
}

// Menambahkan data master role baru ke database
async function createRole(client, roleName) {
  const result = await client.query(
    'INSERT INTO roles (nama) VALUES ($1) RETURNING id_role',
    [roleName]
  );
  return result.rows[0];
}

// Mencari user berdasarkan username (versi ringan untuk kebutuhan seed)
async function findUserByUsernameLight(client, username) {
  const result = await client.query(
    'SELECT id_user FROM users WHERE username = $1 AND datedeleted IS NULL',
    [username]
  );
  return result.rows[0] || null;
}

// Memperbarui role dan hash password akun pengguna
async function updateUserRoleAndPassword(client, userId, roleId, hashedPw) {
  await client.query(
    'UPDATE users SET id_role = $1, password = $2 WHERE id_user = $3',
    [roleId, hashedPw, userId]
  );
}

// Menambahkan akun pengguna baru (default is_first_login = true agar wajib ubah password saat login)
async function createUser(client, { roleId, username, email, hashedPw, isFirstLogin = true }) {
  await client.query(
    `INSERT INTO users (id_role, username, email, password, isactive, is_first_login)
     VALUES ($1, $2, $3, $4, TRUE, $5)`,
    [roleId, username, email, hashedPw, isFirstLogin]
  );
}

// Memperbarui kata sandi user dan menonaktifkan flag is_first_login
async function updatePassword(userId, hashedPw) {
  await pool.query(
    'UPDATE users SET password = $1, is_first_login = false WHERE id_user = $2',
    [hashedPw, userId]
  );
}

// Mencatat jti token ke daftar blacklist saat pengguna melakukan logout
async function blacklistToken(jti, expiresAt) {
  await pool.query(
    'INSERT INTO token_blacklist (jti, expires_at) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [jti, expiresAt]
  );
}

// Memeriksa apakah suatu token JWT sudah pernah dicabut/di-blacklist
async function isTokenBlacklisted(jti) {
  const result = await pool.query(
    'SELECT 1 FROM token_blacklist WHERE jti = $1 LIMIT 1',
    [jti]
  );
  return result.rowCount > 0;
}

// Mengambil profil pengguna berdasarkan ID user (termasuk password untuk verifikasi kata sandi lama)
async function findUserById(userId) {
  const result = await pool.query(
    `SELECT u.id_user, u.username, u.email, u.password, u.isactive, u.is_first_login,
            r.nama AS role_nama
     FROM users u
     LEFT JOIN roles r ON u.id_role = r.id_role
     WHERE u.id_user = $1 AND u.datedeleted IS NULL`,
    [userId]
  );
  return result.rows[0] || null;
}

// Mengambil id_sppg yang dikepalai oleh seorang user (berdasarkan id_user di tabel sppg)
async function findSPPGIdByUserId(userId) {
  const result = await pool.query(
    'SELECT id_sppg FROM sppg WHERE id_user = $1 AND datedeleted IS NULL LIMIT 1',
    [userId]
  );
  return result.rows[0]?.id_sppg || null;
}

module.exports = {
  findUserByUsername,
  findUserById,
  findRoleByName,
  createRole,
  findUserByUsernameLight,
  updateUserRoleAndPassword,
  createUser,
  updatePassword,
  blacklistToken,
  isTokenBlacklisted,
  findSPPGIdByUserId,
};
