/**
 * @file requirePasswordSetup.js
 * @description Middleware penegakan kebijakan penggantian password saat login pertama kali (first-login policy).
 * Mencegah pengguna yang memiliki status `is_first_login = true` mengakses rute terproteksi
 * sebelum menyelesaikan pengaturan kata sandi baru.
 * @module MiddlewareRequirePasswordSetup
 */

const AuthRepo = require('../repositories/AuthRepository');

/**
 * Memvalidasi apakah pengguna wajib mengganti password akunnya terlebih dahulu.
 *
 * Mengapa query database langsung dilakukan di sini daripada membaca klaim token JWT?
 * Untuk mencegah celah keamanan: jika pengguna sudah mengganti password di satu perangkat,
 * klaim statis pada token lama di perangkat lain tidak boleh mengunci atau membiarkan akses
 * tanpa sinkronisasi langsung dengan status riil akun di basis data.
 *
 * @async
 * @function requirePasswordSetup
 * @param {import('express').Request} req - Objek request Express yang sudah melalui middleware requireAuth.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi callback Express.
 * @returns {Promise<void|import('express').Response>}
 */
async function requirePasswordSetup(req, res, next) {
  // req.userId harus sudah di-set oleh middleware autentikasi sebelumnya
  if (!req.userId) {
    return res.status(401).json({ error: 'Autentikasi diperlukan.' });
  }

  try {
    const user = await AuthRepo.findUserById(req.userId);
    if (!user) {
      return res.status(401).json({ error: 'User tidak ditemukan.' });
    }

    // Jika akun masih berstatus login pertama, tolak request dengan status HTTP 403 Forbidden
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
