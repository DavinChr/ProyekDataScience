// routes/sppg.routes.js
const router          = require('express').Router();
const SPPGController  = require('../controllers/SPPGController');
const CertController  = require('../controllers/CertificateController');
const { requirePermission, requireAdminOnly, requirePasswordSetup, optionalAuth } = require('../middleware/authenticate');

router.get('/',     optionalAuth, SPPGController.getAll);
router.post('/',    requirePermission('create'), requirePasswordSetup, SPPGController.create);
router.put('/:id',  requirePermission('update'), requirePasswordSetup, SPPGController.update);

// Bulk soft-delete — Admin / Super Admin only
// PENTING: /bulk harus SEBELUM /:id agar Express tidak mengira 'bulk' adalah ID angka
router.delete('/bulk', requireAdminOnly, requirePasswordSetup, SPPGController.bulkDelete);
router.delete('/:id',  requirePermission('delete'), requirePasswordSetup, SPPGController.remove);

// SPPG sub-resource: sertifikat belongs to SPPG domain
router.get('/:id/sertifikat', CertController.getSertifikat);

module.exports = router;
