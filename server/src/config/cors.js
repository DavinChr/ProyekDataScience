// src/config/cors.js
const cors = require('cors');
const { ALLOWED_ORIGINS, NODE_ENV } = require('./env');

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    // Explicit list match or wildcard
    if (ALLOWED_ORIGINS.includes(origin) || ALLOWED_ORIGINS.includes('*')) {
      return callback(null, true);
    }

    // Auto-allow all Cloudflare Pages domains (*.pages.dev)
    if (/^https:\/\/[a-zA-Z0-9-]+\.pages\.dev$/.test(origin)) {
      return callback(null, true);
    }

    // In development mode, auto-allow localhost, 127.0.0.1, and local LAN IP addresses (192.168.x.x, 10.x.x.x, 172.x.x.x)
    if (NODE_ENV === 'development') {
      const isLocalHost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
      const isLocalIP = /^https?:\/\/(192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/.test(origin);
      if (isLocalHost || isLocalIP) {
        return callback(null, true);
      }
    }

    callback(new Error(`Not allowed by CORS: ${origin}`));
  },
  credentials: true, // Allow cookies
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID', 'bypass-tunnel-reminder', 'ngrok-skip-browser-warning']
};

module.exports = cors(corsOptions);

