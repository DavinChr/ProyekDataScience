// routes/location.routes.js — Reference/lookup GIS data + CRUD mutations
const router                    = require('express').Router();
const LocationController        = require('../controllers/LocationController');
const LocationMutationController = require('../controllers/LocationMutationController');
const { requirePermission }     = require('../middleware/authenticate');

// ── GET (semua role) ─────────────────────────────────────────────────────────
router.get('/kecamatan',  LocationController.getKecamatan);
router.get('/kelurahan',  LocationController.getKelurahan);
router.get('/pasar',      LocationController.getPasar);
router.get('/buruan-sae', LocationController.getBuruanSae);
router.get('/koperasi',   LocationController.getKoperasi);

// ── Koperasi CRUD ─────────────────────────────────────────────────────────────
router.post('/koperasi',        requirePermission('create'), LocationMutationController.createKoperasi);
router.put('/koperasi/:id',     requirePermission('update'), LocationMutationController.updateKoperasi);
router.delete('/koperasi/:id',  requirePermission('delete'), LocationMutationController.deleteKoperasi);

// ── Pasar CRUD ────────────────────────────────────────────────────────────────
router.post('/pasar',        requirePermission('create'), LocationMutationController.createPasar);
router.put('/pasar/:id',     requirePermission('update'), LocationMutationController.updatePasar);
router.delete('/pasar/:id',  requirePermission('delete'), LocationMutationController.deletePasar);

// ── Buruan SAE CRUD ───────────────────────────────────────────────────────────
router.post('/buruan-sae',        requirePermission('create'), LocationMutationController.createBuruanSae);
router.put('/buruan-sae/:id',     requirePermission('update'), LocationMutationController.updateBuruanSae);
router.delete('/buruan-sae/:id',  requirePermission('delete'), LocationMutationController.deleteBuruanSae);

module.exports = router;
