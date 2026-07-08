// middleware/upload.js — Multer file upload configuration
// ─────────────────────────────────────────────────────────────────────────────
const multer = require('multer');

/**
 * Multer instance configured for in-memory storage.
 * File is available as req.file.buffer downstream.
 * Max file size: 50 MB.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
});

module.exports = { upload };
