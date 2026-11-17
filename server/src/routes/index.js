// routes/index.js — Central route aggregator
const express = require('express');
const router = express.Router();

const authRoutes         = require('./auth.routes');
const seedRoutes         = require('./seed.routes');
const sppgRoutes         = require('./sppg.routes');
const sasaranRoutes      = require('./sasaran.routes');
const dashboardRoutes    = require('./dashboard.routes');
const locationRoutes     = require('./location.routes');
const masterDataRoutes   = require('./masterData.routes');
const importExportRoutes = require('./importExport.routes');
const userRoutes         = require('./user.routes');
const auditRoutes        = require('./audit.routes');
const backupRoutes       = require('./backup.routes');
const apiKeyRoutes          = require('./apiKey.routes');
const integrationDocsRoutes = require('./integrationDocs.routes');
const integrationRoutes     = require('./integration.routes');
const sppgReportRoutes      = require('./sppgReport.routes');
const mfaRoutes = require('./mfa.routes');
const logistikRoutes        = require('./logistik.routes');


router.use('/auth/mfa', mfaRoutes);

router.use('/auth',           authRoutes);
router.use('/users',          userRoutes);
if (process.env.NODE_ENV === 'development') {
  router.use('/seed',           seedRoutes);
}
router.use('/sppg',           sppgRoutes);
router.use('/sppg',           sppgReportRoutes);
router.use('/sppg-reports',   sppgReportRoutes);
router.use('/sasaran',        sasaranRoutes);
router.use('/api-keys',       apiKeyRoutes);
router.use('/v1/api-keys',    apiKeyRoutes);
router.use('/v1/integration', integrationDocsRoutes);
router.use('/v1/integration', integrationRoutes);
router.use('/',               dashboardRoutes);
router.use('/',               locationRoutes);
router.use('/',               masterDataRoutes);
router.use('/master',         masterDataRoutes);
router.use('/',               importExportRoutes);
router.use('/',               auditRoutes);
router.use('/',               backupRoutes);
router.use('/',               logistikRoutes);

module.exports = router;
