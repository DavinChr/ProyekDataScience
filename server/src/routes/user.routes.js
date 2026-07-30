const router = require('express').Router();
const UserController = require('../controllers/UserController');
const { requireSuperAdminOnly } = require('../middleware/authenticate');

// All user management routes require Super Admin role ONLY
router.get('/', requireSuperAdminOnly, UserController.getAllUsers);
router.post('/reset-password', requireSuperAdminOnly, UserController.resetPassword);
router.post('/toggle-active', requireSuperAdminOnly, UserController.toggleActive);
router.post('/create', requireSuperAdminOnly, UserController.createUser);

module.exports = router;
