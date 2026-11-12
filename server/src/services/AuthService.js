// Logika bisnis untuk autentikasi pengguna, penerbitan token JWT, logout, dan inisialisasi data seed

const { compare, hash } = require('../lib/crypto/bcrypt');
const pool    = require('../database/connection');
const AuthRepo = require('../repositories/AuthRepository');
const { signAccessToken, signRefreshToken } = require('../lib/crypto/jwt');

// Memverifikasi kecocokan password teks mentah dengan hash yang tersimpan (Bcrypt + transisi aman legacy SHA-256)
async function verifyPassword(plaintext, stored) {
  try {
    if (stored && stored.startsWith('$2')) {
      return await compare(plaintext, stored);
    }
    if (stored && stored.length === 64) {
      const crypto = require('crypto');
      const sha256Hash = crypto.createHash('sha256').update(plaintext).digest('hex');
      return crypto.timingSafeEqual(Buffer.from(stored, 'hex'), Buffer.from(sha256Hash, 'hex'));
    }
    return await compare(plaintext, stored);
  } catch (_) {
    return false;
  }
}

// Menangani proses login pengguna dan penerbitan pasangan token JWT
async function login(username, password) {
  const row = await AuthRepo.findUserByUsername(username);
  if (!row) return { error: 'Username atau password salah', status: 401 };
  if (!row.isactive) return { error: 'Akun tidak aktif. Hubungi administrator.', status: 403 };

  const isValid = await verifyPassword(password, row.password);
  if (!isValid) return { error: 'Username atau password salah', status: 401 };

  // Migrasi transisi: otomatis upgrade hash legacy SHA-256 ke Bcrypt round 12
  if (row.password && row.password.length === 64 && !row.password.startsWith('$2')) {
    const upgradedPw = await hash(password, 12);
    await AuthRepo.updatePassword(row.id_user, upgradedPw);
  }

  const sppgId = await AuthRepo.findSPPGIdByUserId(row.id_user);
  const user = {
    id:       row.id_user,
    username: row.username,
    email:    row.email,
    role:     row.role_nama,
    sppgId:   sppgId || null,
    mfaEnabled: Boolean(row.mfa_enabled),
  };

  // Jika akun mengaktifkan MFA, terbitkan token sesi challenge
  if (row.mfa_enabled) {
    const { signMfaSessionToken } = require('../lib/crypto/jwt');
    const mfaSessionToken = signMfaSessionToken({ id: user.id, username: user.username });
    return {
      mfaRequired: true,
      mfaSessionToken,
    };
  }

  // Wajibkan ubah kata sandi jika akun masih berstatus login pertama kali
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

// Mengganti kata sandi pengguna (menggunakan salt bcrypt round 12)
// Jika oldPassword diberikan (dari form Ubah Password), cocokkan dengan hash lama sebelum menyimpan yang baru
async function changePassword(userId, newPassword, oldPassword) {
  // Verifikasi kecocokan dengan hash yang tersimpan di DB
  const userRow = await AuthRepo.findUserById(userId);
  if (!userRow) return { error: 'Pengguna tidak ditemukan', status: 404 };

  const isMatch = await verifyPassword(oldPassword, userRow.password);
  if (!isMatch) {
    return { error: 'Password lama tidak sesuai', status: 401 };
  }

  const hashedPw = await hash(newPassword, 12);
  await AuthRepo.updatePassword(userId, hashedPw);
  return { success: true };
}

// Memperbarui Access Token menggunakan Refresh Token yang valid dengan rotasi token (RTR)
async function refreshAccessToken(refreshToken) {
  try {
    const decoded = require('../lib/crypto/jwt').verifyRefreshToken(refreshToken);

    // Cek apakah refresh token sudah di-blacklist (sudah di-revoke / logout / dirotasi sebelumnya)
    if (decoded.jti) {
      const isBlacklisted = await AuthRepo.isTokenBlacklisted(decoded.jti);
      if (isBlacklisted) {
        return { error: 'Refresh token telah dicabut', status: 401 };
      }
    }

    const client = await pool.connect();
    let row;
    try {
      const res = await client.query(
        'SELECT u.id_user, u.username, u.email, r.nama as role_nama, u.isactive FROM users u LEFT JOIN roles r ON u.id_role = r.id_role WHERE u.id_user = $1',
        [decoded.id]
      );
      row = res.rows[0];
    } finally {
      client.release();
    }

    if (!row || !row.isactive) {
      return { error: 'Akun tidak valid atau tidak aktif', status: 401 };
    }

    // Refresh Token Rotation (RTR):
    // 1. Blacklist token lama jika memiliki jti
    if (decoded.jti && decoded.exp) {
      await AuthRepo.blacklistToken(decoded.jti, new Date(decoded.exp * 1000));
    }

    // 2. Terbitkan access token baru dan refresh token baru
    const { token: accessToken } = signAccessToken({ id: row.id_user, role: row.role_nama });
    const newRefreshToken = signRefreshToken({ id: row.id_user });

    const sppgId = await AuthRepo.findSPPGIdByUserId(row.id_user);
    const user = {
      id:       row.id_user,
      username: row.username,
      email:    row.email,
      role:     row.role_nama,
      sppgId:   sppgId || null,
      mfaEnabled: Boolean(row.mfa_enabled),
    };

    return { accessToken, refreshToken: newRefreshToken, user };
  } catch (err) {
    return { error: 'Refresh token tidak valid atau kadaluarsa', status: 401 };
  }
}

// Memproses logout pengguna dengan memasukkan jti token ke daftar blacklist
async function logout(jti, expTimestamp) {
  const expiresAt = new Date(expTimestamp * 1000);
  await AuthRepo.blacklistToken(jti, expiresAt);
  return { success: true };
}

// Menginisialisasi data role master dan pengguna default untuk keperluan development
async function seedDevelopmentData() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed data development dilarang dijalankan pada environment production');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Pastikan role master tersedia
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

    // 2. Pastikan akun default tersedia (skip jika akun sudah ada, jangan reset password akun yang ada)
    const dummyUsers = [
      { username: 'admin',      email: 'admin@mbg.local',      password: 'changepass123', role: 'Admin' },
      { username: 'superadmin', email: 'superadmin@mbg.local',  password: 'changepass123', role: 'Super Admin' },
      { username: 'editor',     email: 'editor@mbg.local',      password: 'changepass123', role: 'Editor' },
      { username: 'kepala',     email: 'kepala@mbg.local',      password: 'changepass123', role: 'Kepala SPPG' },
      { username: 'guest',      email: 'guest@mbg.local',       password: 'changepass123', role: 'Guest' },
    ];

    const results = [];
    for (const du of dummyUsers) {
      const exists = await AuthRepo.findUserByUsernameLight(client, du.username);
      if (exists) {
        results.push({ username: du.username, status: 'already exists (skipped)', role: du.role });
      } else {
        const hashedPw = await hash(du.password, 12);
        await AuthRepo.createUser(client, {
          roleId: roleIds[du.role],
          username: du.username,
          email: du.email,
          hashedPw,
          isFirstLogin: false,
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

module.exports = { login, changePassword, refreshAccessToken, logout, seedDevelopmentData, verifyPassword };
