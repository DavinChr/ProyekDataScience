/**
 * @file server.js
 * @description Titik masuk utama (entry point) aplikasi untuk menjalankan HTTP server Express.
 * Menginisialisasi environment variable, mendaftarkan global process error handler,
 * dan membuka listening port pada antarmuka jaringan 0.0.0.0.
 * @module Server
 */

require('dotenv').config({ path: require('path').resolve(__dirname, '.env') });

const fs = require('fs');
const path = require('path');
const app = require('./app');
const { RESOLVED_UPLOAD_DIR, RAILWAY_VOLUME_MOUNT_PATH } = require('./src/config/env');
const PORT = process.env.PORT || 3001;

/**
 * Inisialisasi direktori penyimpanan media permanen (foto & video laporan SPPG)
 * dan verifikasi status volume persisten saat berjalan di Railway.
 */
function ensurePersistentMediaStorage() {
  const sppgMediaDir = path.join(RESOLVED_UPLOAD_DIR, 'sppg');
  try {
    fs.mkdirSync(sppgMediaDir, { recursive: true });
    fs.accessSync(sppgMediaDir, fs.constants.W_OK);
  } catch (err) {
    console.error(`[STORAGE ERROR] Direktori upload '${sppgMediaDir}' tidak dapat ditulis:`, err.message);
  }

  if (RAILWAY_VOLUME_MOUNT_PATH) {
    console.log(`[STORAGE] Railway Persistent Volume aktif -> ${sppgMediaDir}`);
  } else if (process.env.RAILWAY_ENVIRONMENT || process.env.RAILWAY_PROJECT_ID) {
    console.warn(
      `[STORAGE WARNING] Berjalan di Railway TANPA Railway Volume (RAILWAY_VOLUME_MOUNT_PATH kosong). ` +
      `Berkas pada '${sppgMediaDir}' akan hilang saat rebuild/redeploy! ` +
      `Pasang Railway Volume (Mount Path: /data) di Railway Dashboard.`
    );
  } else {
    console.log(`[STORAGE] Direktori media upload: ${sppgMediaDir}`);
  }
}

/**
 * Handler penanganan error tak tertangani pada level proses (Uncaught Exception).
 * Berfungsi mencegah server berada dalam state memory yang tidak konsisten akibat error sinkron.
 * Proses dipaksa berhenti dengan exit code 1 agar orchestrator (Docker/Railway) dapat merestart container secara bersih.
 */
process.on('uncaughtException', (err) => {
  console.error('Uncaught Exception:', err.message);
  console.error(err.stack);
  process.exit(1);
});

/**
 * Handler penanganan Promise yang ditolak tanpa catch block (Unhandled Rejection).
 * Memastikan tidak ada background async operation yang gagal tanpa tercatat pada log monitoring.
 */
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason);
  process.exit(1);
});

/**
 * Menjalankan server HTTP Express.
 * Mendengarkan koneksi pada host 0.0.0.0 agar dapat diakses dari dalam container Docker maupun jaringan luar.
 */
ensurePersistentMediaStorage();

app.listen(PORT, '0.0.0.0', () => {
  console.log(`MBG Bandung API Server running on http://0.0.0.0:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});
