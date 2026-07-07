// routes/location.routes.js — Reference/lookup GIS data
const router              = require('express').Router();
const LocationController  = require('../controllers/LocationController');

router.get('/kecamatan',  LocationController.getKecamatan);
router.get('/kelurahan',  LocationController.getKelurahan);
router.get('/pasar',      LocationController.getPasar);
router.get('/buruan-sae', LocationController.getBuruanSae);

module.exports = router;
