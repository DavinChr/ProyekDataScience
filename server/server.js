/**
 * @file server.js
 * @description Titik masuk utama (entry point) aplikasi untuk menjalankan HTTP server Express.
 * Menginisialisasi environment variable, mendaftarkan global process error handler,
 * dan membuka listening port pada antarmuka jaringan 0.0.0.0.
 * @module Server
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '.env') });

const app = require('./app');
const PORT = process.env.PORT || 3001;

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
app.listen(PORT, '0.0.0.0', () => {
  console.log(`MBG Bandung API Server running on http://0.0.0.0:${PORT}`);
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
});


