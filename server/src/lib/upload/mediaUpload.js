/**
 * @file mediaUpload.js
 * @description Middleware Multer untuk upload foto dan video menu harian & dokumentasi inspeksi SPPG.
 * Mengikuti standar security hardening: allowlist MIME type, limit ukuran file, penamaan random non-prediktif.
 */

const multer = require('multer');
const path = require('path');
const crypto = require('crypto');
const fs = require('fs');
const { RESOLVED_UPLOAD_DIR } = require('../../config/env');

const BASE_UPLOAD_DIR = RESOLVED_UPLOAD_DIR;
const UPLOAD_DIR = path.join(BASE_UPLOAD_DIR, 'sppg');

// Pastikan folder upload tujuan tersedia
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Allowlist MIME type dan ekstensi aman yang diizinkan
const ALLOWED_MIME_MAP = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/pjpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'video/mp4': '.mp4',
  'video/x-m4v': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov',
  'video/x-quicktime': '.mov',
  'video/ogg': '.ogv',
};

// Ekstensi aman sebagai fallback ketika mobile/browser mengirim application/octet-stream
const ALLOWED_EXTENSION_MAP = {
  '.jpg': '.jpg',
  '.jpeg': '.jpg',
  '.png': '.png',
  '.webp': '.webp',
  '.mp4': '.mp4',
  '.m4v': '.mp4',
  '.webm': '.webm',
  '.mov': '.mov',
  '.ogv': '.ogv',
};

function resolveSafeExtension(file) {
  const mime = String(file.mimetype || '').toLowerCase().trim();
  if (ALLOWED_MIME_MAP[mime]) {
    return ALLOWED_MIME_MAP[mime];
  }
  const origExt = path.extname(file.originalname || '').toLowerCase();
  if (mime === 'application/octet-stream' && ALLOWED_EXTENSION_MAP[origExt]) {
    return ALLOWED_EXTENSION_MAP[origExt];
  }
  return null;
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    if (!fs.existsSync(UPLOAD_DIR)) {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    }
    cb(null, UPLOAD_DIR);
  },
  filename: (_req, file, cb) => {
    const ext = resolveSafeExtension(file) || path.extname(file.originalname || '').toLowerCase();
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
    const ext = resolveSafeExtension(file);
    if (!ext) {
      return cb(
        new Error(`Format berkas '${file.mimetype}' tidak diizinkan. Gunakan JPG, PNG, WEBP, MP4, WEBM, atau MOV.`),
        false
      );
    }
    cb(null, true);
  },
});

module.exports = { mediaUpload, UPLOAD_DIR, BASE_UPLOAD_DIR };

