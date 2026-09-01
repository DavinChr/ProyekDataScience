// Utility pembaca berkas Excel (.xlsx) dan resolver sel gabungan (merged cells)
// Mengonversi buffer biner Excel menjadi array objek JavaScript yang siap diproses

const XLSX = require('xlsx');

// Mem-parse Buffer mentah menjadi objek workbook XLSX
function readExcelBuffer(buffer) {
  return XLSX.read(buffer, { type: 'buffer' });
}

// Mengonversi worksheet menjadi array objek baris standar (tanpa penanganan merged cell)
function sheetToJson(ws, defval = null) {
  return XLSX.utils.sheet_to_json(ws, { defval });
}

// Menghitung jumlah baris dan kolom aktif pada suatu worksheet
function getSheetDimensions(ws) {
  if (!ws || !ws['!ref']) return { rows: 0, cols: 0 };
  const range = XLSX.utils.decode_range(ws['!ref']);
  return {
    rows: range.e.r,       // Baris terakhir (0-indexed)
    cols: range.e.c + 1,   // Jumlah kolom (1-indexed)
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// RESOLVER SEL GABUNGAN (MERGED CELLS)
// ─────────────────────────────────────────────────────────────────────────────

// Membangun peta koordinat yang memetakan seluruh sel turunan (slave) ke sel master kiri-atas
function buildMergeLookup(ws) {
  const lookup = new Map();
  const merges = ws['!merges'] || [];

  for (const merge of merges) {
    const masterR = merge.s.r;
    const masterC = merge.s.c;
    for (let r = merge.s.r; r <= merge.e.r; r++) {
      for (let c = merge.s.c; c <= merge.e.c; c++) {
        if (r === masterR && c === masterC) continue;
        lookup.set(`${r},${c}`, { r: masterR, c: masterC });
      }
    }
  }
  return lookup;
}

// Mengambil nilai sel, otomatis merujuk ke sel master jika sel berada di dalam rentang merge
function resolveMergedCellValue(ws, r, c, mergeLookup, defval = null) {
  const addr = XLSX.utils.encode_cell({ r, c });
  const cell = ws[addr];

  // Jika sel memiliki nilai sendiri, langsung kembalikan
  if (cell !== undefined && cell.v !== undefined && cell.v !== null && cell.v !== '') {
    return cell.v;
  }

  // Jika sel kosong, cek apakah sel merupakan bagian dari grup merged cell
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

// Mengonversi worksheet ke array objek dengan propagasi nilai sel gabungan ke semua baris turunannya
function sheetToJsonWithMerges(ws, defval = null, headerRow = 0) {
  if (!ws || !ws['!ref']) return [];

  const range    = XLSX.utils.decode_range(ws['!ref']);
  const lookup   = buildMergeLookup(ws);
  const minC     = range.s.c;
  const maxC     = range.e.c;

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

// Mem-parse sheet berformat relasi SPPG ke banyak Sekolah (1 SPPG membawahi banyak Sekolah)
function extractSPPGToSekolahRows(ws, columnMap = null) {
  if (!ws || !ws['!ref']) return { headerRowIndex: -1, rows: [] };

  const range = XLSX.utils.decode_range(ws['!ref']);
  const lookup = buildMergeLookup(ws);

  // 1. Cari baris header yang memuat teks "NAMA SPPG" pada 10 baris pertama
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

  // 2. Petakan nama kolom
  const headers = {};
  for (let c = range.s.c; c <= range.e.c; c++) {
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

  for (let r = headerRowIdx + 1; r <= range.e.r; r++) {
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
