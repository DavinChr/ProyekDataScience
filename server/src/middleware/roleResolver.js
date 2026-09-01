/**
 * @file roleResolver.js
 * @description Middleware opsional untuk mengekstrak dan memasang role pengguna ke objek request
 * tanpa memblokir request jika pengguna tidak memiliki role tertentu (non-blocking).
 * @module MiddlewareRoleResolver
 */

const { resolveUserRole } = require('../config/permissions');

/**
 * Membaca header 'x-user-id' (jika ada) dan melampirkan informasi role ke `req.userRole`.
 * Sangat berguna untuk endpoint publik atau semi-terproteksi yang ingin memberikan respon
 * berbeda berdasarkan status otorisasi user tanpa menolak request pengunjung anonim.
 *
 * @async
 * @function attachUserRole
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi callback Express.
 * @returns {Promise<void>}
 */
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
