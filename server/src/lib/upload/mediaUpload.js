/**
 * @file mediaUpload.js
 * @description Middleware Multer untuk upload foto dan video menu harian & dokumentasi inspeksi SPPG.
 * Mengikuti standar security hardening: allowlist MIME type, limit ukuran file, penamaan random non-prediktif.
 */

const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');

const UPLOAD_DIR = path.resolve(__dirname, '../../../uploads/sppg');

// Pastikan folder upload tujuan tersedia
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Allowlist MIME type dan ekstensi aman yang diizinkan
const ALLOWED_MIME_MAP = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = ALLOWED_MIME_MAP[file.mimetype] || path.extname(file.originalname).toLowerCase();
    const safeName = `sppg-${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    cb(null, safeName);
  },
});

const mediaUpload = multer({
  storage,
  limits: {
    fileSize: 75 * 1024 * 1024, // Maksimal 75 MB per berkas (cukup untuk video 1080p singkat/foto resolusi tinggi)
    files: 5,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_MAP[file.mimetype]) {
      return cb(
        new Error(`Format berkas '${file.mimetype}' tidak diizinkan. Gunakan JPG, PNG, WEBP, MP4, WEBM, atau MOV.`),
        false
      );
    }
    cb(null, true);
  },
});

module.exports = { mediaUpload };

