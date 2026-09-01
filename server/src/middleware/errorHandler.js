/**
 * @file errorHandler.js
 * @description Wrapper fungsi asinkron (async wrapper) untuk controller rute Express.
 * Berfungsi menangkap exception yang dilempar di dalam controller dan menerjemahkannya ke status HTTP yang sesuai.
 * @module MiddlewareErrorHandler
 */

const NotFoundError = require('../exceptions/NotFoundError');
const ValidationError = require('../exceptions/ValidationError');
const ForbiddenError = require('../exceptions/ForbiddenError');
const UnauthorizedError = require('../exceptions/UnauthorizedError');

/**
 * Membungkus fungsi handler controller asinkron dalam blok try-catch.
 * Menghindari penulisan try-catch berulang pada setiap method controller (prinsip DRY).
 *
 * @function handle
 * @param {Function} fn - Handler fungsi controller Express (req, res, next).
 * @returns {Function} Express middleware wrapper function.
 */
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (err) {
    console.error('[API ERROR]', err.message || err);

    // Pemetaan exception domain ke status code HTTP standar
    if (err instanceof ValidationError) {
      return res.status(400).json({ error: err.message, detail: err.detail });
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

    // Default status 500 jika error tidak tergolong custom domain exception
    res.status(500).json({ error: 'Terjadi kesalahan pada server' });
  }
};

module.exports = { handle };
