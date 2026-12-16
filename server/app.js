/**
 * @file app.js
 * @description Konfigurasi utama aplikasi Express.js yang mengelola middleware global,
 * pencatatan log request, routing API, dan penanganan error terpusat.
 * @module ServerApp
 */

const { NODE_ENV, RESOLVED_UPLOAD_DIR, RAILWAY_VOLUME_MOUNT_PATH } = require('./src/config/env');
const express = require('express');
const os = require('os');
const path = require('path');
const cookieParser = require('cookie-parser');

const corsConfig = require('./src/config/cors');
const helmetConfig = require('./src/config/helmet');
const { generalLimiter } = require('./src/config/rateLimit');
const requestIdMiddleware = require('./src/middleware/requestId');
const logger = require('./src/config/logger');

const routes = require('./src/routes');
const { requireAdminOnly, requirePasswordSetup } = require('./src/middleware/authenticate');

const app = express();

// Percayai header proxy dari Nginx agar rate limiter menghitung IP asli pengunjung, bukan IP container Nginx
app.set('trust proxy', 1);

/**
 * Registrasi Middleware Keamanan dan Parsing Data
 * Urutan middleware:
 * 1. Helmet untuk header keamanan HTTP dasar.
 * 2. CORS untuk validasi origin sebelum memproses request body.
 * 3. Body parsers untuk payload JSON dan URL-encoded.
 * 4. Cookie parser untuk membaca token refresh atau session cookie.
 * 5. Request ID untuk identifikasi unik setiap transaksi request.
 * 6. Rate limiter untuk membatasi frekuensi request guna mencegah abuse/DDoS.
 */
app.use(helmetConfig);
app.use(corsConfig);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ limit: '5mb', extended: true }));
app.use(cookieParser());
app.use(requestIdMiddleware);

// Sajikan folder gambar publik (logo Kota Bandung, DKPP, dll.)
app.use('/images', express.static(path.join(__dirname, '../public/images')));

// Pemetaan MIME type eksplisit untuk media laporan agar kompatibel dengan X-Content-Type-Options: nosniff
const MEDIA_CONTENT_TYPES = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.mp4': 'video/mp4',
  '.m4v': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
  '.ogv': 'video/ogg',
  '.ogg': 'video/ogg',
};

const resolvedUploadsDir = RESOLVED_UPLOAD_DIR;
const defaultUploadsDir = path.join(__dirname, 'uploads');
const legacyStorageUploadsDir = path.join(__dirname, 'storage/uploads');

const staticMediaOptions = {
  maxAge: '7d',
  acceptRanges: true,
  fallthrough: true,
  setHeaders: (res, filePath) => {
    const ext = path.extname(filePath).toLowerCase();
    if (MEDIA_CONTENT_TYPES[ext]) {
      res.setHeader('Content-Type', MEDIA_CONTENT_TYPES[ext]);
    }
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Accept-Ranges', 'bytes');
  },
};

// Sajikan folder upload media (foto menu, video alur proses SPPG) dengan dukungan Range streaming & CORS
app.use('/uploads', (req, res, next) => {
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Range, Content-Type, Accept, Origin');
  res.setHeader('Access-Control-Expose-Headers', 'Content-Range, Accept-Ranges, Content-Length, Content-Type');
  res.setHeader('Accept-Ranges', 'bytes');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
}, express.static(resolvedUploadsDir, staticMediaOptions));

if (resolvedUploadsDir !== defaultUploadsDir) {
  app.use('/uploads', express.static(defaultUploadsDir, staticMediaOptions));
}
app.use('/uploads', express.static(legacyStorageUploadsDir, staticMediaOptions));

// Fallback jika berkas media pada /uploads/ tidak ditemukan di server / telah kedaluwarsa
app.use('/uploads', (req, res) => {
  res.status(404).json({
    error: 'Media Not Found',
    message: `Berkas media '${path.basename(req.path)}' tidak ditemukan pada server atau telah kedaluwarsa.`
  });
});

app.use(generalLimiter);

/**
 * Middleware untuk mencatat waktu eksekusi dan metadata setiap HTTP request.
 * Event 'finish' dipasang pada response stream agar pencatatan log dilakukan
 * setelah response selesai dikirimkan ke client, sehingga durasi total dapat dihitung akurat.
 *
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi callback middleware selanjutnya.
 */
app.use((req, res, next) => {
  const start = Date.now();

  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info('Incoming Request', {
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

/**
 * Endpoint informasi dasar status server.
 * Digunakan untuk probe sederhana pada load balancer atau pengecekan awal server.
 *
 * @route GET /
 * @returns {object} JSON status operasional server dan daftar rute utilitas.
 */
app.get('/', (req, res) => res.json({ 
  name: 'MBG Bandung API Server',
  status: 'running',
  health: '/health',
  version: '/api/version'
}));

/**
 * Endpoint health check aplikasi.
 * Digunakan oleh container orchestrator (seperti Kubernetes/Docker) atau cloud provider
 * untuk memantau apakah instance server masih responsif (liveness probe).
 *
 * @route GET /health
 * @returns {object} Status kesehatan server { status: 'ok' }.
 */
app.get('/health', (req, res) => res.json({ status: 'ok' }));

/**
 * Endpoint informasi versi dan rilis aplikasi.
 * Memberikan informasi versi package yang sedang aktif (hanya untuk Admin terotentikasi).
 *
 * @route GET /api/version
 * @returns {object} Metadata versi aplikasi dan waktu build.
 */
app.get('/api/version', requireAdminOnly, requirePasswordSetup, (req, res) => {
  res.json({
    version: process.env.npm_package_version || '1.0.0',
    buildDate: new Date().toISOString()
  });
});

/**
 * Endpoint pemantauan metrik server sederhana.
 * Mengumpulkan data pemakaian memori proses Node.js, beban CPU, dan uptime server.
 *
 * @route GET /api/metrics
 * @returns {object} Data metrik memori (RSS, Heap), CPU load average, dan uptime proses.
 */
app.get('/api/metrics', requireAdminOnly, requirePasswordSetup, (req, res) => {
  const memUsage = process.memoryUsage();
  res.json({
    uptime_seconds: process.uptime(),
    memory: {
      rss_mb: Math.round(memUsage.rss / 1024 / 1024),
      heapTotal_mb: Math.round(memUsage.heapTotal / 1024 / 1024),
      heapUsed_mb: Math.round(memUsage.heapUsed / 1024 / 1024),
    },
    cpu: os.loadavg(),
    database: 'connected',
    storage: {
      railway_persistent_volume: Boolean(RAILWAY_VOLUME_MOUNT_PATH),
    },
    version: process.env.npm_package_version || '1.0.0',
  });
});

// Izinkan POST + header X-HTTP-Method-Override agar mutasi PUT/DELETE/PATCH tetap berjalan di balik firewall/WAF ketat
app.use('/api', (req, res, next) => {
  if (req.method === 'POST') {
    const override = String(req.headers['x-http-method-override'] || '').toUpperCase();
    if (override === 'PUT' || override === 'DELETE' || override === 'PATCH') {
      req.method = override;
    }
  }
  next();
});

// Registrasi seluruh rute fungsional domain aplikasi di bawah prefix /api
app.use('/api', routes);

/**
 * Middleware Penanganan 404 (Route Not Found)
 * Menangkap seluruh request yang tidak cocok dengan definisi rute sebelumnya.
 */
app.use((req, res, next) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Rute ${req.method} ${req.originalUrl} tidak ditemukan pada server.`
  });
});

/**
 * Global Centralized Error Handler
 * Menangkap seluruh error yang diteruskan melalui next(err) dari middleware atau rute.
 * Mencegah kebocoran stack trace error internal pada environment produksi (mencegah information disclosure).
 *
 * @param {Error|object} err - Objek error yang ditangkap.
 * @param {import('express').Request} req - Objek request Express.
 * @param {import('express').Response} res - Objek response Express.
 * @param {import('express').NextFunction} next - Fungsi next Express.
 * @returns {void}
 */
app.use((err, req, res, next) => {
  const statusCode = err.status || err.statusCode || 500;
  const message = statusCode === 500 && NODE_ENV === 'production' 
    ? 'Internal Server Error' 
    : (err.message || 'Terjadi kesalahan pada server');

  logger.error('Unhandled Exception', {
    request_id: req.id,
    error: err.message,
    status: statusCode,
    stack: NODE_ENV === 'development' ? err.stack : undefined
  });

  res.status(statusCode).json({
    error: message,
    ...(NODE_ENV === 'development' && { detail: err.detail, stack: err.stack })
  });
});

module.exports = app;
