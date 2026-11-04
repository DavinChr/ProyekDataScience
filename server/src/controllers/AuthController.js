// Handler endpoint autentikasi pengguna (Login, Google SSO, Refresh Token, Ganti Password, Logout, dan Profil)

const { handle } = require('../middleware/errorHandler');
const { validateLoginInput } = require('../validators/auth.validator');
const AuthService = require('../services/AuthService');

// Proses login: validasi kredensial, buat JWT access token, dan kirim refresh token via HttpOnly Cookie
const login = handle(async (req, res) => {
  const validationError = validateLoginInput(req.body);
  if (validationError) return res.status(400).json({ error: validationError });

  const result = await AuthService.login(req.body.username, req.body.password);

  if (result.error) {
    // Jika login pertama kali, kirim status 403 agar frontend mengarahkan ke form buat password baru
    if (result.first_login) {
      return res.status(403).json(result);
    }
    return res.status(result.status).json({ error: result.error });
  }

  // Simpan refresh token di HttpOnly Cookie agar aman dari pencurian via serangan XSS
  const isProduction = process.env.NODE_ENV === 'production';
  res.cookie('refreshToken', result.refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // Berlaku 7 hari
    path: '/'
  });

  res.json({
    accessToken: result.accessToken,
    user: result.user
  });
});

// Proses login via Google Single Sign-On (SSO)
const loginGoogle = handle(async (req, res) => {
  const credential = req.body?.credential || req.body?.idToken;
  if (!credential) {
    return res.status(400).json({ error: 'Kredensial Google (credential/idToken) wajib disertakan' });
  }

  const result = await AuthService.loginWithGoogle(credential);

  if (result.error) {
    return res.status(result.status || 401).json({ error: result.error });
  }

  const isProduction = process.env.NODE_ENV === 'production';
  res.cookie('refreshToken', result.refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // Berlaku 7 hari
    path: '/'
  });

  res.json({
    accessToken: result.accessToken,
    user: result.user
  });
});

// Mengubah kata sandi pengguna (biasanya dipanggil pada alur login pertama atau reset kata sandi)
const changePassword = handle(async (req, res) => {
  const { userId, newPassword, oldPassword } = req.body;
  if (!userId || !newPassword || !oldPassword) return res.status(400).json({ error: 'Data tidak lengkap. oldPassword wajib disertakan.' });

  const result = await AuthService.changePassword(userId, newPassword, oldPassword);
  if (result.error) return res.status(result.status || 400).json({ error: result.error });
  res.json({ success: true, message: 'Password berhasil diubah, silakan login kembali.' });
});

// Memperbarui Access Token yang kadaluarsa menggunakan Refresh Token (dengan Refresh Token Rotation)
const refresh = handle(async (req, res) => {
  const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!refreshToken) return res.status(401).json({ error: 'Refresh token tidak ditemukan' });

  const result = await AuthService.refreshAccessToken(refreshToken);
  if (result.error) return res.status(result.status).json({ error: result.error });

  // Rotasi cookie refresh token baru
  if (result.refreshToken) {
    const isProduction = process.env.NODE_ENV === 'production';
    res.cookie('refreshToken', result.refreshToken, {
      httpOnly: true,
      secure: isProduction,
      sameSite: isProduction ? 'none' : 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000,
      path: '/'
    });
  }

  res.json({ accessToken: result.accessToken });
});

// Logout pengguna: cabut jti token di daftar blacklist dan hapus cookie refresh token
const logout = handle(async (req, res) => {
  if (req.tokenJti && req.tokenExp) {
    await AuthService.logout(req.tokenJti, req.tokenExp);
  }

  // Cabut refresh token jika ada di cookie
  const refreshToken = req.cookies?.refreshToken;
  if (refreshToken) {
    try {
      const { verifyRefreshToken } = require('../lib/crypto/jwt');
      const decoded = verifyRefreshToken(refreshToken);
      if (decoded?.jti && decoded?.exp) {
        await AuthService.logout(decoded.jti, decoded.exp);
      }
    } catch (_) {
      // Abaikan jika token invalid/sudah kadaluarsa
    }
  }

  const isProduction = process.env.NODE_ENV === 'production';
  res.clearCookie('refreshToken', {
    httpOnly: true,
    secure: isProduction,
    sameSite: isProduction ? 'none' : 'lax',
    path: '/'
  });
  res.json({ success: true, message: 'Berhasil logout' });
});

// Mendapatkan data profil pengguna yang sedang login berdasarkan token aktif
const me = handle(async (req, res) => {
  res.json({
    user: {
      id: req.userId,
      role: req.userRole
    }
  });
});

module.exports = { login, loginGoogle, changePassword, refresh, logout, me };
