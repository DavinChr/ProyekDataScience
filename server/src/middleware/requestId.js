// src/middleware/requestId.js
const { randomUUID } = require('crypto');

/**
 * Middleware untuk inject X-Request-ID ke request dan response headers
 */
function requestIdMiddleware(req, res, next) {
  const reqId = req.headers['x-request-id'] || randomUUID();
  req.id = reqId; // Attach to request object for easy access
  res.setHeader('X-Request-ID', reqId);
  next();
}

module.exports = requestIdMiddleware;
