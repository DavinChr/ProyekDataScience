// Middleware penegakan kebijakan penggantian password saat login pertama kali (first-login policy)
// Mencegah akun baru yang belum mengganti password awal mengakses endpoint terproteksi

const AuthRepo = require('../repositories/AuthRepository');

async function requirePasswordSetup(req, res, next) {
  if (!req.userId) {
    return res.status(401).json({ error: 'Autentikasi diperlukan.' });
  }

  try {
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
    console.error('[requirePasswordSetup] Database error:', err.message);
    return res.status(500).json({ error: 'Terjadi kesalahan internal saat memeriksa status akun.' });
  }
}

module.exports = { requirePasswordSetup };
