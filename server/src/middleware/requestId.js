// src/middleware/requestId.js
const { v4: uuidv4 } = require('uuid');

/**
 * Middleware untuk inject X-Request-ID ke request dan response headers
 */
function requestIdMiddleware(req, res, next) {
  const reqId = req.headers['x-request-id'] || uuidv4();
  req.id = reqId; // Attach to request object for easy access
  res.setHeader('X-Request-ID', reqId);
  next();
}

module.exports = requestIdMiddleware;
