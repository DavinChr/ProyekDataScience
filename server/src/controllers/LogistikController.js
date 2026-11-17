// Controller untuk integrasi Modul Optimasi Distribusi & Logistik MBG
// Menyediakan status dataset, ringkasan rute, penugasan sekolah per SPPG, dan sinkronisasi dinamis

const { handle } = require('../middleware/errorHandler');
const LogistikSyncService = require('../services/LogistikSyncService');

/**
 * Mengambil status sinkronisasi dataset logistik vs Database PostgreSQL
 * GET /api/logistik/status
 */
const getStatus = handle(async (req, res) => {
  const status = await LogistikSyncService.getStatus();
  res.json({
    success: true,
    data: status,
  });
});

/**
 * Mengambil ringkasan agregasi data logistik (SPPG, total sasaran, armada)
 * GET /api/logistik/summary
 */
const getSummary = handle(async (req, res) => {
  const summary = await LogistikSyncService.getSummary();
  res.json({
    success: true,
    data: summary,
  });
});

/**
 * Mengambil daftar sekolah sasaran per SPPG
 * GET /api/logistik/assignments?sppg=...
 */
const getAssignments = handle(async (req, res) => {
  const { sppg } = req.query;
  const assignments = await LogistikSyncService.getAssignments(sppg);
  res.json({
    success: true,
    data: assignments,
  });
});

/**
 * Melakukan sinkronisasi data dari PostgreSQL ke dataset modul logistik
 * POST /api/logistik/sync
 */
const syncData = handle(async (req, res) => {
  const result = await LogistikSyncService.syncDataToLogistik();
  res.json({
    success: true,
    message: `Sinkronisasi berhasil! ${result.totalSPPG} SPPG dan ${result.totalSasaran} sasaran sekolah berhasil diperbarui.`,
    data: result,
  });
});

module.exports = {
  getStatus,
  getSummary,
  getAssignments,
  syncData,
};
