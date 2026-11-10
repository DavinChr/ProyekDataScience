const router = require('express').Router();
const UserController = require('../controllers/UserController');
const { requireSuperAdminOnly, requirePasswordSetup } = require('../middleware/authenticate');

// All user management routes require valid password setup and Super Admin role ONLY
router.use(requirePasswordSetup);
router.use(requireSuperAdminOnly);

router.get('/', UserController.getAllUsers);
router.post('/reset-password', UserController.resetPassword);
router.post('/toggle-active', UserController.toggleActive);
router.post('/create', UserController.createUser);
router.post('/assign-sppg', UserController.assignSPPG);
router.delete('/:id', UserController.deleteUser);

module.exports = router;
