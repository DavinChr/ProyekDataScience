// server/src/routes/masterData.routes.js — Rute endpoint master data JENIS & KOMODITAS
const router = require('express').Router();
const MasterDataController = require('../controllers/MasterDataController');

// Endpoint terbuka (semua role / viewer untuk dropdown form)
router.get('/jenis', MasterDataController.getJenis);
router.get('/komoditas', MasterDataController.getKomoditas);

module.exports = router;
