// server.js — Application entry point (start the HTTP server)
// ─────────────────────────────────────────────────────────────────────────────
const app  = require('./app');
const PORT = process.env.PORT || 3001;

app.listen(PORT, () => {
  console.log(`\n🚀  MBG Bandung API Server v3 (Clean Architecture)`);
  console.log(`    Running on http://localhost:${PORT}`);
  console.log(`    Endpoints utama:`);
  console.log(`    GET  /api/health`);
  console.log(`    GET  /api/sppg`);
  console.log(`    GET  /api/sasaran`);
  console.log(`    GET  /api/relations`);
  console.log(`    GET  /api/stats`);
  console.log(`    GET  /api/kecamatan`);
  console.log(`    GET  /api/kelurahan`);
  console.log(`    GET  /api/pasar`);
  console.log(`    GET  /api/buruan-sae`);
  console.log(`    GET  /api/export/xlsx`);
  console.log(`    POST /api/auth/login`);
  console.log(`    POST /api/seed            ← Dev only`);
  console.log(`    POST /api/import/excel    (RBAC: create)\n`);
});
