// controllers/ImportExportController.js — Import, export, log & template handlers
// ─────────────────────────────────────────────────────────────────────────────
const { handle }                 = require('../middleware/errorHandler');
const { validateFilePresent }    = require('../validators/upload.validator');
const ExcelService               = require('../services/ExcelService');
const ImportService              = require('../services/import/ImportService');
const ImportTemplateService      = require('../services/import/ImportTemplateService');
const ImportLogRepo              = require('../repositories/ImportLogRepository');

// ── Export ───────────────────────────────────────────────────────────────────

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

// ── Import ───────────────────────────────────────────────────────────────────

/**
 * POST /api/import/excel
 * RBAC: requireAdminOnly (enforced in router, before multer)
 * Multipart form-data with field name 'file'.
 * Passes userId, filename, and IP to ImportService for full audit trail.
 */
const importExcel = handle(async (req, res) => {
  const fileError = validateFilePresent(req.file);
  if (fileError) return res.status(400).json({ error: fileError });

  const result = await ImportService.importFromXlsx(
    req.file.buffer,
    req.userId          || null,
    req.file.originalname,
    req.ip              || req.headers['x-forwarded-for'] || null
  );

  res.json(result);
});

// ── Import Logs ───────────────────────────────────────────────────────────────

/**
 * GET /api/import/logs[?limit=N]
 * Returns the N most recent import log entries (default 50).
 * RBAC: requireAdminOnly
 */
const getImportLogs = handle(async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 50, 500);
  const logs  = await ImportLogRepo.findRecentLogs(limit);
  res.json({ success: true, count: logs.length, logs });
});

/**
 * GET /api/import/logs/:id
 * Returns a single import log entry by PK.
 * RBAC: requireAdminOnly
 */
const getImportLogById = handle(async (req, res) => {
  const log = await ImportLogRepo.findById(parseInt(req.params.id));
  if (!log) return res.status(404).json({ error: 'Log tidak ditemukan' });
  res.json({ success: true, log });
});

/**
 * GET /api/import/stats
 * Returns aggregated statistics for the dashboard.
 * RBAC: requireAdminOnly
 */
const getImportStats = handle(async (req, res) => {
  const stats = await ImportLogRepo.statistics();
  res.json({ success: true, stats });
});

// ── Template ──────────────────────────────────────────────────────────────────

/**
 * GET /api/import/template
 * Returns a downloadable .xlsx template file — accessible to all roles.
 * Users download this, fill it in, and upload via POST /api/import/excel.
 */
const getImportTemplate = handle(async (req, res) => {
  const buffer   = await ImportTemplateService.generateTemplate();
  const filename = `MBG_Import_Template_v${ImportTemplateService.TEMPLATE_VERSION}.xlsx`;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', buffer.length);
  res.send(buffer);
});

module.exports = {
  exportXlsx,
  importExcel,
  getImportLogs,
  getImportLogById,
  getImportStats,
  getImportTemplate,
};
