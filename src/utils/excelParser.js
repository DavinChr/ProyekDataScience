// Parser berkas Excel di sisi frontend untuk alur impor data massal V3
// Membaca buffer file menggunakan SheetJS (xlsx), mengekstrak sel ter-merge, memetakan header kolom, dan menghitung total siswa

import * as XLSX from 'xlsx';

const SHEET_NAMES = {
  distribusi: 'Distribusi',
  buruanSae: 'Buruan_Sae',
  pasar: 'Pasar',
  koperasi: 'Koperasi',
  metadata: 'Metadata',
};

// Membaca file masukan menjadi ArrayBuffer secara asinkron
function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => resolve(e.target.result);
    reader.onerror = (e) => reject(new Error('Gagal membaca file: ' + e.target.error));
    reader.readAsArrayBuffer(file);
  });
}

// Membangun peta indeks koordinat sel turunan yang merujuk ke sel master kiri-atas
function buildMergeLookup(ws) {
  const lookup = new Map();
  const merges = ws['!merges'] || [];

  for (const merge of merges) {
    const { s, e } = merge;
    for (let r = s.r; r <= e.r; r++) {
      for (let c = s.c; c <= e.c; c++) {
        if (r === s.r && c === s.c) continue;
        lookup.set(`${r},${c}`, { r: s.r, c: s.c });
      }
    }
  }
  return lookup;
}

// Mengambil nilai sel dengan fallback ke sel master jika sel berada dalam rentang merged cells
function resolveCellValue(ws, rowIdx, colIdx, mergeLookup, defVal = null) {
  let targetR = rowIdx;
  let targetC = colIdx;

  const master = mergeLookup.get(`${rowIdx},${colIdx}`);
  if (master) {
    targetR = master.r;
    targetC = master.c;
  }

  const cellAddr = XLSX.utils.encode_cell({ r: targetR, c: targetC });
  const cell = ws[cellAddr];
  if (!cell) return defVal;

  return cell.v !== undefined ? cell.v : defVal;
}

// Mengonversi worksheet ke array objek dengan propagasi nilai sel gabungan ke seluruh baris turunannya
function sheetToJsonWithMerges(ws) {
  if (!ws || !ws['!ref']) return [];

  const range = XLSX.utils.decode_range(ws['!ref']);
  const mergeLookup = buildMergeLookup(ws);
  const headers = [];
  const rows = [];

  for (let c = range.s.c; c <= range.e.c; c++) {
    const val = resolveCellValue(ws, range.s.r, c, mergeLookup, '');
    headers.push(val !== null && val !== '' ? String(val).trim() : `_col${c}`);
  }

  for (let r = range.s.r + 1; r <= range.e.r; r++) {
    const obj = {};
    let hasValue = false;

    for (let c = range.s.c; c <= range.e.c; c++) {
      const header = headers[c - range.s.c];
      const val = resolveCellValue(ws, r, c, mergeLookup, null);
      obj[header] = val;
      if (val !== null && val !== '') hasValue = true;
    }

    if (hasValue) rows.push(obj);
  }

  return rows;
}

// Mengonversi worksheet ke array objek standar tanpa resolusi merged cell
function sheetToJsonSimple(ws) {
  if (!ws || !ws['!ref']) return [];
  return XLSX.utils.sheet_to_json(ws, { defval: null, raw: true });
}

// Membaca versi template dari sheet Metadata
function readMetadata(workbook) {
  const ws = workbook.Sheets[SHEET_NAMES.metadata];
  if (!ws) return { version: null };

  const rows = sheetToJsonSimple(ws);
  const meta = {};
  for (const row of rows) {
    const vals = Object.values(row);
    const key = String(vals[0] || '').trim().toLowerCase();
    const value = String(vals[1] || '').trim();
    if (key) meta[key] = value;
  }
  return { version: meta['version'] || null };
}

// Membaca data sheet secara aman dan mengabaikan baris panduan / header panah (← →)
function readSheetSafe(workbook, sheetName, withMerges = false) {
  const ws = workbook.Sheets[sheetName];
  if (!ws) {
    console.warn(`[excelParser] Sheet "${sheetName}" tidak ditemukan di workbook.`);
    return [];
  }

  const rows = withMerges ? sheetToJsonWithMerges(ws) : sheetToJsonSimple(ws);

  return rows.filter(row => {
    for (const key in row) {
      if (typeof row[key] === 'string' && (row[key].includes('←') || row[key].includes('→'))) {
        return false;
      }
    }
    const hasRealValue = Object.keys(row).some(k => k.toLowerCase() !== 'no' && row[k] !== null && row[k] !== '');
    return hasRealValue;
  });
}

// ── Kamus Padanan Kolom Header Excel ke Field Database ────────────────────────
const DISTRIBUSI_MAP = {
  'Nama SPPG': 'sppg_nama',
  'Nama Yayasan': 'sppg_nama_yayasan',
  'Alamat_SPPG': 'sppg_alamat',
  'Lat_SPPG': 'sppg_latitude',
  'Latitude_SPPG': 'sppg_latitude',
  'Lattitude_SPPG': 'sppg_latitude',
  'Long_SPPG': 'sppg_longitude',
  'Longitude_SPPG': 'sppg_longitude',
  'Email_KA_SPPG': 'sppg_email_kepala',
  'No_HP_KA_SPPG': 'sppg_nohp_kepala',
  'Kecamatan_SPPG': 'sppg_kecamatan',
  'Kelurahan_SPPG': 'sppg_kelurahan',
  'Nama_Sekolah': 'sasaran_nama',
  'Alamat_Sekolah': 'sasaran_alamat',
  'Lat_Sekolah': 'sasaran_latitude',
  'Latitude_Sekolah': 'sasaran_latitude',
  'Lattitude_Sekolah': 'sasaran_latitude',
  'Long_Sekolah': 'sasaran_longitude',
  'Longitude_Sekolah': 'sasaran_longitude',
  'Kecamatan_Sekolah': 'sasaran_kecamatan',
  'Kelurahan_Sekolah': 'sasaran_kelurahan',
  'Jumlah_Siswa': 'sasaran_jumlah_porsi',
  'Total_Siswa': 'sppg_total_siswa',
  'Tanggal Pemberian': 'sasaran_tanggal_pemberian',
  'Status_Aktif': 'sasaran_isactive',
};

const BURUAN_MAP = {
  'Nama_Kelompok': 'nama',
  'Alamat': 'alamat',
  'Kelurahan': 'kelurahan',
  'Kecamatan': 'kecamatan',
  'Latitude': 'latitude',
  'Lattitude': 'latitude',
  'Lat': 'latitude',
  'Longitude': 'longitude',
  'Long': 'longitude',
  'Lng': 'longitude',
  'Jenis': 'jenis',
  'Komoditi': 'komoditi',
  'Komoditas': 'komoditi',
  'Total_yang_dihasilkan': 'total',
  'Total': 'total',
};

const SIMPLE_MAP = {
  'Nama': 'nama',
  'Alamat': 'alamat',
  'Kecamatan': 'kecamatan',
  'Kelurahan': 'kelurahan',
  'Latitude': 'latitude',
  'Lattitude': 'latitude',
  'Lat': 'latitude',
  'Longitude': 'longitude',
  'Long': 'longitude',
  'Lng': 'longitude',
};

function cleanCoordValue(val, isLat = true) {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') {
    if (isNaN(val)) return null;
    if (isLat && Math.abs(val) > 90) {
      const s = String(val);
      if (s.startsWith('-6') || s.startsWith('-7')) {
        const f = parseFloat(s.slice(0, 2) + '.' + s.slice(2));
        if (!isNaN(f) && f >= -90 && f <= 90) return f;
      }
    } else if (!isLat && Math.abs(val) > 180) {
      const s = String(val);
      if (s.startsWith('107') || s.startsWith('106') || s.startsWith('108')) {
        const f = parseFloat(s.slice(0, 3) + '.' + s.slice(3));
        if (!isNaN(f) && f >= -180 && f <= 180) return f;
      }
    }
    return val;
  }
  const clean = String(val).trim().replace(',', '.');
  let n = parseFloat(clean);
  if (isNaN(n)) return null;
  if (isLat && Math.abs(n) > 90) {
    const raw = clean.replace(/[^0-9-]/g, '');
    if (raw.startsWith('-6') || raw.startsWith('-7')) {
      const f = parseFloat(raw.slice(0, 2) + '.' + raw.slice(2));
      if (!isNaN(f) && f >= -90 && f <= 90) n = f;
    }
  } else if (!isLat && Math.abs(n) > 180) {
    const raw = clean.replace(/[^0-9]/g, '');
    if (raw.startsWith('107') || raw.startsWith('106') || raw.startsWith('108')) {
      const f = parseFloat(raw.slice(0, 3) + '.' + raw.slice(3));
      if (!isNaN(f) && f >= -180 && f <= 180) n = f;
    }
  }
  return isNaN(n) ? null : n;
}

function mapKeys(rows, mapDef) {
  const coordFieldsLat = new Set(['latitude', 'sppg_latitude', 'sasaran_latitude']);
  const coordFieldsLng = new Set(['longitude', 'sppg_longitude', 'sasaran_longitude']);

  return rows.map(row => {
    const newRow = {};
    for (const key in row) {
      const targetKey = mapDef[key] || key;
      let val = row[key];
      if (coordFieldsLat.has(targetKey)) {
        val = cleanCoordValue(val, true);
      } else if (coordFieldsLng.has(targetKey)) {
        val = cleanCoordValue(val, false);
      }
      newRow[targetKey] = val;
    }
    return newRow;
  });
}

// Fungsi utama parsing berkas Excel yang diunggah pengguna di frontend
export async function parseExcelFile(file) {
  const warnings = [];

  const arrayBuffer = await readFileAsArrayBuffer(file);

  const workbook = XLSX.read(arrayBuffer, {
    type: 'array',
    cellDates: true,
    raw: true,
    sheetStubs: false,
  });

  const { version: templateVersion } = readMetadata(workbook);

  if (templateVersion && templateVersion !== '3.0') {
    warnings.push(
      `Template versi "${templateVersion}" terdeteksi. Sistem ini menggunakan format v3.0. ` +
      `Gunakan file hasil "Export XLSX" sebagai acuan template untuk hasil terbaik.`
    );
  }

  let distribusi = readSheetSafe(workbook, SHEET_NAMES.distribusi, true);
  let buruanSae = readSheetSafe(workbook, SHEET_NAMES.buruanSae, true);
  let pasar = readSheetSafe(workbook, SHEET_NAMES.pasar, false);
  let koperasi = readSheetSafe(workbook, SHEET_NAMES.koperasi, false);

  distribusi = mapKeys(distribusi, DISTRIBUSI_MAP);
  buruanSae = mapKeys(buruanSae, BURUAN_MAP);
  pasar = mapKeys(pasar, SIMPLE_MAP);
  koperasi = mapKeys(koperasi, SIMPLE_MAP);

  // Hitung akumulasi Total_Siswa per unit SPPG
  const sppgTotalMap = {};
  distribusi.forEach(row => {
    const sppgName = String(row.sppg_nama || '').trim();
    if (!sppgName) return;
    if (!sppgTotalMap[sppgName]) sppgTotalMap[sppgName] = 0;
    const porsi = parseFloat(row.sasaran_jumlah_porsi) || 0;
    sppgTotalMap[sppgName] += porsi;
  });

  distribusi = distribusi.map(row => {
    const sppgName = String(row.sppg_nama || '').trim();
    return {
      ...row,
      sppg_total_siswa: sppgTotalMap[sppgName] || 0
    };
  });

  if (distribusi.length === 0) warnings.push('Sheet "Distribusi" kosong atau tidak ditemukan.');
  if (buruanSae.length === 0) warnings.push('Sheet "Buruan_Sae" kosong atau tidak ditemukan.');
  if (pasar.length === 0) warnings.push('Sheet "Pasar" kosong atau tidak ditemukan.');
  if (koperasi.length === 0) warnings.push('Sheet "Koperasi" kosong atau tidak ditemukan.');

  return {
    filename: file.name,
    templateVersion,
    distribusi,
    buruanSae,
    pasar,
    koperasi,
    warnings,
  };
}

export { buildMergeLookup, resolveCellValue, sheetToJsonWithMerges, sheetToJsonSimple };
