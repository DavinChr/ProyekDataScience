// routes/auth.routes.js
const router         = require('express').Router();
const AuthController = require('../controllers/AuthController');
const { requireAuth } = require('../middleware/authenticate');
const { authLimiter } = require('../config/rateLimit');

// POST /api/auth/login
router.post('/login', authLimiter, AuthController.login);

// POST /api/auth/google
router.post('/google', authLimiter, AuthController.loginGoogle);

// POST /api/auth/change-password
router.post('/change-password', authLimiter, AuthController.changePassword);

// POST /api/auth/refresh
router.post('/refresh', AuthController.refresh);

// POST /api/auth/logout
router.post('/logout', requireAuth, AuthController.logout);

// GET /api/auth/me
router.get('/me', requireAuth, AuthController.me);

module.exports = router;
