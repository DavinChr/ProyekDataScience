const express = require('express');
const router = express.Router();

const authRoutes = require('./auth.routes');
const seedRoutes = require('./seed.routes');
const sppgRoutes = require('./sppg.routes');
const sasaranRoutes = require('./sasaran.routes');
const dashboardRoutes = require('./dashboard.routes');
const locationRoutes = require('./location.routes');
const importExportRoutes = require('./importExport.routes');
const userRoutes = require('./user.routes');

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/seed', seedRoutes);
router.use('/sppg', sppgRoutes);
router.use('/sasaran', sasaranRoutes);
router.use('/', dashboardRoutes);
router.use('/', locationRoutes);
router.use('/', importExportRoutes);

module.exports = router;
