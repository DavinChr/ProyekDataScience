// Parameter konfigurasi pipeline impor data Excel / JSON
// Seluruh batasan ambang batas didefinisikan di sini agar konsisten di seluruh sistem

module.exports = {
  // Jumlah baris per batch query INSERT/UPSERT ke database
  CHUNK_SIZE: 100,

  // Batas ukuran maksimal file upload dalam Megabytes (ditegakkan oleh Multer)
  MAX_FILE_SIZE_MB: 10,

  // Batas maksimal jumlah sheet di dalam satu file Excel workbook
  MAX_SHEETS: 20,

  // Batas maksimal baris per sheet (di luar baris header)
  MAX_ROWS_PER_SHEET: 5000,

  // Batas maksimal kolom per sheet
  MAX_COLS_PER_SHEET: 50,

  // Versi template yang didukung pipeline v1 (berkas Excel fisik / multipart)
  // Versi 1.0: template lama berisi sheet SPPG, Sekolah, Pasar, Buruan SAE
  SUPPORTED_VERSIONS: ['1.0'],

  // Versi template yang didukung pipeline v2 (payload JSON 4-sheet)
  // Versi 2.0: template baru berisi sheet Distribusi, Buruan_Sae, Pasar, Koperasi
  SUPPORTED_VERSIONS_V2: ['2.0'],

  // Kunci sheet yang wajib dikirim oleh frontend pada payload impor v2
  V2_REQUIRED_SHEET_KEYS: ['distribusi', 'buruanSae', 'pasar', 'koperasi'],

  // Masa retensi log riwayat impor (hari) sebelum otomatis dibersihkan
  LOG_RETENTION_DAYS: 90,
};
