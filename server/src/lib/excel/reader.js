// Utility pembaca berkas Excel (.xlsx) dan resolver sel gabungan (merged cells) menggunakan ExcelJS
// Mengonversi buffer biner Excel menjadi array objek JavaScript yang aman dari CVE SheetJS

const ExcelJS = require('exceljs');

// Helper: konversi huruf kolom Excel (misal "A", "H", "AA") menjadi integer 1-indexed
function colLetterToNumber(letters) {
  let col = 0;
  for (let i = 0; i < letters.length; i++) {
    col = col * 26 + (letters.charCodeAt(i) - 64);
  }
  return col;
}

// Helper: parse string range seperti "H21:H24" menjadi rentang koordinat 0-indexed
function parseRange(rangeStr) {
  const [start, end] = rangeStr.split(':');
  if (!start || !end) return null;
  const mStart = start.match(/^([A-Z]+)([0-9]+)$/);
  const mEnd = end.match(/^([A-Z]+)([0-9]+)$/);
  if (!mStart || !mEnd) return null;
  return {
    startCol: colLetterToNumber(mStart[1]) - 1,
    startRow: parseInt(mStart[2], 10) - 1,
    endCol: colLetterToNumber(mEnd[1]) - 1,
    endRow: parseInt(mEnd[2], 10) - 1,
  };
}

// Helper: ekstrak nilai skalar dari berbagai jenis tipe sel ExcelJS
function extractCellValue(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'object') {
    if (val instanceof Date) return val;
    if (val.result !== undefined) return val.result;
    if (val.richText && Array.isArray(val.richText)) {
      return val.richText.map(t => t.text).join('');
    }
    if (val.text !== undefined) return val.text;
  }
  return val;
}

// Mem-parse Buffer mentah menjadi objek workbook kompatibel menggunakan ExcelJS
async function readExcelBuffer(buffer) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buffer);
  const sheetNames = wb.worksheets.map(w => w.name);
  const sheets = {};
  wb.worksheets.forEach(w => {
    sheets[w.name] = w;
  });

  return {
    SheetNames: sheetNames,
    Sheets: sheets,
    _workbook: wb,
  };
}

// Mengonversi worksheet menjadi array objek baris standar (tanpa penanganan merged cell)
function sheetToJson(ws, defval = null) {
  if (!ws || typeof ws.getRow !== 'function') return [];
  const rows = [];
  const headerRow = ws.getRow(1);
  const headers = [];

  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    const val = extractCellValue(cell.value);
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      headers[colNumber] = String(val).trim();
    }
  });

  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    let hasValue = false;
    const rowData = {};
    for (let c = 1; c <= ws.columnCount; c++) {
      const header = headers[c];
      if (!header) continue;
      const cell = row.getCell(c);
      let val = extractCellValue(cell.value);
      if (val === null || val === undefined) {
        val = defval;
      } else {
        hasValue = true;
      }
      rowData[header] = val;
    }
    if (hasValue) {
      rows.push(rowData);
    }
  }
  return rows;
}

// Menghitung jumlah baris dan kolom aktif pada suatu worksheet
function getSheetDimensions(ws) {
  if (!ws) return { rows: 0, cols: 0 };
  return {
    rows: ws.rowCount || 0,
    cols: ws.columnCount || 0,
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// RESOLVER SEL GABUNGAN (MERGED CELLS)
// ─────────────────────────────────────────────────────────────────────────────

// Membangun peta koordinat yang memetakan seluruh sel turunan (slave) ke sel master kiri-atas
function buildMergeLookup(ws) {
  const lookup = new Map();
  const merges = ws?.model?.merges || [];

  for (const merge of merges) {
    const range = typeof merge === 'string' ? parseRange(merge) : null;
    if (!range) continue;
    const masterR = range.startRow;
    const masterC = range.startCol;
    for (let r = range.startRow; r <= range.endRow; r++) {
      for (let c = range.startCol; c <= range.endCol; c++) {
        if (r === masterR && c === masterC) continue;
        lookup.set(`${r},${c}`, { r: masterR, c: masterC });
      }
    }
  }
  return lookup;
}

// Mengambil nilai efektif dari suatu sel (0-indexed koordinat r, c)
function resolveMergedCellValue(ws, r, c, mergeLookup, defval = null) {
  if (!ws || typeof ws.getCell !== 'function') return defval;

  const cell = ws.getCell(r + 1, c + 1);
  const cellVal = extractCellValue(cell?.value);
  if (cellVal !== null && cellVal !== undefined && cellVal !== '') {
    return cellVal;
  }

  if (cell?.isMerged && cell.master) {
    const masterVal = extractCellValue(cell.master.value);
    if (masterVal !== null && masterVal !== undefined && masterVal !== '') {
      return masterVal;
    }
  }

  if (mergeLookup) {
    const masterCoord = mergeLookup.get(`${r},${c}`);
    if (masterCoord) {
      const masterCell = ws.getCell(masterCoord.r + 1, masterCoord.c + 1);
      const masterVal = extractCellValue(masterCell?.value);
      if (masterVal !== null && masterVal !== undefined && masterVal !== '') {
        return masterVal;
      }
    }
  }

  return defval;
}

// Mengonversi worksheet ke array objek dengan propagasi nilai sel gabungan ke semua baris turunannya
function sheetToJsonWithMerges(ws, defval = null, headerRow = 0) {
  if (!ws) return [];

  const lookup = buildMergeLookup(ws);
  const minC = 0;
  const maxC = (ws.columnCount || 1) - 1;
  const maxR = (ws.rowCount || 1) - 1;

  // 1. Ekstraksi nama header kolom
  const headers = {};
  for (let c = minC; c <= maxC; c++) {
    const val = resolveMergedCellValue(ws, headerRow, c, lookup, null);
    if (val !== null && val !== undefined) {
      headers[c] = String(val).trim();
    }
  }

  // 2. Ekstraksi baris data
  const rows = [];
  for (let r = headerRow + 1; r <= maxR; r++) {
    const row = {};
    let hasValue = false;
    for (let c = minC; c <= maxC; c++) {
      if (!headers[c]) continue;
      const val = resolveMergedCellValue(ws, r, c, lookup, defval);
      row[headers[c]] = val;
      if (val !== null && val !== undefined && val !== defval) hasValue = true;
    }
    if (hasValue) rows.push(row);
  }

  return rows;
}

// Mem-parse sheet berformat relasi SPPG ke banyak Sekolah (1 SPPG membawahi banyak Sekolah)
function extractSPPGToSekolahRows(ws, columnMap = null) {
  if (!ws) return { headerRowIndex: -1, rows: [] };

  const lookup = buildMergeLookup(ws);
  const maxR = (ws.rowCount || 1) - 1;
  const maxC = (ws.columnCount || 1) - 1;

  // 1. Cari baris header yang memuat teks "NAMA SPPG" pada 10 baris pertama
  let headerRowIdx = -1;
  for (let r = 0; r <= Math.min(10, maxR); r++) {
    for (let c = 0; c <= maxC; c++) {
      const val = resolveMergedCellValue(ws, r, c, lookup, null);
      if (val && String(val).toUpperCase().includes('NAMA SPPG')) {
        headerRowIdx = r;
        break;
      }
    }
    if (headerRowIdx !== -1) break;
  }

  if (headerRowIdx === -1) {
    throw new Error('Header row dengan kolom "NAMA SPPG" tidak ditemukan dalam 10 baris pertama sheet.');
  }

  // 2. Petakan nama kolom
  const headers = {};
  for (let c = 0; c <= maxC; c++) {
    const val = resolveMergedCellValue(ws, headerRowIdx, c, lookup, null);
    if (val !== null && val !== undefined) {
      headers[c] = String(val).trim();
    }
  }

  // 3. Konfigurasi padanan nama kolom bawaan format dinas
  const DEFAULT_COL_MAP = {
    namaSPPG         : ['NAMA SPPG', 'Nama SPPG'],
    namaYayasan      : ['Nama Yayasan'],
    latSPPG          : ['Lat_SPPG', 'Lat SPPG', 'Latitude_SPPG'],
    lngSPPG          : ['Long_SPPG', 'Long SPPG', 'Longitude_SPPG'],
    emailKaSPPG      : ['Email Ka SPPG'],
    noHpKaSPPG       : ['No HP Ka SPPG'],
    alamatSPPG       : ['Alamat SPPG'],
    kecamatanSPPG    : ['Kecamatan SPPG', 'kecamatan_sppg'],
    kelurahanSPPG    : ['Kelurahan SPPG', 'kelurahan_sppg'],
    totalSiswa       : ['Total Siswa'],
    namaSekolah      : ['Sekolah', 'Nama Sekolah'],
    latSekolah       : ['Lat_Sekolah', 'Lat Sekolah'],
    lngSekolah       : ['Long_Sekolah', 'Long Sekolah'],
    alamatSekolah    : ['Alamat', 'Alamat Sekolah', 'Alamat_Sekolah_'],
    kecamatanSekolah : ['kecamatan_sekolah', 'Kecamatan Sekolah'],
    kelurahanSekolah : ['kelurahan_sekolah', 'Kelurahan Sekolah'],
    jumlahSiswa      : ['Siswa', 'Jumlah Siswa'],
    guruTendik       : ['Guru + Tendik'],
    jamMakan         : ['Jam Makan'],
    tanggalMulai     : ['Tanggal Mulai P', 'Tanggal Mulai'],
  };

  const activeColMap = columnMap || DEFAULT_COL_MAP;

  const fieldToColIdx = {};
  for (const [field, candidates] of Object.entries(activeColMap)) {
    for (const [colIdx, headerName] of Object.entries(headers)) {
      const hn = headerName.toLowerCase().trim();
      for (const candidate of candidates) {
        if (hn === candidate.toLowerCase().trim()) {
          fieldToColIdx[field] = parseInt(colIdx);
          break;
        }
      }
      if (fieldToColIdx[field] !== undefined) break;
    }
  }

  // 4. Ekstraksi baris data dan lewati baris header seksi (misal "A. SPPG Beroperasional")
  const rows = [];
  const SECTION_PATTERN = /^[A-Z]+\./;

  for (let r = headerRowIdx + 1; r <= maxR; r++) {
    const row = {};
    let hasValue = false;

    for (const [field, colIdx] of Object.entries(fieldToColIdx)) {
      const val = resolveMergedCellValue(ws, r, colIdx, lookup, null);
      row[field] = val;
      if (val !== null && val !== undefined && String(val).trim() !== '') hasValue = true;
    }

    if (!hasValue) continue;

    const sppgVal = String(row.namaSPPG || '').trim();
    const sekVal  = String(row.namaSekolah || '').trim();
    if (SECTION_PATTERN.test(sppgVal) && !sekVal) continue;
    if (!sekVal) continue;

    rows.push(row);
  }

  return { headerRowIndex: headerRowIdx, rows };
}

module.exports = {
  readExcelBuffer,
  sheetToJson,
  getSheetDimensions,
  buildMergeLookup,
  resolveMergedCellValue,
  sheetToJsonWithMerges,
  extractSPPGToSekolahRows,
};
