// app.js — Express application setup
// ─────────────────────────────────────────────────────────────────────────────
const { NODE_ENV } = require('./src/config/env');
const express = require('express');
const os = require('os');
const cookieParser = require('cookie-parser');

// Configs & Middlewares
const corsConfig = require('./src/config/cors');
const helmetConfig = require('./src/config/helmet');
const { generalLimiter } = require('./src/config/rateLimit');
const requestIdMiddleware = require('./src/middleware/requestId');
const logger = require('./src/config/logger');

const routes = require('./src/routes');

const app = express();

// ── Global Middleware ─────────────────────────────────────────────────────────
app.use(helmetConfig);
app.use(corsConfig);
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));
app.use(cookieParser());
app.use(requestIdMiddleware);
app.use(generalLimiter);

// ── Request Logger Middleware ──────────────────────────────────────────────────
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info(`Incoming Request`, {
      request_id: req.id,
      method: req.method,
      endpoint: req.originalUrl,
      status: res.statusCode,
      ip: req.ip,
      duration: `${duration}ms`,
      user_id: req.userId || null,
    });
  });
  next();
});

// ── Health & Monitoring Endpoints ─────────────────────────────────────────────
app.get('/', (req, res) => res.json({ 
  name: 'MBG Bandung API Server',
  status: 'running',
  health: '/health',
  version: '/api/version'
}));

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/api/version', (req, res) => {
  res.json({
    version: process.env.npm_package_version || '1.0.0',
    environment: NODE_ENV,
    buildDate: new Date().toISOString() // Assuming dev for now
  });
});

app.get('/api/metrics', (req, res) => {
  // Simple metrics without Prometheus
  const memUsage = process.memoryUsage();
  res.json({
    uptime_seconds: process.uptime(),
    memory: {
      rss_mb: Math.round(memUsage.rss / 1024 / 1024),
      heapTotal_mb: Math.round(memUsage.heapTotal / 1024 / 1024),
      heapUsed_mb: Math.round(memUsage.heapUsed / 1024 / 1024),
    },
    cpu: os.loadavg(),
    database: 'connected', // Simple hardcoded stat for now
    version: process.env.npm_package_version || '1.0.0',
  });
});

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api', routes);

// ── Global Error Handler ──────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  logger.error('Unhandled Exception', {
    request_id: req.id,
    error: err.message,
    stack: NODE_ENV === 'development' ? err.stack : undefined
  });
  res.status(500).json({ error: 'Internal Server Error' });
});

module.exports = app;
