// middleware/errorHandler.js — Async error wrapper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Wraps an async route handler so uncaught errors are returned as
 * JSON { error: message } with HTTP 500, instead of crashing the process.
 *
 * @param {Function} fn  async (req, res) => void
 * @returns Express-compatible route handler
 */
const handle = (fn) => async (req, res) => {
  try {
    await fn(req, res);
  } catch (err) {
    console.error('[API ERROR]', err.message);
    res.status(500).json({ error: err.message });
  }
};

module.exports = { handle };
