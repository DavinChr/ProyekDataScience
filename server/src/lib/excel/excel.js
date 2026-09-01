// Generator berkas Excel (.xlsx) 3 sheet (SPPG, Sekolah, Relasi Distribusi) menggunakan ExcelJS
// Mengatur styling tabel, perataan teks/angka, pewarnaan header, garis batas, dan baris total otomatis

const ExcelJS = require('exceljs');
const XLSX = require('xlsx');

// Pembaca buffer Excel dasar
function readExcelBuffer(buffer) {
  return XLSX.read(buffer, { type: 'buffer' });
}

function sheetToJson(ws, defval = null) {
  return XLSX.utils.sheet_to_json(ws, { defval });
}

// Menghitung jarak garis lurus (haversine) dalam satuan kilometer antara dua titik koordinat
function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ─────────────────────────────────────────────────────────────────────────────
// KONFIGURASI TEMA DAN STYLING SHEET
// ─────────────────────────────────────────────────────────────────────────────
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

// Menentukan perataan teks (kiri untuk teks, kanan untuk angka, tengah untuk id/tanggal)
function getAlignment(type) {
  switch (type) {
    case 'number':  return { horizontal: 'right', vertical: 'middle', wrapText: true };
    case 'id':      return { horizontal: 'center', vertical: 'middle', wrapText: true };
    case 'date':    return { horizontal: 'center', vertical: 'middle', wrapText: true };
    default:        return { horizontal: 'left', vertical: 'middle', wrapText: true };
  }
}

// Menyesuaikan lebar kolom secara otomatis berdasarkan isi sel terpanjang
function autoFitColumns(ws, columns) {
  columns.forEach((col, idx) => {
    const colNum = idx + 1;
    let maxLen = col.header.length;

    ws.eachRow({ includeEmpty: false }, (row) => {
      const cell = row.getCell(colNum);
      const val = cell.value != null ? String(cell.value) : '';
      if (val.length > maxLen) maxLen = val.length;
    });

    ws.getColumn(colNum).width = maxLen + 3;
  });
}

// Menerapkan styling visual (font, warna header, border sel, dan perataan) ke worksheet
function styleSheet(ws, columns) {
  ws.views = [{ showGridLines: true }];

  // Styling baris header
  const headerRow = ws.getRow(1);
  headerRow.height = 26;
  headerRow.eachCell((cell) => {
    cell.font = HEADER_FONT;
    cell.fill = HEADER_FILL;
    cell.border = HEADER_BORDER;
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
  });

  // Styling baris data
  for (let r = 2; r <= ws.rowCount; r++) {
    const row = ws.getRow(r);
    row.eachCell({ includeEmpty: true }, (cell, colNum) => {
      const colDef = columns[colNum - 1];
      cell.font = DATA_FONT;
      cell.border = DATA_BORDER;
      cell.alignment = getAlignment(colDef?.type || 'text');
    });
  }

  autoFitColumns(ws, columns);
}

// Menambahkan baris ringkasan/total otomatis di bagian bawah tabel
function addSummaryRow(ws, columns, label = 'TOTAL') {
  const sumRow = {};
  columns.forEach((col, idx) => {
    if (idx === 0) {
      sumRow[col.key] = label;
    } else if (col.type === 'number') {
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

// ─────────────────────────────────────────────────────────────────────────────
// FUNGSI UTAMA GENERASI EXCEL WORKBOOK
// ─────────────────────────────────────────────────────────────────────────────
async function generateExcel({ sppgData, sasaranData, relationsData }) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MBG Bandung Dashboard';
  wb.created = new Date();
  wb.modified = new Date();
  wb.properties.date1904 = false;

  // 1. Sheet 1: Data SPPG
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

  // 2. Sheet 2: Data Sekolah Sasaran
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

  // 3. Sheet 3: Data Relasi Distribusi (SPPG ke Sekolah)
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

  // Tulis workbook menjadi buffer biner
  const buffer = await wb.xlsx.writeBuffer();
  return buffer;
}

module.exports = { generateExcel, readExcelBuffer, sheetToJson };
