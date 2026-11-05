// Logika bisnis untuk autentikasi pengguna, penerbitan token JWT, logout, dan inisialisasi data seed

const { compare, hash } = require('../lib/crypto/bcrypt');
const pool    = require('../database/connection');
const AuthRepo = require('../repositories/AuthRepository');
const { signAccessToken, signRefreshToken } = require('../lib/crypto/jwt');
const { OAuth2Client } = require('google-auth-library');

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
  };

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

// Verifikasi Google ID Token menggunakan Google Auth Library
async function verifyGoogleToken(idToken) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!idToken) throw new Error('Token otentikasi Google wajib disertakan');
  if (!clientId) throw new Error('GOOGLE_CLIENT_ID belum dikonfigurasi di server');

  const client = new OAuth2Client(clientId);
  const ticket = await client.verifyIdToken({
    idToken,
    audience: clientId,
  });
  const payload = ticket.getPayload();
  if (!payload || !payload.email_verified) {
    throw new Error('Email akun Google belum terverifikasi');
  }
  return payload;
}

// Otentikasi Pengguna via Single Sign-On (SSO) Google
async function loginWithGoogle(credential) {
  let payload;
  try {
    payload = await verifyGoogleToken(credential);
  } catch (err) {
    const status = err.message.includes('belum dikonfigurasi') ? 500 : 401;
    return { error: 'Verifikasi akun Google gagal: ' + err.message, status };
  }

  const email = payload.email?.toLowerCase().trim();
  if (!email) {
    return { error: 'Email tidak ditemukan dari akun Google Anda', status: 400 };
  }

  // 1. Cari user di tabel users berdasarkan email
  let row = await AuthRepo.findUserByEmail(email);

  // 2. Jika user belum ada di tabel users, cek apakah email ini terdaftar sebagai kepala SPPG
  if (!row) {
    const sppg = await AuthRepo.findSPPGByEmailKepala(email);
    if (sppg) {
      // Dapatkan id role untuk Kepala SPPG
      let roleRow = await AuthRepo.findRoleByName(pool, 'Kepala SPPG');
      if (!roleRow) {
        roleRow = await AuthRepo.createRole(pool, 'Kepala SPPG');
      }

      // Generate username dari prefix email
      const baseUsername = email.split('@')[0].replace(/[^a-zA-Z0-9_]/g, '_');
      const randomSuffix = Math.floor(1000 + Math.random() * 9000);
      const generatedUsername = `${baseUsername}_${randomSuffix}`;
      const dummyHashedPw = await hash(require('crypto').randomBytes(16).toString('hex'), 10);

      const newUser = await AuthRepo.createUser(pool, {
        roleId: roleRow.id_role,
        username: generatedUsername,
        email: email,
        hashedPw: dummyHashedPw,
        isFirstLogin: false,
      });

      // Hubungkan record SPPG ke id_user yang baru dibuat
      await AuthRepo.linkSPPGToUser(sppg.id_sppg, newUser.id_user);

      row = await AuthRepo.findUserById(newUser.id_user);
    }
  }

  // 3. Jika tetap tidak terdaftar di users maupun sppg
  if (!row) {
    return {
      error: `Email Google (${email}) belum terdaftar sebagai staf atau pengelola MBG. Hubungi Administrator untuk mendaftarkan akun Anda.`,
      status: 403,
    };
  }

  // 4. Periksa apakah akun berstatus aktif
  if (!row.isactive) {
    return { error: 'Akun Anda dinonaktifkan oleh administrator. Hubungi tim MBG Kota Bandung.', status: 403 };
  }

  // Jika akun memiliki flag is_first_login, matikan karena otentikasi Google sudah membuktikan kepemilikan email
  if (row.is_first_login) {
    await pool.query('UPDATE users SET is_first_login = FALSE WHERE id_user = $1', [row.id_user]);
  }

  // Jika user role Kepala SPPG, pastikan tertaut ke SPPG
  if (row.role_nama === 'Kepala SPPG') {
    const sppg = await AuthRepo.findSPPGByEmailKepala(email);
    if (sppg && !sppg.id_user) {
      await AuthRepo.linkSPPGToUser(sppg.id_sppg, row.id_user);
    }
  }

  const sppgId = await AuthRepo.findSPPGIdByUserId(row.id_user);
  const user = {
    id:       row.id_user,
    username: row.username,
    email:    row.email,
    role:     row.role_nama,
    sppgId:   sppgId || null,
    name:     payload.name || row.username,
    avatar:   payload.picture || null,
  };

  const { token: accessToken } = signAccessToken({ id: user.id, role: user.role });
  const refreshToken = signRefreshToken({ id: user.id });

  return {
    accessToken,
    refreshToken,
    user,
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

    // Refresh Token Rotation (RTR):
    // 1. Blacklist token lama jika memiliki jti
    if (decoded.jti && decoded.exp) {
      await AuthRepo.blacklistToken(decoded.jti, new Date(decoded.exp * 1000));
    }

    // 2. Terbitkan access token baru dan refresh token baru
    const { token: accessToken } = signAccessToken({ id: row.id_user, role: row.role_nama });
    const newRefreshToken = signRefreshToken({ id: row.id_user });

    return { accessToken, refreshToken: newRefreshToken };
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

module.exports = { login, loginWithGoogle, changePassword, refreshAccessToken, logout, seedDevelopmentData };
