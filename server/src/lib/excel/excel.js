/**
 * excelExporter.js — Professional XLSX Export Engine (ExcelJS)
 * ─────────────────────────────────────────────────────────────────────────────
 * Generates fully styled .xlsx workbook with:
 *   • Sheet 1: SPPG — All SPPG data with kecamatan, kelurahan, coordinates
 *   • Sheet 2: Sekolah — All sasaran data with SPPG assignments
 *   • Sheet 3: Relasi Distribusi — Full relational join with distance
 *
 * Design Tokens:
 *   • Header: Bold, Font 11, Fill #1E3A8A, Font Color #FFFFFF, Row Height 26
 *   • Data: Font 10, Text Wrap, Right-align numbers, Left-align text
 *   • Column Width: auto-fit based on max string length + 3 chars padding
 *   • Grid Lines: showGridLines = true
 *   • Summary Row: Double-underline, Bold, Sums
 * ─────────────────────────────────────────────────────────────────────────────
 */

const ExcelJS = require('exceljs');
const XLSX = require('xlsx');

// ── Wrapper functions for reading Excel (import) ────────────────────────────
function readExcelBuffer(buffer) {
  return XLSX.read(buffer, { type: 'buffer' });
}

function sheetToJson(ws, defval = null) {
  return XLSX.utils.sheet_to_json(ws, { defval });
}

// ── Haversine distance (km) ─────────────────────────────────────────────────
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Style Constants ─────────────────────────────────────────────────────────
const HEADER_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF1E3A8A' },
};

const HEADER_FONT = {
  bold: true,
  size: 11,
  color: { argb: 'FFFFFFFF' },
  name: 'Calibri',
};

const DATA_FONT = {
  size: 10,
  name: 'Calibri',
};

const SUMMARY_FONT = {
  bold: true,
  size: 10,
  name: 'Calibri',
  underline: 'double',
};

const HEADER_BORDER = {
  top:    { style: 'thin', color: { argb: 'FF1E3A8A' } },
  bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } },
  left:   { style: 'thin', color: { argb: 'FFD1D5DB' } },
  right:  { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

const DATA_BORDER = {
  top:    { style: 'thin', color: { argb: 'FFE5E7EB' } },
  bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
  left:   { style: 'thin', color: { argb: 'FFE5E7EB' } },
  right:  { style: 'thin', color: { argb: 'FFE5E7EB' } },
};

const SUMMARY_BORDER = {
  top:    { style: 'double', color: { argb: 'FF1E3A8A' } },
  bottom: { style: 'double', color: { argb: 'FF1E3A8A' } },
  left:   { style: 'thin', color: { argb: 'FFD1D5DB' } },
  right:  { style: 'thin', color: { argb: 'FFD1D5DB' } },
};

const SUMMARY_FILL = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFEEF2FF' },
};

// ── Column type-based alignment ─────────────────────────────────────────────
function getAlignment(type) {
  switch (type) {
    case 'number':  return { horizontal: 'right', vertical: 'middle', wrapText: true };
    case 'id':      return { horizontal: 'center', vertical: 'middle', wrapText: true };
    case 'date':    return { horizontal: 'center', vertical: 'middle', wrapText: true };
    default:        return { horizontal: 'left', vertical: 'middle', wrapText: true };
  }
}

// ── Auto-fit column widths ──────────────────────────────────────────────────
function autoFitColumns(ws, columns) {
  columns.forEach((col, idx) => {
    const colNum = idx + 1;
    let maxLen = col.header.length;

    ws.eachRow({ includeEmpty: false }, (row) => {
      const cell = row.getCell(colNum);
      const val = cell.value != null ? String(cell.value) : '';
      if (val.length > maxLen) maxLen = val.length;
    });

    ws.getColumn(colNum).width = maxLen + 3; // safety padding
  });
}

// ── Apply styling to a worksheet ────────────────────────────────────────────
function styleSheet(ws, columns) {
  // Force grid lines
  ws.views = [{ showGridLines: true }];

  // Header row styling
  const headerRow = ws.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = HEADER_FONT;
    cell.fill = HEADER_FILL;
    cell.border = HEADER_BORDER;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });

  // Data rows styling
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    row.eachCell({ includeEmpty: true }, (cell, colNum) => {
      const colDef = columns[colNum - 1];
      cell.font = DATA_FONT;
      cell.border = DATA_BORDER;
      cell.alignment = getAlignment(colDef?.type || 'text');
    });
  }

  // Auto-fit column widths
  autoFitColumns(ws, columns);
}

// ── Add summary/total row ───────────────────────────────────────────────────
function addSummaryRow(ws, columns, label = 'TOTAL') {
  const sumRow = {};
  columns.forEach((col, idx) => {
    if (idx === 0) {
      sumRow[col.key] = label;
    } else if (col.type === 'number') {
      // Calculate sum from data rows
      let total = 0;
      for (let r = 2; r <= ws.rowCount; r++) {
        const val = ws.getRow(r).getCell(idx + 1).value;
        if (typeof val === 'number') total += val;
      }
      sumRow[col.key] = total;
    } else {
      sumRow[col.key] = '';
    }
  });

  const row = ws.addRow(sumRow);
  row.eachCell({ includeEmpty: true }, (cell, colNum) => {
    cell.font = SUMMARY_FONT;
    cell.fill = SUMMARY_FILL;
    cell.border = SUMMARY_BORDER;
    const colDef = columns[colNum - 1];
    cell.alignment = getAlignment(colDef?.type || 'text');
  });
}

// ═════════════════════════════════════════════════════════════════════════════
// Main export function
// ═════════════════════════════════════════════════════════════════════════════
async function generateExcel({ sppgData, sasaranData, relationsData }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MBG Bandung Dashboard';
  wb.created = new Date();
  wb.modified = new Date();
  wb.properties.date1904 = false;

  // ── Sheet 1: SPPG ──────────────────────────────────────────────────────
  const sppgCols = [
    { header: 'No',              key: 'no',          type: 'id' },
    { header: 'Nama SPPG',      key: 'nama',        type: 'text' },
    { header: 'Nama Kepala',    key: 'nama_kepala', type: 'text' },
    { header: 'Kecamatan',      key: 'kecamatan',   type: 'text' },
    { header: 'Kelurahan',      key: 'kelurahan',   type: 'text' },
    { header: 'Alamat',         key: 'alamat',      type: 'text' },
    { header: 'Latitude',       key: 'latitude',    type: 'number' },
    { header: 'Longitude',      key: 'longitude',   type: 'number' },
    { header: 'Status',         key: 'status',      type: 'text' },
    { header: 'Tanggal Dibuat', key: 'datecreated', type: 'date' },
  ];

  const wsSppg = wb.addWorksheet('SPPG', { views: [{ showGridLines: true }] });
  wsSppg.columns = sppgCols.map(c => ({ header: c.header, key: c.key, width: 15 }));

  sppgData.forEach((s, i) => {
    wsSppg.addRow({
      no: i + 1,
      nama: s.nama || '',
      nama_kepala: s.nama_kepala || '',
      kecamatan: s.kecamatan_nama || '',
      kelurahan: s.kelurahan_nama || '',
      alamat: s.alamat || '',
      latitude: s.latitude ? parseFloat(s.latitude) : null,
      longitude: s.longitude ? parseFloat(s.longitude) : null,
      status: s.isactive ? 'Aktif' : 'Tidak Aktif',
      datecreated: s.datecreated ? new Date(s.datecreated).toISOString().slice(0, 10) : '',
    });
  });

  styleSheet(wsSppg, sppgCols);

  // ── Sheet 2: Sekolah ───────────────────────────────────────────────────
  const sekCols = [
    { header: 'No',              key: 'no',           type: 'id' },
    { header: 'Nama Sekolah',   key: 'nama',         type: 'text' },
    { header: 'SPPG Pengirim',  key: 'sppg_nama',    type: 'text' },
    { header: 'Kecamatan',      key: 'kecamatan',    type: 'text' },
    { header: 'Kelurahan',      key: 'kelurahan',    type: 'text' },
    { header: 'Alamat',         key: 'alamat',       type: 'text' },
    { header: 'Jumlah Porsi',   key: 'jumlahporsi',  type: 'number' },
    { header: 'Latitude',       key: 'latitude',     type: 'number' },
    { header: 'Longitude',      key: 'longitude',    type: 'number' },
    { header: 'Status',         key: 'status',       type: 'text' },
  ];

  const wsSek = wb.addWorksheet('Sekolah', { views: [{ showGridLines: true }] });
  wsSek.columns = sekCols.map(c => ({ header: c.header, key: c.key, width: 15 }));

  sasaranData.forEach((s, i) => {
    wsSek.addRow({
      no: i + 1,
      nama: s.nama || '',
      sppg_nama: s.sppg_nama || '',
      kecamatan: s.kecamatan_nama || '',
      kelurahan: s.kelurahan_nama || '',
      alamat: s.alamat || '',
      jumlahporsi: s.jumlahporsi ? parseInt(s.jumlahporsi) : 0,
      latitude: s.latitude ? parseFloat(s.latitude) : null,
      longitude: s.longitude ? parseFloat(s.longitude) : null,
      status: s.isactive ? 'Aktif' : 'Tidak Aktif',
    });
  });

  styleSheet(wsSek, sekCols);
  addSummaryRow(wsSek, sekCols, 'TOTAL');

  // ── Sheet 3: Relasi Distribusi ─────────────────────────────────────────
  const relCols = [
    { header: 'No',                key: 'no',            type: 'id' },
    { header: 'Nama SPPG',        key: 'namaSPPG',      type: 'text' },
    { header: 'Nama Ka SPPG',     key: 'namaKaSPPG',    type: 'text' },
    { header: 'Kecamatan',        key: 'kecamatan',     type: 'text' },
    { header: 'Alamat Dapur',     key: 'alamatDapur',   type: 'text' },
    { header: 'Nama Sekolah',     key: 'namaSekolah',   type: 'text' },
    { header: 'Alamat Sekolah',   key: 'alamatSekolah', type: 'text' },
    { header: 'Jumlah Siswa',     key: 'jumlahSiswa',   type: 'number' },
    { header: 'Jarak Rute (km)',  key: 'jarakKm',       type: 'number' },
    { header: 'Status',           key: 'status',        type: 'text' },
  ];

  const wsRel = wb.addWorksheet('Relasi Distribusi', { views: [{ showGridLines: true }] });
  wsRel.columns = relCols.map(c => ({ header: c.header, key: c.key, width: 15 }));

  relationsData.forEach((r, i) => {
    const latSPPG = parseFloat(r.latSPPG);
    const lngSPPG = parseFloat(r.lngSPPG);
    const latSek  = parseFloat(r.latSek);
    const lngSek  = parseFloat(r.lngSek);
    const jarak   = (!isNaN(latSPPG) && !isNaN(lngSPPG) && !isNaN(latSek) && !isNaN(lngSek))
      ? Math.round(haversine(latSPPG, lngSPPG, latSek, lngSek) * 100) / 100
      : 0;

    wsRel.addRow({
      no: i + 1,
      namaSPPG:      r.namaSPPG || '',
      namaKaSPPG:    r.namaKaSPPG || '',
      kecamatan:     r.kecamatan || '',
      alamatDapur:   r.alamatDapur || '',
      namaSekolah:   r.namaSekolah || '',
      alamatSekolah: r.alamatSekolah || '',
      jumlahSiswa:   r.jumlahSiswa ? parseInt(r.jumlahSiswa) : 0,
      jarakKm:       jarak,
      status:        r.isActive ? 'Aktif' : 'Tidak Aktif',
    });
  });

  styleSheet(wsRel, relCols);
  addSummaryRow(wsRel, relCols, 'TOTAL');

  // ── Generate buffer ────────────────────────────────────────────────────
  const buffer = await wb.xlsx.writeBuffer();
  return buffer;
}

module.exports = { generateExcel, readExcelBuffer, sheetToJson };
