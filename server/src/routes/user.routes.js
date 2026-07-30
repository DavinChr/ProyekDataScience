const router = require('express').Router();
const UserController = require('../controllers/UserController');
const { requireAdminOnly } = require('../middleware/authenticate');

// All routes require Admin / Super Admin role
router.get('/', requireAdminOnly, UserController.getAllUsers);
router.post('/reset-password', requireAdminOnly, UserController.resetPassword);
router.post('/toggle-active', requireAdminOnly, UserController.toggleActive);
router.post('/create', requireAdminOnly, UserController.createUser);

module.exports = router;
