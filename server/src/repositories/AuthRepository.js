// repositories/AuthRepository.js — Database queries for auth domain
// ─────────────────────────────────────────────────────────────────────────────
const pool = require('../database/connection');

/**
 * Find a user by username (excluding soft-deleted).
 * Returns the full user row including role name, or null.
 */
async function findUserByUsername(username) {
  const result = await pool.query(
    `SELECT u.id_user, u.username, u.email, u.password, u.isactive,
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
 */
async function createUser(client, { roleId, username, email, hashedPw }) {
  await client.query(
    `INSERT INTO users (id_role, username, email, password, isactive)
     VALUES ($1, $2, $3, $4, TRUE)`,
    [roleId, username, email, hashedPw]
  );
}

module.exports = {
  findUserByUsername,
  findRoleByName,
  createRole,
  findUserByUsernameLight,
  updateUserRoleAndPassword,
  createUser,
};
