/**
 * @file sppgReport.routes.js
 * @description Rute API untuk pelaporan menu harian SPPG dan checklist kelayakan operasional BGN.
 */

const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/authenticate');
const { mediaUpload } = require('../lib/upload/mediaUpload');
const SPPGReportController = require('../controllers/SPPGReportController');

// 1. Endpoint Publik untuk Peta & Transparansi
router.get('/public-summary', SPPGReportController.getPublicSummary);
router.get('/:sppg_id/checklist', SPPGReportController.getChecklist);
router.get('/:sppg_id/daily-reports', SPPGReportController.getDailyReports);

// 2. Endpoint Operasional SPPG & Admin (Memerlukan Login)
router.post(
  '/daily-report',
  requireAuth,
  mediaUpload.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'video', maxCount: 1 },
  ]),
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
  requireAuth,
  SPPGReportController.submitChecklist
);

module.exports = router;
