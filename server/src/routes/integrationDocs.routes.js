// Rute dokumentasi Swagger UI dan spesifikasi OpenAPI
// Terbuka untuk umum (tidak memerlukan X-API-Key) namun dilindungi docsLimiter secara terisolasi

const express = require('express');
const router = express.Router();
const swaggerUiDist = require('swagger-ui-dist');
const openApiSpec = require('../config/openapi');
const { docsLimiter } = require('../config/rateLimit');

// Terapkan rate limiter KHUSUS untuk endpoint dokumentasi (/openapi.json, /docs, dan static assets)
// Memastikan endpoint data (/sppg, /sekolah, dll) TIDAK terpengaruh kuota docsLimiter
router.use(['/docs', '/openapi.json'], docsLimiter);

// Endpoint spesifikasi OpenAPI format JSON (dilengkapi caching 5 menit)
router.get('/openapi.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.json(openApiSpec);
});

// HTML template mandiri untuk Swagger UI (offline & zero CDN dependency)
const swaggerHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>MBG Bandung — External Integration API Docs</title>
  <link rel="stylesheet" type="text/css" href="/api/v1/integration/docs/swagger-ui.css" />
  <link rel="icon" type="image/png" href="/api/v1/integration/docs/favicon-32x32.png" sizes="32x32" />
  <style>
    html { box-sizing: border-box; overflow-y: scroll; }
    *, *:before, *:after { box-sizing: inherit; }
    body { margin: 0; background: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    .topbar { display: none !important; }
    .swagger-ui .info { margin: 25px 0; }
    .swagger-ui .info .title { color: #0f172a; font-weight: 700; }
    .swagger-ui .btn.authorize { background: #0284c7; color: #fff; border-color: #0284c7; }
    .swagger-ui .btn.authorize svg { fill: #fff; }
  </style>
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="/api/v1/integration/docs/swagger-ui-bundle.js" charset="UTF-8"></script>
  <script src="/api/v1/integration/docs/swagger-ui-standalone-preset.js" charset="UTF-8"></script>
  <script src="/api/v1/integration/docs/swagger-initializer.js" charset="UTF-8"></script>
</body>
</html>`;

// Sajikan script inisialisasi Swagger UI secara eksternal (menghindari pelanggaran inline script CSP)
router.get(['/docs/swagger-initializer.js', '/swagger-initializer.js'], (req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.send(`window.onload = function() {
  window.ui = SwaggerUIBundle({
    url: '/api/v1/integration/openapi.json',
    dom_id: '#swagger-ui',
    deepLinking: true,
    presets: [
      SwaggerUIBundle.presets.apis,
      SwaggerUIStandalonePreset
    ],
    plugins: [
      SwaggerUIBundle.plugins.DownloadUrl
    ],
    layout: 'BaseLayout'
  });
};`);
});

// Redirect root integration path ke /docs
router.get('/', (req, res) => {
  res.redirect(302, `${req.baseUrl}/docs`);
});

// Sajikan HTML dokumentasi di /docs
router.get(['/docs', '/docs/', '/docs/index.html'], (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: https:; connect-src 'self' *; font-src 'self' https://fonts.gstatic.com;"
  );
  res.send(swaggerHtml);
});

// Sajikan aset statis Swagger UI (css, js, icons) dari paket swagger-ui-dist dengan caching 1 jam
router.use('/docs', express.static(swaggerUiDist.getAbsoluteFSPath(), {
  index: false,
  maxAge: '1h',
  etag: true,
}));

module.exports = router;
