// routes/sppg.routes.js
const router          = require('express').Router();
const SPPGController  = require('../controllers/SPPGController');
const CertController  = require('../controllers/CertificateController');
const { requirePermission } = require('../middleware/authenticate');

router.get('/',     SPPGController.getAll);
router.post('/',    requirePermission('create'), SPPGController.create);
router.put('/:id',  requirePermission('update'), SPPGController.update);
router.delete('/:id', requirePermission('delete'), SPPGController.remove);

// SPPG sub-resource: sertifikat belongs to SPPG domain
router.get('/:id/sertifikat', CertController.getSertifikat);

module.exports = router;
