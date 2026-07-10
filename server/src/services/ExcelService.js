// services/ExcelService.js — Excel export business logic (export-only)
// ─────────────────────────────────────────────────────────────────────────────
// ARCHITECTURE NOTE:
//   This service handles ONLY the export pathway (DB → styled .xlsx).
//   The import pathway (xlsx → DB) lives in:
//     services/import/ImportService.js          (orchestrator)
//     services/import/processors/               (per-entity processors)
//
// This separation follows SRP: if the export format changes (e.g. to PDF or
// CSV), only this file changes. If the import source changes (e.g. to CSV
// or API), only ImportService and its processors change.
// ─────────────────────────────────────────────────────────────────────────────
const { generateExcel } = require('../lib/excel/writer');
const SPPGRepo     = require('../repositories/SPPGRepository');
const SasaranRepo  = require('../repositories/SasaranRepository');
const LocationRepo = require('../repositories/LocationRepository');

/**
 * Generate a styled .xlsx buffer from current DB data.
 * Produces 3 sheets: SPPG, Sekolah, Relasi Distribusi.
 * @returns {Promise<Buffer>}
 */
async function exportToXlsx() {
  const [sppgData, sasaranData, relationsData] = await Promise.all([
    SPPGRepo.findAllForExport(),
    SasaranRepo.findAllForExport(),
    LocationRepo.findRelationsForExport(),
  ]);

  const buffer = await generateExcel({ sppgData, sasaranData, relationsData });
  return Buffer.from(buffer);
}

module.exports = { exportToXlsx };
