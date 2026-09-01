/**
 * @file requestId.js
 * @description Middleware Express untuk menghasilkan dan menginjeksi X-Request-ID unik pada setiap request.
 * Mempermudah pelacakan rantai log terdistribusi (distributed tracing) di seluruh siklus hidup request.
 * @module MiddlewareRequestId
 */

const { randomUUID } = require('crypto');

/**
 * Mengaitkan UUID unik ke objek request dan menetapkannya pada header response.
 * Jika client sudah mengirimkan header 'x-request-id', ID tersebut akan digunakan kembali (trace propagation).
 *
 * @function requestIdMiddleware
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi callback Express.
 * @returns {void}
 */
function requestIdMiddleware(req, res, next) {
  // Gunakan header request yang ada atau buat UUID v4 baru jika belum tersedia
  const reqId = req.headers['x-request-id'] || randomUUID();
  
  // Pasang ke objek req agar dapat diakses oleh logger atau middleware lain
  req.id = reqId;

  // Sertakan di response header agar client dapat menyertakan ID ini saat melaporkan error
  res.setHeader('X-Request-ID', reqId);
  
  next();
}

module.exports = requestIdMiddleware;
