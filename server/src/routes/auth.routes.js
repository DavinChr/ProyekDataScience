// routes/auth.routes.js
const router         = require('express').Router();
const AuthController = require('../controllers/AuthController');

// POST /api/auth/login
router.post('/login', AuthController.login);

module.exports = router;
