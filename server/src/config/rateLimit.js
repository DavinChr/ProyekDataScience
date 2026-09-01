// Konfigurasi pembatasan laju request (Rate Limiting) untuk menangkal brute-force dan spamming

const rateLimit = require('express-rate-limit');

// Rate limiter umum untuk seluruh endpoint API (100 request / 15 menit per IP)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: { error: 'Terlalu banyak permintaan, coba lagi nanti.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter ketat untuk endpoint autentikasi (5 request / 15 menit per IP)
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
