// Generator berkas Excel (.xlsx) 3 sheet (SPPG, Sekolah, Relasi Distribusi) menggunakan ExcelJS
// Mengatur styling tabel, perataan teks/angka, pewarnaan header, garis batas, dan baris total otomatis

const ExcelJS = require('exceljs');
const { sanitizeCoord } = require('../../utils/coordHelper');
const { readExcelBuffer, sheetToJson } = require('./reader');

/**
 * Mencegah Formula Injection (CSV / Excel Injection) pada berkas ekspor XLSX.
 * Jika nilai berupa teks dan diawali karakter formula (=, +, -, @, \t, \r),
 * sisipkan tanda kutip tunggal ' di depannya agar dievaluasi sebagai teks biasa oleh Excel.
 */
function sanitizeFormula(val) {
  if (val === null || val === undefined) return '';
  if (typeof val !== 'string') return val;
  if (/^[=+\-@\t\r]/.test(val)) {
    return `'${val}`;
  }
  return val;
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
// ─────────────────────────────────────────────────────────────────────────────
// FUNGSI UTAMA GENERASI EXCEL WORKBOOK
// ─────────────────────────────────────────────────────────────────────────────

const HDR_SPPG = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
const HDR_SASAN = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
const HDR_GEN = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
const HDR_BS_M = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } };
const HDR_BS_S = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } };
const HDR_FONT_V3 = { bold: true, size: 10, color: { argb: 'FFFFFFFF' }, name: 'Calibri' };
const DATA_FONT_V3 = { size: 10, name: 'Calibri', color: { argb: 'FF1F2937' } };
const THIN_BORDER_V3 = {
  top: { style: 'thin', color: { argb: 'FFE5E7EB' } },
  bottom: { style: 'thin', color: { argb: 'FFE5E7EB' } },
  left: { style: 'thin', color: { argb: 'FFE5E7EB' } },
  right: { style: 'thin', color: { argb: 'FFE5E7EB' } },
};

function styleHeaderCellV3(cell, fill) {
  cell.fill = fill;
  cell.font = HDR_FONT_V3;
  cell.border = THIN_BORDER_V3;
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
}

function styleDataCellV3(cell) {
  cell.font = DATA_FONT_V3;
  cell.border = THIN_BORDER_V3;
  cell.alignment = { vertical: 'middle', wrapText: true };
}

async function generateExcel(params = {}) {
  const { distribusiData, buruanSaeData, pasarData, koperasiData, sppgData, sasaranData, relationsData } = params;

  // Jika dipanggil dengan format baru (V3.0)
  if (distribusiData || sppgData || sasaranData || buruanSaeData || pasarData || koperasiData) {
    const wb = new ExcelJS.Workbook();
    wb.creator = 'MBG Bandung Dashboard';
    wb.created = new Date();
    wb.modified = new Date();
    wb.properties.date1904 = false;

    // 1. Sheet Metadata (Hidden)
    const wsMeta = wb.addWorksheet('Metadata');
    wsMeta.state = 'hidden';
    wsMeta.columns = [
      { header: 'Key', key: 'key', width: 24 },
      { header: 'Value', key: 'value', width: 60 },
    ];
    wsMeta.addRow(['Version', '3.0']);
    wsMeta.addRow(['Sheets', 'Distribusi,SPPG,Sekolah,Buruan_Sae,Pasar,Koperasi']);
    wsMeta.addRow(['Catatan', 'JANGAN ubah nama sheet atau kolom header. Isi data dimulai dari baris ke-2.']);
    wsMeta.addRow(['Generated', new Date().toISOString()]);

    // 2. Sheet Distribusi
    const wsDist = wb.addWorksheet('Distribusi', { views: [{ showGridLines: true, ySplit: 1 }] });
    const distHeaders = [
      { label: 'No', group: 'sppg', width: 8 },
      { label: 'Nama SPPG', group: 'sppg', width: 25 },
      { label: 'Nama Yayasan', group: 'sppg', width: 25 },
      { label: 'Alamat_SPPG', group: 'sppg', width: 30 },
      { label: 'Lat_SPPG', group: 'sppg', width: 14 },
      { label: 'Long_SPPG', group: 'sppg', width: 14 },
      { label: 'Email_KA_SPPG', group: 'sppg', width: 22 },
      { label: 'No_HP_KA_SPPG', group: 'sppg', width: 18 },
      { label: 'Kecamatan_SPPG', group: 'sppg', width: 20 },
      { label: 'Kelurahan_SPPG', group: 'sppg', width: 20 },
      { label: 'Nama_Sekolah', group: 'sasaran', width: 28 },
      { label: 'Alamat_Sekolah', group: 'sasaran', width: 30 },
      { label: 'Lat_Sekolah', group: 'sasaran', width: 14 },
      { label: 'Long_Sekolah', group: 'sasaran', width: 14 },
      { label: 'Kecamatan_Sekolah', group: 'sasaran', width: 20 },
      { label: 'Kelurahan_Sekolah', group: 'sasaran', width: 20 },
      { label: 'Jumlah_Siswa', group: 'sasaran', width: 15 },
      { label: 'Total_Siswa', group: 'sasaran', width: 15 },
      { label: 'Tanggal Pemberian', group: 'sasaran', width: 18 },
      { label: 'Status_Aktif', group: 'sasaran', width: 14 },
    ];
    wsDist.columns = distHeaders.map(h => ({ header: h.label, width: h.width }));
    const distHdrRow = wsDist.getRow(1);
    distHdrRow.height = 26;
    distHeaders.forEach((h, idx) => {
      styleHeaderCellV3(distHdrRow.getCell(idx + 1), h.group === 'sppg' ? HDR_SPPG : HDR_SASAN);
    });

    (distribusiData || []).forEach((r, idx) => {
      const row = wsDist.addRow([
        idx + 1,
        sanitizeFormula(r.sppg_nama),
        sanitizeFormula(r.sppg_nama_yayasan),
        sanitizeFormula(r.sppg_alamat),
        r.sppg_latitude != null ? sanitizeCoord(r.sppg_latitude, true) : null,
        r.sppg_longitude != null ? sanitizeCoord(r.sppg_longitude, false) : null,
        sanitizeFormula(r.sppg_email_kepala),
        sanitizeFormula(r.sppg_nohp_kepala),
        sanitizeFormula(r.sppg_kecamatan),
        sanitizeFormula(r.sppg_kelurahan),
        sanitizeFormula(r.sasaran_nama),
        sanitizeFormula(r.sasaran_alamat),
        r.sasaran_latitude != null ? sanitizeCoord(r.sasaran_latitude, true) : null,
        r.sasaran_longitude != null ? sanitizeCoord(r.sasaran_longitude, false) : null,
        sanitizeFormula(r.sasaran_kecamatan),
        sanitizeFormula(r.sasaran_kelurahan),
        r.sasaran_jumlah_porsi != null ? parseInt(r.sasaran_jumlah_porsi) : 0,
        r.sppg_total_siswa != null ? parseInt(r.sppg_total_siswa) : 0,
        sanitizeFormula(r.sasaran_tanggal_pemberian),
        sanitizeFormula(r.sasaran_isactive || 'Ya'),
      ]);
      row.height = 20;
      for (let c = 1; c <= distHeaders.length; c++) styleDataCellV3(row.getCell(c));
      row.getCell(5).numFmt = '0.000000';
      row.getCell(6).numFmt = '0.000000';
      row.getCell(13).numFmt = '0.000000';
      row.getCell(14).numFmt = '0.000000';
    });

    // 3. Sheet SPPG (Master SPPG)
    const wsSppg = wb.addWorksheet('SPPG', { views: [{ showGridLines: true, ySplit: 1 }] });
    const sppgHeaders = [
      { label: 'No', width: 8 },
      { label: 'Nama SPPG', width: 25 },
      { label: 'Nama Yayasan', width: 25 },
      { label: 'Nama Kepala', width: 22 },
      { label: 'No HP Kepala', width: 18 },
      { label: 'Email Kepala', width: 22 },
      { label: 'Alamat', width: 32 },
      { label: 'Kecamatan', width: 20 },
      { label: 'Kelurahan', width: 20 },
      { label: 'Latitude', width: 14 },
      { label: 'Longitude', width: 14 },
      { label: 'Total Siswa', width: 15 },
      { label: 'Status', width: 14 },
    ];
    wsSppg.columns = sppgHeaders.map(h => ({ header: h.label, width: h.width }));
    const sppgHdrRow = wsSppg.getRow(1);
    sppgHdrRow.height = 26;
    sppgHeaders.forEach((_, idx) => styleHeaderCellV3(sppgHdrRow.getCell(idx + 1), HDR_SPPG));

    (sppgData || []).forEach((s, idx) => {
      const row = wsSppg.addRow([
        idx + 1,
        sanitizeFormula(s.nama),
        sanitizeFormula(s.nama_yayasan),
        sanitizeFormula(s.nama_kepala),
        sanitizeFormula(s.nohp_kepala),
        sanitizeFormula(s.email_kepala),
        sanitizeFormula(s.alamat),
        sanitizeFormula(s.kecamatan_nama),
        sanitizeFormula(s.kelurahan_nama),
        s.latitude != null ? sanitizeCoord(s.latitude, true) : null,
        s.longitude != null ? sanitizeCoord(s.longitude, false) : null,
        s.total_siswa != null ? parseInt(s.total_siswa) : 0,
        s.isactive === false ? 'Tidak Aktif' : 'Aktif',
      ]);
      row.height = 20;
      for (let c = 1; c <= sppgHeaders.length; c++) styleDataCellV3(row.getCell(c));
      row.getCell(10).numFmt = '0.000000';
      row.getCell(11).numFmt = '0.000000';
    });

    // 4. Sheet Sekolah (Master Sasaran)
    const wsSek = wb.addWorksheet('Sekolah', { views: [{ showGridLines: true, ySplit: 1 }] });
    const sekHeaders = [
      { label: 'No', width: 8 },
      { label: 'Nama Sekolah', width: 28 },
      { label: 'SPPG Pengirim', width: 25 },
      { label: 'Alamat', width: 32 },
      { label: 'Kecamatan', width: 20 },
      { label: 'Kelurahan', width: 20 },
      { label: 'Latitude', width: 14 },
      { label: 'Longitude', width: 14 },
      { label: 'Jumlah Siswa', width: 15 },
      { label: 'Tanggal Pemberian', width: 18 },
      { label: 'Status', width: 14 },
    ];
    wsSek.columns = sekHeaders.map(h => ({ header: h.label, width: h.width }));
    const sekHdrRow = wsSek.getRow(1);
    sekHdrRow.height = 26;
    sekHeaders.forEach((_, idx) => styleHeaderCellV3(sekHdrRow.getCell(idx + 1), HDR_SASAN));

    (sasaranData || []).forEach((sa, idx) => {
      const tgl = sa.tanggal_pemberian
        ? (sa.tanggal_pemberian instanceof Date ? sa.tanggal_pemberian.toISOString().slice(0, 10) : String(sa.tanggal_pemberian).slice(0, 10))
        : '';
      const row = wsSek.addRow([
        idx + 1,
        sanitizeFormula(sa.nama),
        sanitizeFormula(sa.sppg_nama),
        sanitizeFormula(sa.alamat),
        sanitizeFormula(sa.kecamatan_nama),
        sanitizeFormula(sa.kelurahan_nama),
        sa.latitude != null ? sanitizeCoord(sa.latitude, true) : null,
        sa.longitude != null ? sanitizeCoord(sa.longitude, false) : null,
        sa.jumlahporsi != null ? parseInt(sa.jumlahporsi) : 0,
        tgl,
        sa.isactive === false ? 'Tidak Aktif' : 'Aktif',
      ]);
      row.height = 20;
      for (let c = 1; c <= sekHeaders.length; c++) styleDataCellV3(row.getCell(c));
      row.getCell(7).numFmt = '0.000000';
      row.getCell(8).numFmt = '0.000000';
    });

    // 3. Sheet Buruan_Sae
    const wsBs = wb.addWorksheet('Buruan_Sae', { views: [{ showGridLines: true, ySplit: 1 }] });
    const bsHeaders = [
      { label: 'No', group: 'master', width: 8 },
      { label: 'Nama_Kelompok', group: 'master', width: 25 },
      { label: 'Alamat', group: 'master', width: 32 },
      { label: 'Kelurahan', group: 'master', width: 20 },
      { label: 'Kecamatan', group: 'master', width: 20 },
      { label: 'Lattitude', group: 'master', width: 14 },
      { label: 'Longitude', group: 'master', width: 14 },
      { label: 'Jenis', group: 'slave', width: 20 },
      { label: 'Komoditi', group: 'slave', width: 22 },
      { label: 'Total_yang_dihasilkan', group: 'slave', width: 22 },
    ];
    wsBs.columns = bsHeaders.map(h => ({ header: h.label, width: h.width }));
    const bsHdrRow = wsBs.getRow(1);
    bsHdrRow.height = 26;
    bsHeaders.forEach((h, idx) => {
      styleHeaderCellV3(bsHdrRow.getCell(idx + 1), h.group === 'master' ? HDR_BS_M : HDR_BS_S);
    });

    let bsRowNo = 1;
    (buruanSaeData || []).forEach(b => {
      const komoditas = Array.isArray(b.bahan_baku) && b.bahan_baku.length > 0 ? b.bahan_baku : [null];
      komoditas.forEach(k => {
        const row = wsBs.addRow([
          bsRowNo,
          sanitizeFormula(b.nama),
          sanitizeFormula(b.alamat),
          sanitizeFormula(b.kelurahan_nama),
          sanitizeFormula(b.kecamatan_nama),
          b.latitude != null ? sanitizeCoord(b.latitude, true) : null,
          b.longitude != null ? sanitizeCoord(b.longitude, false) : null,
          k ? sanitizeFormula(k.jenis) : '',
          k ? sanitizeFormula(k.nama) : '',
          k && k.rata2produksi != null ? parseFloat(String(k.rata2produksi).replace(',', '.')) : null,
        ]);
        row.height = 20;
        for (let c = 1; c <= bsHeaders.length; c++) styleDataCellV3(row.getCell(c));
        row.getCell(6).numFmt = '0.000000';
        row.getCell(7).numFmt = '0.000000';
      });
      bsRowNo++;
    });

    // 4. Sheet Pasar
    const wsPasar = wb.addWorksheet('Pasar', { views: [{ showGridLines: true, ySplit: 1 }] });
    const pasarHeaders = [
      { label: 'No', width: 8 },
      { label: 'Nama', width: 28 },
      { label: 'Alamat', width: 32 },
      { label: 'Kecamatan', width: 20 },
      { label: 'Kelurahan', width: 20 },
      { label: 'Latitude', width: 14 },
      { label: 'Longitude', width: 14 },
    ];
    wsPasar.columns = pasarHeaders.map(h => ({ header: h.label, width: h.width }));
    const pasarHdrRow = wsPasar.getRow(1);
    pasarHdrRow.height = 26;
    pasarHeaders.forEach((_, idx) => styleHeaderCellV3(pasarHdrRow.getCell(idx + 1), HDR_GEN));

    (pasarData || []).forEach((p, idx) => {
      const row = wsPasar.addRow([
        idx + 1,
        sanitizeFormula(p.nama),
        sanitizeFormula(p.alamat),
        sanitizeFormula(p.kecamatan_nama),
        sanitizeFormula(p.kelurahan_nama),
        p.latitude != null ? sanitizeCoord(p.latitude, true) : null,
        p.longitude != null ? sanitizeCoord(p.longitude, false) : null,
      ]);
      row.height = 20;
      for (let c = 1; c <= pasarHeaders.length; c++) styleDataCellV3(row.getCell(c));
      row.getCell(6).numFmt = '0.000000';
      row.getCell(7).numFmt = '0.000000';
    });

    // 5. Sheet Koperasi
    const wsKop = wb.addWorksheet('Koperasi', { views: [{ showGridLines: true, ySplit: 1 }] });
    wsKop.columns = pasarHeaders.map(h => ({ header: h.label, width: h.width }));
    const kopHdrRow = wsKop.getRow(1);
    kopHdrRow.height = 26;
    pasarHeaders.forEach((_, idx) => styleHeaderCellV3(kopHdrRow.getCell(idx + 1), HDR_GEN));

    (koperasiData || []).forEach((k, idx) => {
      const row = wsKop.addRow([
        idx + 1,
        sanitizeFormula(k.nama),
        sanitizeFormula(k.alamat),
        sanitizeFormula(k.kecamatan_nama),
        sanitizeFormula(k.kelurahan_nama),
        k.latitude != null ? sanitizeCoord(k.latitude, true) : null,
        k.longitude != null ? sanitizeCoord(k.longitude, false) : null,
      ]);
      row.height = 20;
      for (let c = 1; c <= pasarHeaders.length; c++) styleDataCellV3(row.getCell(c));
      row.getCell(6).numFmt = '0.000000';
      row.getCell(7).numFmt = '0.000000';
    });

    const buffer = await wb.xlsx.writeBuffer();
    return buffer;
  }

  // Fallback kompatibilitas format lama (jika dipanggil dengan sppgData, sasaranData, relationsData)
  const wb = new ExcelJS.Workbook();
  wb.creator = 'MBG Bandung Dashboard';
  wb.created = new Date();
  wb.modified = new Date();
  wb.properties.date1904 = false;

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

  (sppgData || []).forEach((s, i) => {
    wsSppg.addRow({
      no: i + 1,
      nama: sanitizeFormula(s.nama),
      nama_kepala: sanitizeFormula(s.nama_kepala),
      kecamatan: sanitizeFormula(s.kecamatan_nama),
      kelurahan: sanitizeFormula(s.kelurahan_nama),
      alamat: sanitizeFormula(s.alamat),
      latitude: s.latitude ? parseFloat(s.latitude) : null,
      longitude: s.longitude ? parseFloat(s.longitude) : null,
      status: s.isactive ? 'Aktif' : 'Tidak Aktif',
      datecreated: s.datecreated ? new Date(s.datecreated).toISOString().slice(0, 10) : '',
    });
  });
  styleSheet(wsSppg, sppgCols);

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

  (sasaranData || []).forEach((s, i) => {
    wsSek.addRow({
      no: i + 1,
      nama: sanitizeFormula(s.nama),
      sppg_nama: sanitizeFormula(s.sppg_nama),
      kecamatan: sanitizeFormula(s.kecamatan_nama),
      kelurahan: sanitizeFormula(s.kelurahan_nama),
      alamat: sanitizeFormula(s.alamat),
      jumlahporsi: s.jumlahporsi ? parseInt(s.jumlahporsi) : 0,
      latitude: s.latitude ? parseFloat(s.latitude) : null,
      longitude: s.longitude ? parseFloat(s.longitude) : null,
      status: s.isactive ? 'Aktif' : 'Tidak Aktif',
    });
  });
  styleSheet(wsSek, sekCols);
  addSummaryRow(wsSek, sekCols, 'TOTAL');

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

  (relationsData || []).forEach((r, i) => {
    const latSPPG = parseFloat(r.latSPPG);
    const lngSPPG = parseFloat(r.lngSPPG);
    const latSek  = parseFloat(r.latSek);
    const lngSek  = parseFloat(r.lngSek);
    const jarak   = (!isNaN(latSPPG) && !isNaN(lngSPPG) && !isNaN(latSek) && !isNaN(lngSek))
      ? Math.round(haversine(latSPPG, lngSPPG, latSek, lngSek) * 100) / 100
      : 0;

    wsRel.addRow({
      no: i + 1,
      namaSPPG:      sanitizeFormula(r.namaSPPG),
      namaKaSPPG:    sanitizeFormula(r.namaKaSPPG),
      kecamatan:     sanitizeFormula(r.kecamatan),
      alamatDapur:   sanitizeFormula(r.alamatDapur),
      namaSekolah:   sanitizeFormula(r.namaSekolah),
      alamatSekolah: sanitizeFormula(r.alamatSekolah),
      jumlahSiswa:   r.jumlahSiswa ? parseInt(r.jumlahSiswa) : 0,
      jarakKm:       jarak,
      status:        r.isActive ? 'Aktif' : 'Tidak Aktif',
    });
  });
  styleSheet(wsRel, relCols);
  addSummaryRow(wsRel, relCols, 'TOTAL');

  const buffer = await wb.xlsx.writeBuffer();
  return buffer;
}

module.exports = { generateExcel, readExcelBuffer, sheetToJson };
