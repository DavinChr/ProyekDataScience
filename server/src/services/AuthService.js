// services/AuthService.js — Business logic for authentication
// ─────────────────────────────────────────────────────────────────────────────
const { compare, hash } = require('../lib/crypto/bcrypt');
const { sha256 } = require('../lib/crypto/hash');
const pool    = require('../database/connection');
const AuthRepo = require('../repositories/AuthRepository');

const { signAccessToken, signRefreshToken } = require('../lib/crypto/jwt');

/**
 * Verify a plaintext password against a stored hash.
 * Supports both SHA-256 (legacy, from import_to_db.py) and bcrypt.
 *
 * @param {string} plaintext  User-supplied password
 * @param {string} stored     Stored hash (sha256 hex or bcrypt hash)
 * @returns {Promise<boolean>}
 */
async function verifyPassword(plaintext, stored) {
  const sha256Hash = sha256(plaintext);
  if (stored === sha256Hash) return true;
  try {
    return await compare(plaintext, stored);
  } catch (_) {
    return false;
  }
}

/**
 * Login a user.
 * @returns {{ accessToken?: string, refreshToken?: string, user?: object, error?: string, status?: number, first_login?: boolean }}
 */
async function login(username, password) {
  const row = await AuthRepo.findUserByUsername(username);
  if (!row) return { error: 'Username atau password salah', status: 401 };
  if (!row.isactive) return { error: 'Akun tidak aktif. Hubungi administrator.', status: 403 };

  const isValid = await verifyPassword(password, row.password);
  if (!isValid) return { error: 'Username atau password salah', status: 401 };

  const user = {
    id:       row.id_user,
    username: row.username,
    email:    row.email,
    role:     row.role_nama,
  };

  // ALL accounts with is_first_login = true must change their password.
  // Dummy/seed accounts have this flag explicitly set to FALSE in seedDevelopmentData().
  if (row.is_first_login) {
    return {
      error: 'Anda harus mengganti password saat pertama kali login',
      status: 403,
      first_login: true,
      user_id: user.id
    };
  }

  const { token: accessToken } = signAccessToken({ id: user.id, role: user.role });
  const refreshToken = signRefreshToken({ id: user.id });

  return {
    accessToken,
    refreshToken,
    user
  };
}

/**
 * Change password for first login
 */
async function changePassword(userId, newPassword) {
  const hashedPw = await hash(newPassword, 12);
  await AuthRepo.updatePassword(userId, hashedPw);
  return { success: true };
}

/**
 * Refresh access token
 */
async function refreshAccessToken(refreshToken) {
  try {
    const decoded = require('../lib/crypto/jwt').verifyRefreshToken(refreshToken);
    // Kita harus fetch user lagi untuk memastikan role terupdate dan akun masih aktif
    const client = await pool.connect();
    let row;
    try {
      const res = await client.query(
        'SELECT u.id_user, r.nama as role_nama, u.isactive FROM users u LEFT JOIN roles r ON u.id_role = r.id_role WHERE u.id_user = $1',
        [decoded.id]
      );
      row = res.rows[0];
    } finally {
      client.release();
    }

    if (!row || !row.isactive) {
      return { error: 'Akun tidak valid atau tidak aktif', status: 401 };
    }

    const { token: accessToken } = signAccessToken({ id: row.id_user, role: row.role_nama });
    return { accessToken };
  } catch (err) {
    return { error: 'Refresh token tidak valid atau kadaluarsa', status: 401 };
  }
}

/**
 * Logout (blacklist JTI)
 */
async function logout(jti, expTimestamp) {
  // expTimestamp is in seconds (from JWT payload)
  const expiresAt = new Date(expTimestamp * 1000);
  await AuthRepo.blacklistToken(jti, expiresAt);
  return { success: true };
}

/**
 * Seed development roles and users.
 * Idempotent: existing users get their role + password reset.
 *
 * @returns {{ success: boolean, roles: object, users: array }}
 */
async function seedDevelopmentData() {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // ── Ensure roles exist ──────────────────────────────────────────────────
    const roleNames = ['Admin', 'Super Admin', 'Editor', 'Kepala SPPG', 'Guest'];
    const roleIds = {};

    for (const roleName of roleNames) {
      const existing = await AuthRepo.findRoleByName(client, roleName);
      if (existing) {
        roleIds[roleName] = existing.id_role;
      } else {
        const inserted = await AuthRepo.createRole(client, roleName);
        roleIds[roleName] = inserted.id_role;
      }
    }

    // ── Ensure dummy users exist ────────────────────────────────────────────
    const dummyUsers = [
      { username: 'admin',      email: 'admin@mbg.local',      password: 'changepass123', role: 'Admin' },
      { username: 'superadmin', email: 'superadmin@mbg.local',  password: 'changepass123', role: 'Super Admin' },
      { username: 'editor',     email: 'editor@mbg.local',      password: 'changepass123', role: 'Editor' },
      { username: 'kepala',     email: 'kepala@mbg.local',      password: 'changepass123', role: 'Kepala SPPG' },
      { username: 'guest',      email: 'guest@mbg.local',       password: 'changepass123', role: 'Guest' },
    ];

    const results = [];
    for (const du of dummyUsers) {
      const hashedPw = sha256(du.password);
      const exists = await AuthRepo.findUserByUsernameLight(client, du.username);
      if (exists) {
        // Reset role, password, AND is_first_login = FALSE for dummy accounts
        await client.query(
          'UPDATE users SET id_role = $1, password = $2, is_first_login = FALSE WHERE id_user = $3',
          [roleIds[du.role], hashedPw, exists.id_user]
        );
        results.push({ username: du.username, status: 'exists (role + password + first_login reset)', role: du.role });
      } else {
        await AuthRepo.createUser(client, {
          roleId: roleIds[du.role],
          username: du.username,
          email: du.email,
          hashedPw,
          isFirstLogin: false, // dummy accounts never need first-login flow
        });
        results.push({ username: du.username, status: 'created', role: du.role, password: du.password });
      }
    }

    await client.query('COMMIT');
    return { success: true, roles: roleIds, users: results };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { login, changePassword, refreshAccessToken, logout, seedDevelopmentData };
