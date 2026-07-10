// services/import/ImportTemplateService.js — Template .xlsx generator
// ─────────────────────────────────────────────────────────────────────────────
// Generates a downloadable Excel template with styled headers, example rows,
// and a Metadata sheet so ImportService can version-check uploaded files.
// ─────────────────────────────────────────────────────────────────────────────
const ExcelJS = require('exceljs');

const TEMPLATE_VERSION = '1.0';

// ── Style constants ──────────────────────────────────────────────────────────
const HDR_FILL   = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
const HDR_FONT   = { bold: true, size: 11, color: { argb: 'FFFFFFFF' }, name: 'Calibri' };
const EX_FILL    = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } };
const EX_FONT    = { size: 10, italic: true, name: 'Calibri', color: { argb: 'FF6B7280' } };
const WARN_FILL  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF2F2' } };
const WARN_FONT  = { bold: true, size: 10, name: 'Calibri', color: { argb: 'FFDC2626' } };
const META_FILL  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
const META_FONT  = { bold: true, size: 10, color: { argb: 'FFFFFFFF' }, name: 'Calibri' };
const THIN_BORDER = {
  top: { style: 'thin' }, bottom: { style: 'thin' },
  left: { style: 'thin' }, right: { style: 'thin' },
};

/** Apply header row styling */
function styleHeaders(ws, colCount) {
  const row = ws.getRow(1);
  row.height = 24;
  for (let c = 1; c <= colCount; c++) {
    const cell = row.getCell(c);
    cell.fill   = HDR_FILL;
    cell.font   = HDR_FONT;
    cell.border = THIN_BORDER;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  }
}

/** Apply example-row styling (rows 2+) */
function styleExampleRows(ws, startRow, endRow, colCount) {
  for (let r = startRow; r <= endRow; r++) {
    for (let c = 1; c <= colCount; c++) {
      const cell = ws.getRow(r).getCell(c);
      cell.fill   = EX_FILL;
      cell.font   = EX_FONT;
      cell.border = THIN_BORDER;
      cell.alignment = { vertical: 'middle', wrapText: true };
    }
  }
}

/** Auto-fit column widths */
function autoFit(ws, headers) {
  headers.forEach((h, i) => {
    ws.getColumn(i + 1).width = Math.max(h.length + 4, 18);
  });
}

// ── Sheet builders ───────────────────────────────────────────────────────────

function buildMetadataSheet(wb) {
  const ws = wb.addWorksheet('Metadata');
  ws.columns = [
    { header: 'Key',   key: 'key',   width: 20 },
    { header: 'Value', key: 'value', width: 40 },
  ];
  styleHeaders(ws, 2);

  const dataRows = [
    { key: 'Version', value: TEMPLATE_VERSION },
    { key: 'Sheets',  value: 'SPPG,Sekolah,Pasar,Buruan SAE' },
    { key: 'Catatan', value: 'Jangan ubah nama sheet atau kolom header. Isi data dimulai dari baris ke-2.' },
  ];
  dataRows.forEach(r => ws.addRow(r));
  styleExampleRows(ws, 2, dataRows.length + 1, 2);

  // Override styling for the Key column with dark theme
  for (let r = 2; r <= dataRows.length + 1; r++) {
    const cell = ws.getRow(r).getCell(1);
    cell.fill = META_FILL;
    cell.font = META_FONT;
  }
}

function buildSPPGSheet(wb) {
  const headers = ['Nama SPPG', 'Nama Kepala', 'Kecamatan', 'Kelurahan', 'Alamat', 'Latitude', 'Longitude'];
  const ws = wb.addWorksheet('SPPG');
  ws.columns = headers.map((h, i) => ({ header: h, key: `c${i}`, width: 22 }));
  styleHeaders(ws, headers.length);
  autoFit(ws, headers);

  // 2 example rows
  const examples = [
    ['SPPG Antapani', 'Budi Santoso', 'Antapani', 'Antapani Kidul', 'Jl. AH Nasution No.1', -6.9218, 107.6535],
    ['SPPG Bandung Wetan', 'Siti Rahayu', 'Bandung Wetan', 'Tamansari', 'Jl. Tamansari No.5', -6.9025, 107.6187],
  ];
  examples.forEach(ex => ws.addRow(ex));
  styleExampleRows(ws, 2, 3, headers.length);
}

function buildSekolahSheet(wb) {
  const headers = ['Nama Sekolah', 'SPPG Pengirim', 'Kecamatan', 'Kelurahan', 'Alamat', 'Jumlah Siswa', 'Latitude', 'Longitude'];
  const ws = wb.addWorksheet('Sekolah');
  ws.columns = headers.map((h, i) => ({ header: h, key: `c${i}`, width: 22 }));
  styleHeaders(ws, headers.length);
  autoFit(ws, headers);

  const examples = [
    ['SDN Antapani 1', 'SPPG Antapani', 'Antapani', 'Antapani Kidul', 'Jl. Purwakarta No.10', 320, -6.9245, 107.6548],
    ['SMPN 14 Bandung', 'SPPG Antapani', 'Antapani', 'Antapani Tengah', 'Jl. Terusan Jakarta No.75', 560, -6.9201, 107.6580],
  ];
  examples.forEach(ex => ws.addRow(ex));
  styleExampleRows(ws, 2, 3, headers.length);
}

function buildPasarSheet(wb) {
  const headers = ['Nama Pasar', 'Kelurahan', 'Alamat', 'Latitude', 'Longitude'];
  const ws = wb.addWorksheet('Pasar');
  ws.columns = headers.map((h, i) => ({ header: h, key: `c${i}`, width: 22 }));
  styleHeaders(ws, headers.length);
  autoFit(ws, headers);

  const examples = [
    ['Pasar Kosambi', 'Kebon Jeruk', 'Jl. A. Yani No.1', -6.9140, 107.6231],
    ['Pasar Sederhana', 'Cipedes', 'Jl. Cipedes Raya No.50', -6.8893, 107.5880],
  ];
  examples.forEach(ex => ws.addRow(ex));
  styleExampleRows(ws, 2, 3, headers.length);
}

function buildBuruanSaeSheet(wb) {
  const headers = ['Nama Buruan SAE', 'Kelurahan', 'Alamat', 'Latitude', 'Longitude'];
  const ws = wb.addWorksheet('Buruan SAE');
  ws.columns = headers.map((h, i) => ({ header: h, key: `c${i}`, width: 25 }));
  styleHeaders(ws, headers.length);
  autoFit(ws, headers);

  const examples = [
    ['Buruan SAE Cicaheum', 'Cicaheum', 'Jl. Cicaheum No.12', -6.8981, 107.6739],
    ['Buruan SAE Margahayu', 'Margahayu Selatan', 'Jl. Margahayu Raya No.3', -6.9512, 107.5984],
  ];
  examples.forEach(ex => ws.addRow(ex));
  styleExampleRows(ws, 2, 3, headers.length);
}

function buildKoperasiSheet(wb) {
  // Koperasi is not yet supported — sheet is included with a visible warning
  const ws = wb.addWorksheet('Koperasi');
  ws.columns = [{ header: '⚠ Keterangan', key: 'ket', width: 80 }];
  styleHeaders(ws, 1);

  const warnRow = ws.addRow([
    'Sheet Koperasi BELUM DIDUKUNG oleh pipeline import. ' +
    'Data pada sheet ini akan diabaikan dan dicatat sebagai peringatan di import_logs. ' +
    'Fitur ini direncanakan pada Milestone 3.',
  ]);
  warnRow.getCell(1).fill   = WARN_FILL;
  warnRow.getCell(1).font   = WARN_FONT;
  warnRow.getCell(1).border = THIN_BORDER;
  warnRow.getCell(1).alignment = { wrapText: true, vertical: 'middle' };
  warnRow.height = 48;
}

// ── Main export function ─────────────────────────────────────────────────────

/**
 * Generate a styled import template .xlsx buffer.
 * @returns {Promise<Buffer>}
 */
async function generateTemplate() {
  const wb = new ExcelJS.Workbook();
  wb.creator  = 'MBG Bandung Dashboard';
  wb.created  = new Date();
  wb.modified = new Date();

  buildMetadataSheet(wb);
  buildSPPGSheet(wb);
  buildSekolahSheet(wb);
  buildPasarSheet(wb);
  buildBuruanSaeSheet(wb);
  buildKoperasiSheet(wb);

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

module.exports = { generateTemplate, TEMPLATE_VERSION };
