// controllers/ImportExportController.js — Excel import & export handlers
// ─────────────────────────────────────────────────────────────────────────────
const { handle }              = require('../middleware/errorHandler');
const { validateFilePresent } = require('../validators/upload.validator');
const ExcelService            = require('../services/ExcelService');

/**
 * GET /api/export/xlsx
 * Generates a fully styled Excel file with 3 sheets (SPPG, Sekolah, Relasi).
 * Streams the .xlsx buffer as a downloadable response.
 */
const exportXlsx = handle(async (req, res) => {
  const buffer   = await ExcelService.exportToXlsx();
  const filename = `MBG_Bandung_${new Date().toISOString().slice(0, 10)}.xlsx`;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', buffer.length);
  res.send(buffer);
});

/**
 * POST /api/import/excel — RBAC: requires 'create' permission
 * Multipart form-data with field name 'file'.
 */
const importExcel = handle(async (req, res) => {
  const fileError = validateFilePresent(req.file);
  if (fileError) return res.status(400).json({ error: fileError });

  const result = await ExcelService.importFromXlsx(req.file.buffer);
  res.json(result);
});

module.exports = { exportXlsx, importExcel };
