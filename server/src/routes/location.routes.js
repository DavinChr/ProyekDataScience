// routes/location.routes.js — Reference/lookup GIS data + CRUD mutations
const router                    = require('express').Router();
const LocationController        = require('../controllers/LocationController');
const LocationMutationController = require('../controllers/LocationMutationController');
const { requirePermission, requireMasterDataMutationAuth, requirePasswordSetup } = require('../middleware/authenticate');

// ── GET (semua role) ─────────────────────────────────────────────────────────
router.get('/kecamatan',  LocationController.getKecamatan);
router.get('/kelurahan',  LocationController.getKelurahan);
router.get('/pasar',      LocationController.getPasar);
router.get('/buruan-sae', LocationController.getBuruanSae);
router.get('/koperasi',   LocationController.getKoperasi);

// ── Koperasi CRUD ─────────────────────────────────────────────────────────────
router.delete('/koperasi/bulk',  requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('delete'), LocationMutationController.bulkDeleteKoperasi);
router.post('/koperasi',        requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('create'), LocationMutationController.createKoperasi);
router.put('/koperasi/:id',     requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('update'), LocationMutationController.updateKoperasi);
router.delete('/koperasi/:id',  requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('delete'), LocationMutationController.deleteKoperasi);

// ── Pasar CRUD ────────────────────────────────────────────────────────────────
router.delete('/pasar/bulk',  requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('delete'), LocationMutationController.bulkDeletePasar);
router.post('/pasar',        requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('create'), LocationMutationController.createPasar);
router.put('/pasar/:id',     requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('update'), LocationMutationController.updatePasar);
router.delete('/pasar/:id',  requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('delete'), LocationMutationController.deletePasar);

// ── Buruan SAE CRUD ───────────────────────────────────────────────────────────
router.delete('/buruan-sae/bulk',  requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('delete'), LocationMutationController.bulkDeleteBuruanSae);
router.post('/buruan-sae',        requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('create'), LocationMutationController.createBuruanSae);
router.put('/buruan-sae/:id',     requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('update'), LocationMutationController.updateBuruanSae);
router.delete('/buruan-sae/:id',  requireMasterDataMutationAuth, requirePasswordSetup, requirePermission('delete'), LocationMutationController.deleteBuruanSae);

module.exports = router;
