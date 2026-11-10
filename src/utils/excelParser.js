// Parser berkas Excel di sisi frontend untuk alur impor data massal V3
// Membaca buffer file menggunakan ExcelJS, mengekstrak sel ter-merge, memetakan header kolom, dan menghitung total siswa

import ExcelJS from 'exceljs';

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

function getSheetRows(ws, withMerges = false) {
  if (!ws || ws.rowCount < 2) return [];

  const headers = [];
  const headerRow = ws.getRow(1);
  headerRow.eachCell({ includeEmpty: true }, (cell, colNumber) => {
    const val = extractCellValue(cell.value);
    if (val !== null && val !== undefined && String(val).trim() !== '') {
      headers[colNumber] = String(val).trim();
    }
  });

  const rows = [];
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    let hasValue = false;
    const rowObj = {};

    for (let c = 1; c <= ws.columnCount; c++) {
      const header = headers[c];
      if (!header) continue;

      const cell = row.getCell(c);
      let val = extractCellValue(cell.value);

      if (withMerges && (val === null || val === undefined || val === '') && cell.isMerged && cell.master) {
        val = extractCellValue(cell.master.value);
      }

      if (val !== null && val !== undefined && val !== '') {
        hasValue = true;
      }
      rowObj[header] = val;
    }

    if (hasValue) {
      rows.push(rowObj);
    }
  }

  return rows;
}

// Membaca versi template dari sheet Metadata
function readMetadata(workbook) {
  const ws = workbook.getWorksheet(SHEET_NAMES.metadata);
  if (!ws) return { version: null };

  const meta = {};
  for (let r = 1; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    const k = extractCellValue(row.getCell(1).value);
    const v = extractCellValue(row.getCell(2).value);
    if (k) {
      meta[String(k).trim().toLowerCase()] = v ? String(v).trim() : '';
    }
  }
  return { version: meta['version'] || null };
}

// Membaca data sheet secara aman dan mengabaikan baris panduan / header panah (← →)
function readSheetSafe(workbook, sheetName, withMerges = false) {
  const ws = workbook.getWorksheet(sheetName);
  if (!ws) {
    console.warn(`[excelParser] Sheet "${sheetName}" tidak ditemukan di workbook.`);
    return [];
  }

  const rows = getSheetRows(ws, withMerges);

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
  'Nama Ka SPPG': 'sppg_nama_kepala',
  'Nama_KA_SPPG': 'sppg_nama_kepala',
  'Nama Kepala': 'sppg_nama_kepala',
  'Nama_Kepala': 'sppg_nama_kepala',
  'Nama Ka': 'sppg_nama_kepala',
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
  'Nama Kelompok': 'nama',
  'Nama': 'nama',
  'Alamat': 'alamat',
  'Alamat Lengkap': 'alamat',
  'Alamat_Lengkap': 'alamat',
  'Lokasi': 'alamat',
  'RW': 'rw',
  'Rw': 'rw',
  'rw': 'rw',
  'RT': 'rt',
  'Rt': 'rt',
  'rt': 'rt',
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

// Deteksi duplikasi data SPPG dan Sekolah untuk memberikan peringatan dini kepada pengguna
function detectDuplicates(distribusi) {
  const warnings = [];
  const schoolCounts = new Map();
  const schoolSppgs = new Map();
  const sppgSchools = new Map();

  distribusi.forEach((row, idx) => {
    const rawSchool = String(row.sasaran_nama || '').trim();
    const rawSppg = String(row.sppg_nama || '').trim();
    if (!rawSchool) return;

    const schKey = rawSchool.toLowerCase().replace(/[\u200b-\u200f\u2060]/g, '').trim();
    const sppgKey = rawSppg.toLowerCase().trim();

    schoolCounts.set(schKey, (schoolCounts.get(schKey) || 0) + 1);

    if (!schoolSppgs.has(schKey)) schoolSppgs.set(schKey, new Set());
    if (rawSppg) schoolSppgs.get(schKey).add(rawSppg);

    if (rawSppg) {
      if (!sppgSchools.has(sppgKey)) sppgSchools.set(sppgKey, []);
      sppgSchools.get(sppgKey).push({ idx, schKey, rawSchool });
    }
  });

  // 1. Cek sekolah yang terdaftar di lebih dari 1 SPPG berbeda (multi-SPPG / pindah dapur)
  const multiSppgSchools = [];
  for (const [schKey, sppgSet] of schoolSppgs.entries()) {
    if (sppgSet.size > 1) {
      const sample = distribusi.find(r => String(r.sasaran_nama || '').toLowerCase().replace(/[\u200b-\u200f\u2060]/g, '').trim() === schKey);
      multiSppgSchools.push({
        name: sample?.sasaran_nama || schKey,
        sppgs: Array.from(sppgSet),
      });
    }
  }

  if (multiSppgSchools.length > 0) {
    const examples = multiSppgSchools.slice(0, 3).map(s => `"${s.name}" (${s.sppgs.length} SPPG)`).join(', ');
    const moreText = multiSppgSchools.length > 3 ? ` dan ${multiSppgSchools.length - 3} sekolah lainnya` : '';
    warnings.push(
      `Perhatian: Ditemukan ${multiSppgSchools.length} sekolah terdaftar di lebih dari satu SPPG (${examples}${moreText}). Pada database, sekolah ini akan terdaftar ganda kecuali entri lama dihapus.`
    );
  }

  // 2. Cek sekolah yang terdaftar ganda di bawah SPPG yang SAMA
  let internalDups = 0;
  for (const [, list] of sppgSchools.entries()) {
    const seen = new Set();
    for (const item of list) {
      if (seen.has(item.schKey)) {
        internalDups++;
      } else {
        seen.add(item.schKey);
      }
    }
  }

  if (internalDups > 0) {
    warnings.push(
      `Perhatian: Ditemukan ${internalDups} baris sekolah yang terdaftar berulang kali di bawah dapur SPPG yang sama.`
    );
  }

  // 3. Beri penanda visual pada baris data untuk disorot di modal preview
  distribusi.forEach(row => {
    const rawSchool = String(row.sasaran_nama || '').trim();
    if (!rawSchool) return;
    const schKey = rawSchool.toLowerCase().replace(/[\u200b-\u200f\u2060]/g, '').trim();
    const sppgSet = schoolSppgs.get(schKey);
    const totalCount = schoolCounts.get(schKey) || 0;

    if (sppgSet && sppgSet.size > 1) {
      row._is_duplicate = true;
      row._dup_type = 'multi_sppg';
      row._dup_reason = `Sekolah ini juga terdaftar di SPPG lain: ${Array.from(sppgSet).filter(s => s !== row.sppg_nama).join(', ')}`;
    } else if (totalCount > 1) {
      row._is_duplicate = true;
      row._dup_type = 'internal_dup';
      row._dup_reason = `Sekolah ini terdaftar lebih dari 1 kali di SPPG ini.`;
    }
  });

  return warnings;
}

// Fungsi utama parsing berkas Excel yang diunggah pengguna di frontend
export async function parseExcelFile(file) {
  const warnings = [];

  const arrayBuffer = await readFileAsArrayBuffer(file);

  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(arrayBuffer);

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

  // Normalisasi alamat Buruan SAE jika ada kolom terpisah RW / RT di Excel
  buruanSae = buruanSae.map(row => {
    let alamat = row.alamat ? String(row.alamat).trim() : '';
    const rw = row.rw !== undefined && row.rw !== null && String(row.rw).trim() !== '' ? String(row.rw).trim() : '';
    const rt = row.rt !== undefined && row.rt !== null && String(row.rt).trim() !== '' ? String(row.rt).trim() : '';
    if (rw && !alamat.toLowerCase().includes('rw')) {
      alamat = alamat ? `${alamat} RW ${rw}` : `RW ${rw}`;
    }
    if (rt && !alamat.toLowerCase().includes('rt')) {
      alamat = alamat ? `${alamat} RT ${rt}` : `RT ${rt}`;
    }
    return {
      ...row,
      alamat: alamat || null,
    };
  });

  pasar = mapKeys(pasar, SIMPLE_MAP);
  koperasi = mapKeys(koperasi, SIMPLE_MAP);

  // Deteksi duplikasi data dan tambahkan peringatan ke daftar warnings
  const duplicateWarnings = detectDuplicates(distribusi);
  warnings.push(...duplicateWarnings);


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

export { getSheetRows, readMetadata, readSheetSafe };
