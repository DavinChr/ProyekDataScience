// Konfigurasi middleware Multer untuk penanganan upload berkas Excel (.xlsx)
// Menyimpan berkas di memori sementara (RAM) dan memvalidasi ukuran serta tipe MIME

const multer = require('multer');
const { MAX_FILE_SIZE_MB } = require('../../config/import');

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

// Instance Multer: penyimpanan RAM (memoryStorage), batas ukuran maks, dan filter hanya .xlsx
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_FILE_SIZE_MB * 1024 * 1024,
    files: 1,
    fields: 10,
    parts: 20,
  },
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
