// lib/upload/multer.js — Multer file upload configuration
// ─────────────────────────────────────────────────────────────────────────────
// Enforces MIME type and file-size limits before the file reaches any handler.
// ─────────────────────────────────────────────────────────────────────────────
const multer = require('multer');
const { MAX_FILE_SIZE_MB } = require('../../config/import');

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Multer instance — in-memory storage, OOXML MIME enforcement, 10 MB cap.
 * File is available as req.file.buffer downstream.
 */
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_MB * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype !== XLSX_MIME) {
      return cb(
        Object.assign(new Error(`Tipe file tidak valid. Hanya file .xlsx yang diizinkan (diterima: ${file.mimetype})`), { code: 'INVALID_FILE_TYPE' }),
        false
      );
    }
    cb(null, true);
  },
});

module.exports = { upload };

