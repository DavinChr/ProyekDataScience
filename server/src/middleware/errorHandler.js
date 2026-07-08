const NotFoundError = require('../exceptions/NotFoundError');
const ValidationError = require('../exceptions/ValidationError');
const ForbiddenError = require('../exceptions/ForbiddenError');
const UnauthorizedError = require('../exceptions/UnauthorizedError');

/**
 * Async wrapper to catch errors and pass them to global error handler.
 */
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    console.error('[API ERROR]', err.message || err);

    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message });
    }
    if (err instanceof UnauthorizedError) {
      return res.status(401).json({ error: err.message });
    }
    if (err instanceof ForbiddenError) {
      return res.status(403).json({ error: err.message });
    }
    if (err instanceof NotFoundError) {
      return res.status(404).json({ error: err.message });
    }

    res.status(500).json({ error: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { handle };
