// validators/upload.validator.js — Validation for file uploads
// ─────────────────────────────────────────────────────────────────────────────

const { MAX_SHEETS, MAX_ROWS_PER_SHEET, MAX_COLS_PER_SHEET } = require('../config/import');

// OOXML / ZIP magic bytes: PK\x03\x04
const XLSX_MAGIC = [0x50, 0x4b, 0x03, 0x04];

/**
 * Validate that a file was provided in the request.
 * @param {Express.Multer.File|undefined} file
 * @returns {string|null} Error message or null if valid
 */
function validateFilePresent(file) {
  if (!file) return 'File tidak ditemukan dalam request';
  return null;
}

/**
 * Validate OOXML magic bytes (PK\x03\x04) to prevent spoofed MIME types.
 * Must be called after Multer has buffered the file.
 *
 * @param {Buffer} buffer  req.file.buffer
 * @returns {string|null}  Error message or null if valid
 */
function validateXlsxMagicBytes(buffer) {
  if (!buffer || buffer.length < 4) {
    return 'File terlalu kecil atau kosong';
  }
  for (let i = 0; i < XLSX_MAGIC.length; i++) {
    if (buffer[i] !== XLSX_MAGIC[i]) {
      return 'File bukan XLSX valid — magic bytes tidak cocok (kemungkinan file rusak atau dimanipulasi)';
    }
  }
  return null;
}

/**
 * Validate workbook shape against configured limits.
 * Prevents DoS via oversized spreadsheets.
 *
 * @param {object} workbook  XLSX workbook object (from xlsx.read)
 * @returns {string|null}
 */
function validateWorkbookShape(workbook) {
  const sheetNames = workbook.SheetNames || [];

  if (sheetNames.length > MAX_SHEETS) {
    return `Workbook memiliki terlalu banyak sheet (${sheetNames.length}). Maksimum: ${MAX_SHEETS}`;
  }

  for (const sheetName of sheetNames) {
    const ws = workbook.Sheets[sheetName];
    if (!ws || !ws['!ref']) continue;

    const XLSX = require('xlsx');
    const range = XLSX.utils.decode_range(ws['!ref']);
    const rowCount = range.e.r;            // 0-indexed last row
    const colCount = range.e.c + 1;       // 0-indexed last col → 1-indexed count

    if (rowCount > MAX_ROWS_PER_SHEET) {
      return `Sheet "${sheetName}" melebihi batas maksimum baris (${rowCount} > ${MAX_ROWS_PER_SHEET})`;
    }
    if (colCount > MAX_COLS_PER_SHEET) {
      return `Sheet "${sheetName}" melebihi batas maksimum kolom (${colCount} > ${MAX_COLS_PER_SHEET})`;
    }
  }

  return null;
}

module.exports = { validateFilePresent, validateXlsxMagicBytes, validateWorkbookShape };
