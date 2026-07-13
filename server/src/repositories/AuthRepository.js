// repositories/AuthRepository.js — Database queries for auth domain
// ─────────────────────────────────────────────────────────────────────────────
const pool = require('../database/connection');

/**
 * Find a user by username (excluding soft-deleted).
 * Returns the full user row including role name, or null.
 */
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

/**
 * Find a role by name (case-insensitive, trimmed), excluding soft-deleted.
 */
async function findRoleByName(client, roleName) {
  const result = await client.query(
    'SELECT id_role FROM roles WHERE LOWER(TRIM(nama)) = LOWER(TRIM($1)) AND datedeleted IS NULL',
    [roleName]
  );
  return result.rows[0] || null;
}

/**
 * Insert a new role, returns the inserted row.
 */
async function createRole(client, roleName) {
  const result = await client.query(
    'INSERT INTO roles (nama) VALUES ($1) RETURNING id_role',
    [roleName]
  );
  return result.rows[0];
}

/**
 * Find a user by username (excluding soft-deleted) — lightweight version for seed.
 */
async function findUserByUsernameLight(client, username) {
  const result = await client.query(
    'SELECT id_user FROM users WHERE username = $1 AND datedeleted IS NULL',
    [username]
  );
  return result.rows[0] || null;
}

/**
 * Update a user's role and password hash.
 */
async function updateUserRoleAndPassword(client, userId, roleId, hashedPw) {
  await client.query(
    'UPDATE users SET id_role = $1, password = $2 WHERE id_user = $3',
    [roleId, hashedPw, userId]
  );
}

/**
 * Insert a new user.
 * is_first_login is TRUE by default — all new accounts must change password on first access.
 * Dummy/seed accounts explicitly set it to FALSE after creation.
 */
async function createUser(client, { roleId, username, email, hashedPw, isFirstLogin = true }) {
  await client.query(
    `INSERT INTO users (id_role, username, email, password, isactive, is_first_login)
     VALUES ($1, $2, $3, $4, TRUE, $5)`,
    [roleId, username, email, hashedPw, isFirstLogin]
  );
}

/**
 * Update user password and set is_first_login to false
 */
async function updatePassword(userId, hashedPw) {
  await pool.query(
    'UPDATE users SET password = $1, is_first_login = false WHERE id_user = $2',
    [hashedPw, userId]
  );
}

/**
 * Blacklist a JWT token (logout)
 */
async function blacklistToken(jti, expiresAt) {
  await pool.query(
    'INSERT INTO token_blacklist (jti, expires_at) VALUES ($1, $2) ON CONFLICT DO NOTHING',
    [jti, expiresAt]
  );
}

/**
 * Check if a JWT token is blacklisted
 */
async function isTokenBlacklisted(jti) {
  const result = await pool.query(
    'SELECT 1 FROM token_blacklist WHERE jti = $1 LIMIT 1',
    [jti]
  );
  return result.rowCount > 0;
}

/**
 * Find a user by ID (for JWT-based auth flows)
 */
async function findUserById(userId) {
  const result = await pool.query(
    `SELECT u.id_user, u.username, u.email, u.isactive, u.is_first_login,
            r.nama AS role_nama
     FROM users u
     LEFT JOIN roles r ON u.id_role = r.id_role
     WHERE u.id_user = $1 AND u.datedeleted IS NULL`,
    [userId]
  );
  return result.rows[0] || null;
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
  isTokenBlacklisted
};
