/**
 * @file sppgReport.routes.js
 * @description Rute API untuk pelaporan menu harian SPPG dan checklist kelayakan operasional BGN.
 */

const express = require('express');
const router = express.Router();

const { requireAuth, requireAdminOnly, requireSPPGOwnership } = require('../middleware/authenticate');
const { mediaUpload } = require('../lib/upload/mediaUpload');
const SPPGReportController = require('../controllers/SPPGReportController');

// 1. Endpoint Publik untuk Peta & Transparansi
router.get('/public-summary', SPPGReportController.getPublicSummary);

// 1b. Statistik kepatuhan pelaporan (distinct SPPG yang melapor pada periode terpilih)
router.get('/reporting-stats', requireAuth, SPPGReportController.getReportingStats);

// 1c. Endpoint Gabungan Semua SPPG (Khusus Admin & Super Admin)
router.get('/daily-reports', requireAdminOnly, SPPGReportController.getAllDailyReports);

// 2. Endpoint Data Detail & Operasional SPPG & Admin (Memerlukan Login & Hak Kepemilikan SPPG)
router.get('/:sppg_id/checklist', requireSPPGOwnership, SPPGReportController.getChecklist);
router.get('/:sppg_id/daily-reports', requireSPPGOwnership, SPPGReportController.getDailyReports);

router.post(
  '/daily-report',
  mediaUpload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'video', maxCount: 1 },
  ]),
  requireSPPGOwnership,
  SPPGReportController.submitDailyReport
);

router.post(
  '/upload-media',
  requireAuth,
  mediaUpload.single('file'),
  SPPGReportController.uploadChecklistMedia
);

router.post(
  '/:sppg_id/checklist',
  requireSPPGOwnership,
  SPPGReportController.submitChecklist
);

module.exports = router;

