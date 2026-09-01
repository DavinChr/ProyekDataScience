// Middleware opsional untuk mendeteksi dan menyematkan role pengguna ke req.userRole tanpa memblokir request

const { resolveUserRole } = require('../config/permissions');

async function attachUserRole(req, res, next) {
  const userId = req.headers['x-user-id'];
  if (userId && userId !== '0') {
    const role = await resolveUserRole(userId);
    if (role) {
      req.userRole = role;
      req.userId = parseInt(userId);
    }
  }
  next();
}

module.exports = { attachUserRole };
