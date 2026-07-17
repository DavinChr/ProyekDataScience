// config/import.js — Import pipeline tuning parameters
// ─────────────────────────────────────────────────────────────────────────────
// All thresholds live here. Change once, takes effect everywhere.
// ─────────────────────────────────────────────────────────────────────────────

module.exports = {
  /** Rows sent to the DB per batch INSERT/UPSERT call */
  CHUNK_SIZE: 100,

  /** Maximum upload file size in megabytes (enforced by Multer for v1) */
  MAX_FILE_SIZE_MB: 10,

  /** Maximum number of sheets allowed in a single workbook */
  MAX_SHEETS: 20,

  /** Maximum rows per sheet (excluding header row) */
  MAX_ROWS_PER_SHEET: 5000,

  /** Maximum columns per sheet */
  MAX_COLS_PER_SHEET: 50,

  /**
   * Template versions accepted by pipeline v1 (file-based / multipart).
   * Versi 1.0 = template lama dengan sheet SPPG, Sekolah, Pasar, Buruan SAE.
   */
  SUPPORTED_VERSIONS: ['1.0'],

  /**
   * Template versions accepted by pipeline v2 (JSON payload / 4-sheet).
   * Versi 2.0 = template baru dengan sheet Distribusi, Buruan_Sae, Pasar, Koperasi.
   */
  SUPPORTED_VERSIONS_V2: ['2.0'],

  /**
   * Required JSON payload keys for v2 import endpoint.
   * Frontend harus mengirimkan semua key ini (boleh array kosong []).
   */
  V2_REQUIRED_SHEET_KEYS: ['distribusi', 'buruanSae', 'pasar', 'koperasi'],

  /** Days to keep import_logs rows before deleteOldLogs() prunes them */
  LOG_RETENTION_DAYS: 90,
};

