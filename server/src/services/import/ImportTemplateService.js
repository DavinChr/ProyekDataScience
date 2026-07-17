// services/import/ImportTemplateService.js — Template .xlsx generator (v3)
// ─────────────────────────────────────────────────────────────────────────────
// Template v3 menggunakan 4 sheet utama:
//   1. Distribusi — SPPG + Sasaran (Sekolah) flattened one-to-many
//   2. Buruan_Sae — Lokasi Buruan SAE + multiple komoditi
//   3. Pasar      — Lokasi Pasar
//   4. Koperasi   — Lokasi Koperasi
// + Metadata sheet (hidden) untuk versi-check
// ─────────────────────────────────────────────────────────────────────────────
const ExcelJS = require('exceljs');

const TEMPLATE_VERSION = '3.0';

// ── Style constants ──────────────────────────────────────────────────────────
const HDR_SPPG   = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } }; // Dark blue
const HDR_SASAN  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } }; // Dark green
const HDR_GEN    = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } }; 
const HDR_BS_M   = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E3A8A' } }; // Buruan SAE Master
const HDR_BS_S   = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF065F46' } }; // Buruan SAE Komoditi (Slave)
const HDR_FONT   = { bold: true, size: 10, color: { argb: 'FFFFFFFF' }, name: 'Calibri' };
const EX_FILL    = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEEF2FF' } };
const EX_FILL_G  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFD1FAE5' } }; 
const EX_FONT    = { size: 10, italic: true, name: 'Calibri', color: { argb: 'FF374151' } };
const META_FILL  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F172A' } };
const META_FONT  = { bold: true, size: 10, color: { argb: 'FFFFFFFF' }, name: 'Calibri' };
const INFO_FILL  = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFEF3C7' } }; 
const INFO_FONT  = { size: 9, name: 'Calibri', color: { argb: 'FF92400E' } };
const THIN_BORDER = {
  top: { style: 'thin' }, bottom: { style: 'thin' },
  left: { style: 'thin' }, right: { style: 'thin' },
};

// ── Helper: style a single header cell ──────────────────────────────────────
function styleHeaderCell(cell, fill) {
  cell.fill      = fill;
  cell.font      = HDR_FONT;
  cell.border    = THIN_BORDER;
  cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
}

// ── Helper: style example data row cells ─────────────────────────────────────
function styleDataCell(cell, fill) {
  cell.fill      = fill;
  cell.font      = EX_FONT;
  cell.border    = THIN_BORDER;
  cell.alignment = { vertical: 'middle', wrapText: true };
}

// ── Sheet builders ───────────────────────────────────────────────────────────

function buildMetadataSheet(wb) {
  const ws = wb.addWorksheet('Metadata');
  ws.state = 'hidden';

  ws.columns = [
    { header: 'Key',   key: 'key',   width: 24 },
    { header: 'Value', key: 'value', width: 60 },
  ];

  const hdrRow = ws.getRow(1);
  for (let c = 1; c <= 2; c++) styleHeaderCell(hdrRow.getCell(c), HDR_GEN);

  const dataRows = [
    { key: 'Version',  value: TEMPLATE_VERSION },
    { key: 'Sheets',   value: 'Distribusi,Buruan_Sae,Pasar,Koperasi' },
    { key: 'Catatan',  value: 'JANGAN ubah nama sheet atau kolom header. Isi data dimulai dari baris ke-2.' },
    { key: 'Generated', value: new Date().toISOString() },
  ];
  dataRows.forEach((r, i) => {
    ws.addRow([r.key, r.value]);
    styleDataCell(ws.getRow(i + 2).getCell(1), META_FILL);
    ws.getRow(i + 2).getCell(1).font = META_FONT;
    styleDataCell(ws.getRow(i + 2).getCell(2), EX_FILL);
  });
}

function buildDistribusiSheet(wb) {
  const ws = wb.addWorksheet('Distribusi');

  const headers = [
    { label: 'No',                 key: 'no',                 group: 'sppg' },
    { label: 'Nama SPPG',          key: 'sppg_nama',          group: 'sppg' },
    { label: 'Nama Yayasan',       key: 'sppg_nama_yayasan',  group: 'sppg' },
    { label: 'Alamat_SPPG',        key: 'sppg_alamat',        group: 'sppg' },
    { label: 'Lat_SPPG',           key: 'sppg_latitude',      group: 'sppg' },
    { label: 'Long_SPPG',          key: 'sppg_longitude',     group: 'sppg' },
    { label: 'Email_KA_SPPG',      key: 'sppg_email_kepala',  group: 'sppg' },
    { label: 'No_HP_KA_SPPG',      key: 'sppg_nohp_kepala',   group: 'sppg' },
    { label: 'Kecamatan_SPPG',     key: 'sppg_kecamatan',     group: 'sppg' },
    { label: 'Kelurahan_SPPG',     key: 'sppg_kelurahan',     group: 'sppg' },
    
    { label: 'Nama_Sekolah',       key: 'sasaran_nama',       group: 'sasaran' },
    { label: 'Alamat_Sekolah',     key: 'sasaran_alamat',     group: 'sasaran' },
    { label: 'Lat_Sekolah',        key: 'sasaran_latitude',   group: 'sasaran' },
    { label: 'Long_Sekolah',       key: 'sasaran_longitude',  group: 'sasaran' },
    { label: 'Kecamatan_Sekolah',  key: 'sasaran_kecamatan',  group: 'sasaran' },
    { label: 'Kelurahan_Sekolah',  key: 'sasaran_kelurahan',  group: 'sasaran' },
    { label: 'Jumlah_Siswa',       key: 'sasaran_jumlah_porsi', group: 'sasaran' },
    { label: 'Total_Siswa',        key: 'sppg_total_siswa',   group: 'sasaran' }, // computed visually
    { label: 'Tanggal Pemberian',  key: 'sasaran_tanggal_pemberian', group: 'sasaran' },
    { label: 'Status_Aktif',       key: 'sasaran_isactive',   group: 'sasaran' },
  ];

  ws.columns = headers.map(h => ({ header: h.label, key: h.key, width: Math.max(h.label.length + 4, 15) }));

  const hdrRow = ws.getRow(1);
  hdrRow.height = 28;
  headers.forEach((h, i) => {
    styleHeaderCell(hdrRow.getCell(i + 1), h.group === 'sppg' ? HDR_SPPG : HDR_SASAN);
  });

  const infoRow = ws.addRow([
    '← Kolom SPPG (biru): boleh di-merge secara vertikal jika 1 SPPG melayani banyak Sekolah →',
    '', '', '', '', '', '', '', '', '',
    '← Kolom Sasaran/Sekolah (hijau): 1 baris = 1 Sekolah →',
    '', '', '', '', '', '', '', '', ''
  ]);
  infoRow.height = 20;
  for (let c = 1; c <= headers.length; c++) {
    const cell = infoRow.getCell(c);
    cell.fill   = INFO_FILL;
    cell.font   = INFO_FONT;
    cell.border = THIN_BORDER;
    cell.alignment = { vertical: 'middle', wrapText: true };
  }
  ws.mergeCells(2, 1, 2, 10);
  ws.mergeCells(2, 11, 2, 20);

  const exampleRows = [
    [1, 'SPPG Antapani', 'Yayasan Antapani', 'Jl. AH Nasution No.1', -6.9218, 107.6535, 'antapani@sppg.com', '0812345678', 'Antapani', 'Antapani Kidul',
     'SDN Antapani 1', 'Jl. Purwakarta No.10', -6.9245, 107.6548, 'Antapani', 'Antapani Kidul', 320, 880, '2026-08-01', 'Ya'],
    [1, 'SPPG Antapani', 'Yayasan Antapani', 'Jl. AH Nasution No.1', -6.9218, 107.6535, 'antapani@sppg.com', '0812345678', 'Antapani', 'Antapani Kidul',
     'SMPN 14 Bandung', 'Jl. Terusan Jakarta No.75', -6.9201, 107.6580, 'Antapani', 'Antapani Tengah', 560, 880, '2026-08-01', 'Ya'],
  ];

  exampleRows.forEach(rowData => {
    const row = ws.addRow(rowData);
    row.height = 18;
    headers.forEach((h, i) => {
      styleDataCell(row.getCell(i + 1), h.group === 'sppg' ? EX_FILL : EX_FILL_G);
    });
  });

  // Merge SPPG columns for rows 3-4 (Antapani example showing merge usage)
  for (let c = 1; c <= 10; c++) {
    ws.mergeCells(3, c, 4, c);
    ws.getCell(3, c).alignment = { vertical: 'middle', wrapText: true };
  }

  ws.views = [{ state: 'frozen', ySplit: 2 }];
}

function buildBuruanSaeSheet(wb) {
  const ws = wb.addWorksheet('Buruan_Sae');

  const headers = [
    { label: 'No',                 key: 'no',         group: 'master', width: 8 },
    { label: 'Nama_Kelompok',      key: 'nama',       group: 'master', width: 25 },
    { label: 'Alamat',             key: 'alamat',     group: 'master', width: 35 },
    { label: 'Kelurahan',          key: 'kelurahan',  group: 'master', width: 20 },
    { label: 'Kecamatan',          key: 'kecamatan',  group: 'master', width: 20 },
    { label: 'Lattitude',          key: 'latitude',   group: 'master', width: 15 },
    { label: 'Longitude',          key: 'longitude',  group: 'master', width: 15 },
    { label: 'Jenis',              key: 'jenis',      group: 'slave',  width: 20 },
    { label: 'Komoditi',           key: 'komoditi',   group: 'slave',  width: 25 },
    { label: 'Total_yang_dihasilkan', key: 'total',   group: 'slave',  width: 25 },
  ];

  ws.columns = headers.map(h => ({ header: h.label, key: h.key, width: h.width }));

  const hdrRow = ws.getRow(1);
  hdrRow.height = 24;
  headers.forEach((h, i) => styleHeaderCell(hdrRow.getCell(i + 1), h.group === 'master' ? HDR_BS_M : HDR_BS_S));

  const infoRow = ws.addRow([
    '← Kolom Kelompok (bisa di-merge jika memiliki banyak komoditi) →',
    '', '', '', '', '', '',
    '← Kolom Komoditi (1 baris = 1 komoditi) →',
    '', ''
  ]);
  infoRow.height = 20;
  for (let c = 1; c <= headers.length; c++) {
    const cell = infoRow.getCell(c);
    cell.fill   = INFO_FILL;
    cell.font   = INFO_FONT;
    cell.border = THIN_BORDER;
    cell.alignment = { vertical: 'middle', wrapText: true };
  }
  ws.mergeCells(2, 1, 2, 7);
  ws.mergeCells(2, 8, 2, 10);

  const examples = [
    [1, 'Buruan SAE Cicaheum', 'Jl. Cicaheum No.12', 'Cicaheum', 'Kiaracondong', -6.8981, 107.6739, 'Sayuran', 'Bayam', 50],
    [1, 'Buruan SAE Cicaheum', 'Jl. Cicaheum No.12', 'Cicaheum', 'Kiaracondong', -6.8981, 107.6739, 'Peternakan', 'Telur Ayam', 100],
    [2, 'Buruan SAE Margahayu', 'Jl. Margahayu Raya', 'Margahayu Selatan', 'Margahayu', -6.9512, 107.5984, 'Sayuran', 'Kangkung', 30],
  ];
  examples.forEach(ex => {
    const row = ws.addRow(ex);
    for (let c = 1; c <= headers.length; c++) styleDataCell(row.getCell(c), headers[c-1].group === 'master' ? EX_FILL : EX_FILL_G);
  });

  // Merge Master columns for rows 3-4
  for (let c = 1; c <= 7; c++) {
    ws.mergeCells(3, c, 4, c);
    ws.getCell(3, c).alignment = { vertical: 'middle', wrapText: true };
  }

  ws.views = [{ state: 'frozen', ySplit: 2 }];
}

function buildSimpleSheet(wb, sheetName) {
  const ws = wb.addWorksheet(sheetName);
  const headers = [
    { label: 'No',        width: 8 },
    { label: 'Nama',      width: 30 },
    { label: 'Alamat',    width: 35 },
    { label: 'Kecamatan', width: 25 },
    { label: 'Kelurahan', width: 25 },
    { label: 'Latitude',  width: 18 },
    { label: 'Longitude', width: 18 },
  ];

  ws.columns = headers.map(h => ({ header: h.label, key: h.label, width: h.width }));

  const hdrRow = ws.getRow(1);
  hdrRow.height = 24;
  headers.forEach((_, i) => styleHeaderCell(hdrRow.getCell(i + 1), HDR_GEN));

  const examples = sheetName === 'Pasar' 
    ? [[1, 'Pasar Kosambi', 'Jl. A. Yani No.1', 'Sumur Bandung', 'Kebon Pisang', -6.9140, 107.6231]]
    : [[1, 'Koperasi Makmur', 'Jl. Soekarno Hatta No.100', 'Batununggal', 'Batununggal', -6.9310, 107.6100]];

  examples.forEach(ex => {
    const row = ws.addRow(ex);
    for (let c = 1; c <= headers.length; c++) styleDataCell(row.getCell(c), EX_FILL);
  });

  ws.views = [{ state: 'frozen', ySplit: 1 }];
}

async function generateTemplate() {
  const wb = new ExcelJS.Workbook();
  wb.creator  = 'MBG Bandung Dashboard';
  wb.created  = new Date();
  wb.modified = new Date();

  buildMetadataSheet(wb);
  buildDistribusiSheet(wb);
  buildBuruanSaeSheet(wb);
  buildSimpleSheet(wb, 'Pasar');
  buildSimpleSheet(wb, 'Koperasi');

  const buf = await wb.xlsx.writeBuffer();
  return Buffer.from(buf);
}

module.exports = { generateTemplate, TEMPLATE_VERSION };
