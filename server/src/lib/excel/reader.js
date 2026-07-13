// lib/excel/reader.js — Excel workbook reading utilities
// ─────────────────────────────────────────────────────────────────────────────
// Single-responsibility: reads raw .xlsx buffers into workbook/row objects.
// Import pipeline uses this; the export pipeline uses writer.js.
// ─────────────────────────────────────────────────────────────────────────────
const XLSX = require('xlsx');

/**
 * Parse a Buffer into an XLSX workbook object.
 * @param {Buffer} buffer  req.file.buffer
 * @returns {object}  XLSX.WorkBook
 */
function readExcelBuffer(buffer) {
  return XLSX.read(buffer, { type: 'buffer' });
}

/**
 * Convert a worksheet to an array of plain objects.
 * @param {object} ws       XLSX.WorkSheet
 * @param {*}      defval   Default value for empty cells (null by default)
 * @returns {object[]}
 */
function sheetToJson(ws, defval = null) {
  return XLSX.utils.sheet_to_json(ws, { defval });
}

/**
 * Decode the !ref range of a worksheet into a { rows, cols } count.
 * @param {object} ws
 * @returns {{ rows: number, cols: number }}
 */
function getSheetDimensions(ws) {
  if (!ws || !ws['!ref']) return { rows: 0, cols: 0 };
  const range = XLSX.utils.decode_range(ws['!ref']);
  return {
    rows: range.e.r,       // 0-indexed last row (excludes header)
    cols: range.e.c + 1,   // 1-indexed column count
  };
}

// ── Merged-Cell Resolver ─────────────────────────────────────────────────────

/**
 * Build a Map<"R,C" → {r, c}> that maps every non-top-left cell in a merged
 * range to the address of the top-left (master) cell.
 *
 * SheetJS stores values ONLY in the top-left cell of a merged range.
 * All other cells in the range are absent from the worksheet object.
 * This map lets us resolve them at read time.
 *
 * @param {object} ws  XLSX.WorkSheet
 * @returns {Map<string, {r: number, c: number}>}
 */
function buildMergeLookup(ws) {
  const lookup = new Map();
  const merges = ws['!merges'] || [];

  for (const merge of merges) {
    const masterR = merge.s.r;
    const masterC = merge.s.c;
    // Walk every cell in the merge range (skip top-left itself)
    for (let r = merge.s.r; r <= merge.e.r; r++) {
      for (let c = merge.s.c; c <= merge.e.c; c++) {
        if (r === masterR && c === masterC) continue; // master cell has its own value
        lookup.set(`${r},${c}`, { r: masterR, c: masterC });
      }
    }
  }
  return lookup;
}

/**
 * Resolve the value of a worksheet cell, falling back to the merge-parent
 * cell if the current cell is inside a merged range.
 *
 * @param {object}  ws          XLSX.WorkSheet
 * @param {number}  r           Row index (0-based)
 * @param {number}  c           Column index (0-based)
 * @param {Map}     mergeLookup Output of buildMergeLookup()
 * @param {*}       defval      Value to return when both cell and parent are empty
 * @returns {*}
 */
function resolveMergedCellValue(ws, r, c, mergeLookup, defval = null) {
  const addr = XLSX.utils.encode_cell({ r, c });
  const cell = ws[addr];

  // Cell has its own value — return it directly
  if (cell !== undefined && cell.v !== undefined && cell.v !== null && cell.v !== '') {
    return cell.v;
  }

  // Cell is absent/empty — check if it's a non-master cell in a merged range
  const masterCoord = mergeLookup.get(`${r},${c}`);
  if (masterCoord) {
    const masterAddr = XLSX.utils.encode_cell(masterCoord);
    const masterCell = ws[masterAddr];
    if (masterCell !== undefined && masterCell.v !== undefined && masterCell.v !== null) {
      return masterCell.v;
    }
  }

  return defval;
}

/**
 * Drop-in replacement for sheetToJson() that correctly handles merged cells.
 *
 * Standard sheetToJson() uses sheet_to_json which skips absent cells, leaving
 * merged slave cells as undefined/null. This function rebuilds each row using
 * the merge-parent lookup, so every cell in a merged group gets the top-left
 * cell's value.
 *
 * @param {object}  ws          XLSX.WorkSheet
 * @param {*}       defval      Default value for truly empty cells
 * @param {number}  headerRow   0-based row index of the column header row (default: 0)
 * @returns {object[]}          Array of row objects keyed by column header
 */
function sheetToJsonWithMerges(ws, defval = null, headerRow = 0) {
  if (!ws || !ws['!ref']) return [];

  const range    = XLSX.utils.decode_range(ws['!ref']);
  const lookup   = buildMergeLookup(ws);
  const minC     = range.s.c;
  const maxC     = range.e.c;

  // ── Build header map: colIndex → header string ──────────────────────────
  const headers = {};
  for (let c = minC; c <= maxC; c++) {
    const val = resolveMergedCellValue(ws, headerRow, c, lookup, null);
    if (val !== null && val !== undefined) {
      headers[c] = String(val).trim();
    }
  }

  // ── Build data rows ──────────────────────────────────────────────────────
  const rows = [];
  for (let r = headerRow + 1; r <= range.e.r; r++) {
    const row = {};
    let hasValue = false;
    for (let c = minC; c <= maxC; c++) {
      if (!headers[c]) continue;
      const val = resolveMergedCellValue(ws, r, c, lookup, defval);
      row[headers[c]] = val;
      if (val !== null && val !== undefined && val !== '') hasValue = true;
    }
    if (hasValue) rows.push(row);
  }

  return rows;
}

/**
 * Parse a one-to-many SPPG→Sekolah sheet from the real database format.
 *
 * In this format, the SPPG columns (No, Nama SPPG, Yayasan, coords, contact,
 * alamat, Kecamatan, Kelurahan, Total Siswa, etc.) are vertically merged across
 * ALL rows belonging to that SPPG. Each data row represents one Sekolah.
 *
 * This function:
 *  1. Finds the header row (first row containing 'NAMA SPPG' or 'Nama SPPG')
 *  2. Uses sheetToJsonWithMerges() to flatten the merged values
 *  3. Skips section-header rows (e.g. "A. SPPG Beroperasional")
 *  4. Returns flat rows where every Sekolah row has its parent SPPG data filled in
 *
 * @param {object} ws  XLSX.WorkSheet from the SPPG database file
 * @param {object} [columnMap]  Optional override for column name mapping.
 *   Default extracts: namaSPPG, namaYayasan, latSPPG, lngSPPG, alamatSPPG,
 *   kecamatanSPPG, kelurahanSPPG, namaSekolah, latSekolah, lngSekolah,
 *   alamatSekolah, jumlahSiswa.
 * @returns {{ headerRowIndex: number, rows: object[] }}
 */
function extractSPPGToSekolahRows(ws, columnMap = null) {
  if (!ws || !ws['!ref']) return { headerRowIndex: -1, rows: [] };

  const range = XLSX.utils.decode_range(ws['!ref']);
  const lookup = buildMergeLookup(ws);

  // ── Step 1: Locate header row ────────────────────────────────────────────
  // Scan first 10 rows for a row containing 'NAMA SPPG' (case-insensitive)
  let headerRowIdx = -1;
  for (let r = range.s.r; r <= Math.min(range.s.r + 10, range.e.r); r++) {
    for (let c = range.s.c; c <= range.e.c; c++) {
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

  // ── Step 2: Build header map ─────────────────────────────────────────────
  const headers = {};
  for (let c = range.s.c; c <= range.e.c; c++) {
    const val = resolveMergedCellValue(ws, headerRowIdx, c, lookup, null);
    if (val !== null && val !== undefined) {
      headers[c] = String(val).trim();
    }
  }

  // ── Step 3: Default column mapping (from real file column names) ─────────
  const DEFAULT_COL_MAP = {
    // SPPG columns (vertically merged)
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
    // Sekolah columns (per-row)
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

  // Pre-compute: for each mapped field, which column index does it correspond to?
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

  // ── Step 4: Extract data rows ─────────────────────────────────────────────
  const rows = [];
  const SECTION_PATTERN = /^[A-Z]+\./; // matches "A.", "B.", "C.", etc. (section headers)

  for (let r = headerRowIdx + 1; r <= range.e.r; r++) {
    const row = {};
    let hasValue = false;

    for (const [field, colIdx] of Object.entries(fieldToColIdx)) {
      const val = resolveMergedCellValue(ws, r, colIdx, lookup, null);
      row[field] = val;
      if (val !== null && val !== undefined && String(val).trim() !== '') hasValue = true;
    }

    if (!hasValue) continue; // skip blank rows

    // Skip section header rows like "A. SPPG Beroperasional" or "B. SPPG ..."
    // These have a non-null SPPG name but no sekolah name
    const sppgVal = String(row.namaSPPG || '').trim();
    const sekVal  = String(row.namaSekolah || '').trim();
    if (SECTION_PATTERN.test(sppgVal) && !sekVal) continue;
    if (!sekVal) continue; // must have a sekolah to be a valid data row

    rows.push(row);
  }

  return { headerRowIndex: headerRowIdx, rows };
}

module.exports = {
  readExcelBuffer,
  sheetToJson,
  getSheetDimensions,
  // Merged-cell extensions
  buildMergeLookup,
  resolveMergedCellValue,
  sheetToJsonWithMerges,
  extractSPPGToSekolahRows,
};
