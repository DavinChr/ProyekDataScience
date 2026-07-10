// server.js — Application entry point (start the HTTP server)
// ─────────────────────────────────────────────────────────────────────────────
require('dotenv').config();

const app  = require('./app');
const PORT = process.env.PORT || 3001;

// ── Catch unhandled errors so Railway can log and restart ──────────────────
process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err.message);
  console.error(err.stack);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error('❌ Unhandled Rejection:', reason);
  process.exit(1);
});

// ── Start server ───────────────────────────────────────────────────────────
app.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🚀  MBG Bandung API Server`);
  console.log(`    Running on http://0.0.0.0:${PORT}`);
  console.log(`    NODE_ENV: ${process.env.NODE_ENV || 'development'}`);
  console.log(`    DB: ${process.env.DATABASE_URL ? '✅ DATABASE_URL set' : '⚠️  No DATABASE_URL'}`);
  console.log(`    Endpoints utama:`);
  console.log(`    GET  /health`);
  console.log(`    GET  /api/sppg`);
  console.log(`    GET  /api/sasaran`);
  console.log(`    POST /api/auth/login\n`);
});

