// Handler endpoint untuk ekspor data, impor file fisik Excel, unduhan template, dan log impor

const { handle } = require('../middleware/errorHandler');
const { validateFilePresent } = require('../validators/upload.validator');
const ExcelService = require('../services/ExcelService');
const ImportService = require('../services/import/ImportService');
const ImportTemplateService = require('../services/import/ImportTemplateService');
const ImportLogRepo = require('../repositories/ImportLogRepository');

// Mengunduh seluruh data aktif dalam bentuk berkas Excel (.xlsx) 3 sheet yang sudah diformat rapi
const exportXlsx = handle(async (req, res) => {
  const buffer = await ExcelService.exportToXlsx();
  const filename = `MBG_Bandung_${new Date().toISOString().slice(0, 10)}.xlsx`;

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('Content-Length', buffer.length);
  res.send(buffer);
});

// Mengunggah dan memproses berkas Excel fisik secara multipart di server (Pipeline V1)
const importExcel = handle(async (req, res) => {
  const fileError = validateFilePresent(req.file);
  if (fileError) return res.status(400).json({ error: fileError });

  const result = await ImportService.importFromXlsx(
    req.file.buffer,
    req.userId || null,
    req.file.originalname,
    req.ip || req.headers['x-forwarded-for'] || null
  );

  res.json(result);
});

// Menampilkan daftar log riwayat impor data terbaru
const getImportLogs = handle(async (req, res) => {
  const limit = Math.min(parseInt(req.query.limit) || 50, 500);
  const logs = await ImportLogRepo.findRecentLogs(limit);
  res.json({ success: true, count: logs.length, logs });
});

// Mengambil detail satu entri log impor berdasarkan ID
const getImportLogById = handle(async (req, res) => {
  const log = await ImportLogRepo.findById(parseInt(req.params.id));
  if (!log) return res.status(404).json({ error: 'Log tidak ditemukan' });
  res.json({ success: true, log });
});

// Menampilkan statistik agregat hasil impor untuk kebutuhan dashboard
const getImportStats = handle(async (req, res) => {
  const stats = await ImportLogRepo.statistics();
  res.json({ success: true, stats });
});

// Mengunduh template formulir Excel (.xlsx) resmi untuk pengisian data sebelum diimpor
const getImportTemplate = handle(async (req, res) => {
  const buffer = await ImportTemplateService.generateTemplate();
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
