// services/AuthService.js — Business logic for authentication
// ─────────────────────────────────────────────────────────────────────────────
const crypto  = require('crypto');
const bcrypt  = require('bcrypt');
const pool    = require('../config/db');
const AuthRepo = require('../repositories/AuthRepository');

/**
 * Verify a plaintext password against a stored hash.
 * Supports both SHA-256 (legacy, from import_to_db.py) and bcrypt.
 *
 * @param {string} plaintext  User-supplied password
 * @param {string} stored     Stored hash (sha256 hex or bcrypt hash)
 * @returns {Promise<boolean>}
 */
async function verifyPassword(plaintext, stored) {
  const sha256Hash = crypto.createHash('sha256').update(plaintext).digest('hex');
  if (stored === sha256Hash) return true;
  try {
    return await bcrypt.compare(plaintext, stored);
  } catch (_) {
    return false;
  }
}

/**
 * Login a user.
 * @returns {{ user: object }|{ error: string, status: number }}
 */
async function login(username, password) {
  const row = await AuthRepo.findUserByUsername(username);
  if (!row) return { error: 'Username tidak ditemukan', status: 401 };
  if (!row.isactive) return { error: 'Akun tidak aktif', status: 403 };

  const isValid = await verifyPassword(password, row.password);
  if (!isValid) return { error: 'Password salah', status: 401 };

  return {
    user: {
      id:       row.id_user,
      username: row.username,
      email:    row.email,
      role:     row.role_nama,
    },
  };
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
      const hashedPw = crypto.createHash('sha256').update(du.password).digest('hex');
      const exists = await AuthRepo.findUserByUsernameLight(client, du.username);
      if (exists) {
        await AuthRepo.updateUserRoleAndPassword(client, exists.id_user, roleIds[du.role], hashedPw);
        results.push({ username: du.username, status: 'exists (role + password updated)', role: du.role });
      } else {
        await AuthRepo.createUser(client, {
          roleId: roleIds[du.role],
          username: du.username,
          email: du.email,
          hashedPw,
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

module.exports = { login, seedDevelopmentData };
