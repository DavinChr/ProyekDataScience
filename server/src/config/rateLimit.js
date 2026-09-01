/**
 * @file rateLimit.js
 * @description Konfigurasi pembatasan laju request (Rate Limiting) untuk mencegah serangan brute force,
 * spamming, dan Denial of Service (DoS) pada endpoint API.
 * @module ConfigRateLimit
 */

const rateLimit = require('express-rate-limit');

/**
 * Rate limiter umum untuk seluruh endpoint API.
 * Membatasi setiap alamat IP maksimal 100 request dalam jendela waktu 15 menit.
 *
 * @type {import('express-rate-limit').RateLimitRequestHandler}
 */
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Terlalu banyak permintaan, coba lagi nanti.' },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Rate limiter ketat untuk endpoint autentikasi (login, register, reset password).
 * Membatasi setiap alamat IP maksimal 5 request dalam jendela waktu 15 menit untuk menangkal brute-force kata sandi.
 *
 * @type {import('express-rate-limit').RateLimitRequestHandler}
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { error: 'Terlalu banyak percobaan login, coba lagi setelah 15 menit.' },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  generalLimiter,
  authLimiter,
};
