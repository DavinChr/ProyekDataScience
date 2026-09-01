// Validator berkas unggahan Excel (.xlsx)
// Memvalidasi keberadaan file, magic bytes biner ZIP/OOXML, serta batas jumlah baris dan kolom (mencegah DoS)

const { MAX_SHEETS, MAX_ROWS_PER_SHEET, MAX_COLS_PER_SHEET } = require('../config/import');

// Magic bytes header format OOXML / ZIP: PK\x03\x04
const XLSX_MAGIC = [0x50, 0x4b, 0x03, 0x04];

// Memvalidasi apakah file terlampir di dalam request
function validateFilePresent(file) {
  if (!file) return 'File tidak ditemukan dalam request';
  return null;
}

// Memvalidasi magic bytes berkas buffer untuk memastikan file benar-benar biner XLSX asli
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

// Memvalidasi batasan dimensi struktur lembar kerja (jumlah sheet, baris, dan kolom)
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
    const rowCount = range.e.r;
    const colCount = range.e.c + 1;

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
