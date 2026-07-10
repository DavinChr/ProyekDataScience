// src/config/helmet.js
const helmet = require('helmet');

module.exports = helmet({
  contentSecurityPolicy: false, // Disabled for Vite/React dev server compatibility
  crossOriginEmbedderPolicy: false,
  xssFilter: true,
  noSniff: true,
  hsts: {
    maxAge: 31536000, // 1 year
    includeSubDomains: true,
    preload: true,
  },
  frameguard: {
    action: 'deny'
  }
});
