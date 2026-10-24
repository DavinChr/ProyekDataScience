// Middleware untuk mendeteksi dan menyematkan role pengguna ke req.userRole tanpa memblokir request
// SECURITY: Hanya menggunakan req.userId yang sudah divalidasi oleh JWT middleware,
// BUKAN dari header x-user-id yang bisa dipalsukan oleh client.

const { resolveUserRole } = require('../config/permissions');

async function attachUserRole(req, res, next) {
  // Hanya resolve role jika userId sudah diset oleh middleware autentikasi (JWT)
  if (req.userId && req.userId !== 0) {
    const role = await resolveUserRole(req.userId);
    if (role) {
      req.userRole = role;
    }
  }
  next();
}

module.exports = { attachUserRole };
