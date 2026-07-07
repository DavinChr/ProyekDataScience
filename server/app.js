// app.js — Express application setup
// ─────────────────────────────────────────────────────────────────────────────
require('dotenv').config();
const express = require('express');
const cors    = require('cors');

const authRoutes         = require('./src/routes/auth.routes');
const seedRoutes         = require('./src/routes/seed.routes');
const sppgRoutes         = require('./src/routes/sppg.routes');
const sasaranRoutes      = require('./src/routes/sasaran.routes');
const dashboardRoutes    = require('./src/routes/dashboard.routes');
const locationRoutes     = require('./src/routes/location.routes');
const importExportRoutes = require('./src/routes/importExport.routes');

const app = express();

// ── Global Middleware ─────────────────────────────────────────────────────────
app.use(cors({ origin: '*' }));
app.use(express.json());

// ── Health Check ──────────────────────────────────────────────────────────────
app.get('/api/health', (req, res) =>
  res.json({ status: 'ok', time: new Date().toISOString() })
);

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth',   authRoutes);
app.use('/api/seed',   seedRoutes);
app.use('/api/sppg',   sppgRoutes);
app.use('/api/sasaran', sasaranRoutes);
app.use('/api',        dashboardRoutes);    // /api/stats, /api/relations
app.use('/api',        locationRoutes);     // /api/kecamatan, /api/kelurahan, /api/pasar, /api/buruan-sae
app.use('/api',        importExportRoutes); // /api/export/xlsx, /api/import/excel

module.exports = app;
