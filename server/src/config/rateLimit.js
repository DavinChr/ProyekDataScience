// Konfigurasi pembatasan laju request (Rate Limiting) untuk menangkal brute-force dan spamming

const rateLimit = require('express-rate-limit');

// Rate limiter umum untuk seluruh endpoint API (default 1000 request / 15 menit per IP agar dashboard analytics tidak terblokir)
const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: parseInt(process.env.GENERAL_RATE_LIMIT_MAX, 10) || 1000,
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

// Rate limiter terdedikasi untuk External Integration API (default 60 request / 15 menit per IP)
const integrationLimiter = rateLimit({
  windowMs: parseInt(process.env.INTEGRATION_RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  max: parseInt(process.env.INTEGRATION_RATE_LIMIT_MAX, 10) || 60,
  message: {
    success: false,
    error: {
      code: 'RATE_LIMIT_EXCEEDED',
      message: 'Batas kuota panggilan API terlampaui. Coba lagi dalam beberapa menit.',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// Rate limiter khusus untuk dokumentasi Swagger UI dan OpenAPI spec (default 30 request / 1 menit per IP)
const docsLimiter = rateLimit({
  windowMs: parseInt(process.env.INTEGRATION_DOCS_RATE_LIMIT_WINDOW_MS, 10) || 60 * 1000,
  max: parseInt(process.env.INTEGRATION_DOCS_RATE_LIMIT_MAX, 10) || 30,
  message: {
    success: false,
    error: {
      code: 'DOCS_RATE_LIMIT_EXCEEDED',
      message: 'Batas kuota akses dokumentasi API terlampaui. Coba lagi dalam 1 menit.',
    },
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  generalLimiter,
  authLimiter,
  integrationLimiter,
  docsLimiter,
};
