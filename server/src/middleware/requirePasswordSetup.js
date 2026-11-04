// Middleware penegakan kebijakan penggantian password saat login pertama kali (first-login policy)
// Mencegah akun baru yang belum mengganti password awal mengakses endpoint terproteksi

const AuthRepo = require('../repositories/AuthRepository');
const { verifyAccessToken } = require('../lib/crypto/jwt');

async function requirePasswordSetup(req, res, next) {
  try {
    if (!req.userId) {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ error: 'Autentikasi diperlukan.' });
      }
      const token = authHeader.split(' ')[1];
      const decoded = verifyAccessToken(token);
      if (decoded.jti) {
        const isBlacklisted = await AuthRepo.isTokenBlacklisted(decoded.jti);
        if (isBlacklisted) {
          return res.status(401).json({ error: 'Token tidak valid atau sudah dicabut' });
        }
      }
      req.userId = decoded.id;
      req.userRole = decoded.role;
      req.tokenJti = decoded.jti;
      req.tokenExp = decoded.exp;
    }

    const user = await AuthRepo.findUserById(req.userId);
    if (!user) {
      return res.status(401).json({ error: 'User tidak ditemukan.' });
    }

    // Jika pengguna masih berada pada status login pertama kali, wajibkan ganti password terlebih dahulu
    if (user.is_first_login) {
      return res.status(403).json({
        error: 'Anda harus mengganti password sebelum mengakses fitur ini.',
        must_change_password: true,
        user_id: req.userId,
      });
    }

    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token tidak valid atau kadaluarsa' });
    }
    console.error('[requirePasswordSetup] Database error:', err.message);
    return res.status(500).json({ error: 'Terjadi kesalahan internal saat memeriksa status akun.' });
  }
}

module.exports = { requirePasswordSetup };
