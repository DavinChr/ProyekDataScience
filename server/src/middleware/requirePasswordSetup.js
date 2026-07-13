// middleware/requirePasswordSetup.js — First-login password enforcement
// ─────────────────────────────────────────────────────────────────────────────
// Prevents users with is_first_login = true from accessing ANY protected route
// until they have changed their password.
//
// Place AFTER requireAuth / requirePermission in route chains:
//   router.get('/data', requireAuth, requirePasswordSetup, DataController.list);
//
// The check intentionally hits the DB rather than trusting JWT claims, to prevent
// a window where an old token (with is_first_login in its payload) could bypass
// the check after the user changes their password from another device.
// ─────────────────────────────────────────────────────────────────────────────
const AuthRepo = require('../repositories/AuthRepository');

/**
 * Enforce first-login password change.
 *
 * Returns 403 with { must_change_password: true, user_id } if the user's
 * is_first_login flag is still true. The frontend should redirect to the
 * change-password flow on receiving this response code.
 *
 * Note: The change-password route itself must NOT use this middleware,
 * otherwise users can never complete the flow.
 */
async function requirePasswordSetup(req, res, next) {
  // req.userId is set by requireAuth / requirePermission
  if (!req.userId) {
    return res.status(401).json({ error: 'Autentikasi diperlukan.' });
  }

  try {
    const user = await AuthRepo.findUserById(req.userId);
    if (!user) {
      return res.status(401).json({ error: 'User tidak ditemukan.' });
    }

    if (user.is_first_login) {
      return res.status(403).json({
        error: 'Anda harus mengganti password sebelum mengakses fitur ini.',
        must_change_password: true,
        user_id: req.userId,
      });
    }

    next();
  } catch (err) {
    console.error('[requirePasswordSetup] DB error:', err.message);
    return res.status(500).json({ error: 'Terjadi kesalahan internal saat memeriksa status akun.' });
  }
}

module.exports = { requirePasswordSetup };
