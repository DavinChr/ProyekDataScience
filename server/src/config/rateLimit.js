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

// Rate limiter ketat untuk endpoint Multi-Factor Authentication / OTP (5 request / 5 menit per IP)
const mfaLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 5,
  message: { error: 'Terlalu banyak percobaan kode verifikasi. Tunggu 5 menit sebelum mencoba kembali.' },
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

// Rate limiter untuk import file/data (10 request / 5 menit)
const importLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 10,
  message: { success: false, error: 'Terlalu banyak permintaan import data. Coba lagi dalam 5 menit.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Guard batas konkurensi import (maksimal 2 import simultan)
let activeImports = 0;
const MAX_CONCURRENT_IMPORTS = 2;
const importConcurrencyGuard = (req, res, next) => {
  if (activeImports >= MAX_CONCURRENT_IMPORTS) {
    return res.status(429).json({
      success: false,
      error: 'Sistem sedang memproses import lain. Silakan coba beberapa saat lagi.',
    });
  }
  activeImports++;
  let finished = false;
  const cleanup = () => {
    if (!finished) {
      finished = true;
      activeImports = Math.max(0, activeImports - 1);
    }
  };
  res.on('finish', cleanup);
  res.on('close', cleanup);
  next();
};

// Rate limiter khusus untuk proses sinkronisasi dataset berat (maks 10 permintaan / 10 menit per IP)
const syncLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    error: 'Batas frekuensi sinkronisasi dataset tercapai. Harap tunggu beberapa menit sebelum menyinkronkan kembali.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  generalLimiter,
  authLimiter,
  mfaLimiter,
  integrationLimiter,
  docsLimiter,
  importLimiter,
  importConcurrencyGuard,
  syncLimiter,
};
