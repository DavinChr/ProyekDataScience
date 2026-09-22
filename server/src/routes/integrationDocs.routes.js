// Rute dokumentasi Swagger UI dan spesifikasi OpenAPI
// Terbuka untuk umum (tidak memerlukan X-API-Key) namun dilindungi docsLimiter secara terisolasi

const express = require('express');
const router = express.Router();
const swaggerUiDist = require('swagger-ui-dist');
const openApiSpec = require('../config/openapi');
const { docsLimiter } = require('../config/rateLimit');
const path = require('path');
const fs = require('fs');

// Terapkan rate limiter KHUSUS untuk endpoint dokumentasi (/openapi.json, /docs, dan static assets)
router.use(['/docs', '/openapi.json'], docsLimiter);

// Endpoint spesifikasi OpenAPI format JSON (anti-cache agar selalu sinkron)
router.get('/openapi.json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.json(openApiSpec);
});

// Muat logo Kota Bandung dan DKPP sebagai base64 agar selalu tampil 100% mandiri bebas 404
const bandungPath = path.resolve(__dirname, '../../../public/images/KotaBandung.png');
const dkppPath = path.resolve(__dirname, '../../../public/images/DKPP.png');

const bandungLogoBase64 = fs.existsSync(bandungPath)
  ? `data:image/png;base64,${fs.readFileSync(bandungPath).toString('base64')}`
  : '/images/KotaBandung.png';

const dkppLogoBase64 = fs.existsSync(dkppPath)
  ? `data:image/png;base64,${fs.readFileSync(dkppPath).toString('base64')}`
  : '/images/DKPP.png';

// HTML template mandiri untuk Swagger UI (offline & zero CDN dependency)
// Desain selaras dengan Header resmi website SKB GEO MBG Kota Bandung & skema warna kode yang teduh (tanpa warna ungu mencolok)
const swaggerHtml = `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Dokumentasi API — SKB GEO MBG Kota Bandung</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,700&family=Poppins:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,400;1,600&family=JetBrains+Mono:wght@400;500;600&display=swap" rel="stylesheet">
  <link rel="stylesheet" type="text/css" href="/api/v1/integration/docs/swagger-ui.css" />
  <link rel="icon" type="image/png" href="/images/DKPP.png" />
  <style>
    :root {
      --color-brand-navy: #071E49;
      --color-brand-gold: #D1B06C;
      --color-brand-blue: #0284c7;
      --color-slate-50: #F4F8FB;
      --color-slate-100: #eef2f6;
      --color-slate-200: #e2e8f0;
      --color-slate-300: #cbd5e1;
      --color-slate-700: #334155;
      --color-slate-800: #1e293b;
      --color-slate-900: #0f172a;
    }

    html { box-sizing: border-box; scroll-behavior: smooth; }
    *, *:before, *:after { box-sizing: inherit; }

    body {
      margin: 0;
      background: var(--color-slate-50);
      color: var(--color-slate-900);
      font-family: 'Poppins', -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
      -moz-osx-font-smoothing: grayscale;
    }

    /* ============================================================
       HEADER NAVIGASI PERSIS HEADER RESMI WEBSITE (Header.jsx)
       ============================================================ */
    .navbar-header {
      position: sticky;
      top: 0;
      width: 100%;
      z-index: 1000;
      background: rgba(7, 30, 73, 0.95);
      -webkit-backdrop-filter: blur(40px) saturate(180%);
      backdrop-filter: blur(40px) saturate(180%);
      border-bottom: 1px solid rgba(255, 255, 255, 0.1);
      box-shadow: 0 4px 20px rgba(7, 30, 73, 0.2);
    }

    .navbar-container {
      max-width: 1280px;
      margin: 0 auto;
      padding: 12px 24px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
    }

    /* Bagian Kiri: Identitas Logo Resmi Kota Bandung & DKPP persis Header.jsx */
    .brand-link {
      display: flex;
      align-items: center;
      gap: 12px;
      text-decoration: none;
      transition: transform 150ms ease;
    }
    .brand-link:hover .brand-logo {
      transform: scale(1.05);
    }
    .brand-link:hover .brand-title {
      color: var(--color-brand-gold);
    }

    .brand-logo {
      width: 44px;
      height: 44px;
      object-fit: contain;
      filter: drop-shadow(0 2px 4px rgba(0,0,0,0.3));
      transition: transform 200ms ease;
    }

    .brand-logo-dkpp {
      height: 32px;
      width: auto;
      object-fit: contain;
      background: rgba(255, 255, 255, 0.95);
      padding: 2px 6px;
      border-radius: 6px;
      box-shadow: 0 2px 4px rgba(0,0,0,0.15);
    }

    .brand-text {
      display: flex;
      flex-direction: column;
      text-align: left;
      margin-left: 2px;
    }

    .brand-title {
      font-family: 'Playfair Display', Georgia, serif;
      font-size: 19px;
      font-weight: 900;
      letter-spacing: 0.04em;
      line-height: 1.15;
      color: #ffffff;
      transition: color 200ms ease;
    }

    .brand-subtitle {
      font-family: 'Poppins', sans-serif;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.18em;
      color: var(--color-brand-gold);
      opacity: 0.95;
    }

    /* Bagian Tengah: Menu Navigasi persis website */
    .nav-links {
      display: flex;
      align-items: center;
      gap: 24px;
    }

    .nav-link {
      color: rgba(255, 255, 255, 0.75);
      text-decoration: none;
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      transition: color 150ms ease, transform 150ms ease;
      position: relative;
      padding: 4px 0;
    }

    .nav-link:hover {
      color: var(--color-brand-gold);
      transform: translateY(-1px);
    }

    .nav-link.active {
      color: var(--color-brand-gold);
    }
    .nav-link.active::after {
      content: '';
      position: absolute;
      bottom: -3px;
      left: 0;
      width: 100%;
      height: 2px;
      background: var(--color-brand-gold);
      border-radius: 2px;
    }

    /* Bagian Kanan: Tombol Admin & Kembali */
    .header-right {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .btn-admin {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 7px 18px;
      border-radius: 9999px;
      background: #071E49;
      border: 1px solid rgba(209, 176, 108, 0.5);
      color: #ffffff;
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      text-decoration: none;
      transition: all 150ms ease;
    }
    .btn-admin:hover {
      background: #0c2b64;
      border-color: var(--color-brand-gold);
      color: var(--color-brand-gold);
      transform: translateY(-1px);
    }
    .btn-admin:active {
      transform: scale(0.97);
    }

    .admin-arrow {
      width: 12px;
      height: 12px;
    }

    .btn-back {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      padding: 7px 15px;
      border-radius: 9999px;
      background: rgba(255, 255, 255, 0.1);
      border: 1px solid rgba(255, 255, 255, 0.2);
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      text-decoration: none;
      transition: all 150ms ease;
    }
    .btn-back:hover {
      background: rgba(255, 255, 255, 0.2);
      border-color: rgba(255, 255, 255, 0.3);
    }
    .btn-back:active {
      transform: scale(0.97);
    }

    @media (max-width: 980px) {
      .nav-links { display: none; }
    }
    @media (max-width: 640px) {
      .navbar-container { padding: 10px 16px; }
      .brand-logo-dkpp { display: none; }
      .brand-logo { width: 36px; height: 36px; }
      .brand-title { font-size: 16px; }
      .brand-subtitle { font-size: 9.5px; }
      .btn-admin { display: none; }
    }

    /* ============================================================
       SWAGGER UI CONTAINER & BASE TYPOGRAPHY
       ============================================================ */
    .topbar { display: none !important; }

    .swagger-ui {
      max-width: 1180px;
      margin: 0 auto;
      padding: 24px 24px 60px;
    }

    .swagger-ui .info {
      margin: 16px 0 32px;
      padding: 32px 36px;
      background: #ffffff;
      border-radius: 20px;
      border: 1px solid var(--color-slate-200);
      box-shadow: 0 4px 24px -2px rgba(7, 30, 73, 0.05);
    }

    /* Judul API & Badge Versi Rapi Sejajar (Bukan Kotak Hitam Melayang) */
    .swagger-ui .info .title {
      color: var(--color-brand-navy);
      font-family: 'Poppins', -apple-system, sans-serif;
      font-size: 24px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin-bottom: 6px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      line-height: 1.3;
    }

    /* Reset total badge versi agar tidak mewarisi style blok kode <pre> */
    .swagger-ui .info .title small,
    .swagger-ui .info .title small pre,
    .swagger-ui .info .title small .version-stamp,
    .swagger-ui .info .title small .version {
      position: static !important;
      vertical-align: middle !important;
      margin: 0 !important;
      padding: 0 !important;
      background: transparent !important;
      border: none !important;
      box-shadow: none !important;
      display: inline-flex !important;
      align-items: center !important;
      overflow: visible !important;
    }

    .swagger-ui .info .title small {
      gap: 8px !important;
      margin-left: 6px !important;
    }

    /* Badge Versi 1.0.0 (Pill Slate/Navy yang elegan) */
    .swagger-ui .info .title small pre.version {
      background: #eef2f6 !important;
      color: #071E49 !important;
      border: 1px solid #cbd5e1 !important;
      border-radius: 9999px !important;
      padding: 3px 10px !important;
      font-family: 'JetBrains Mono', monospace !important;
      font-size: 11px !important;
      font-weight: 700 !important;
      letter-spacing: 0.02em !important;
      line-height: 1.3 !important;
      box-shadow: 0 1px 2px rgba(7, 30, 73, 0.04) !important;
    }

    /* Badge OAS 3.0 (Pill Soft Mint/Emerald yang teduh, BUKAN HIJAU NEON) */
    .swagger-ui .info .title small .version-stamp {
      background: transparent !important;
      border: none !important;
      padding: 0 !important;
      margin: 0 !important;
    }

    .swagger-ui .info .title small .version-stamp pre.version {
      background: #ecfdf5 !important;
      color: #047857 !important;
      border: 1px solid #a7f3d0 !important;
      border-radius: 9999px !important;
      padding: 3px 10px !important;
      font-family: 'JetBrains Mono', monospace !important;
      font-size: 11px !important;
      font-weight: 700 !important;
      letter-spacing: 0.02em !important;
      line-height: 1.3 !important;
      box-shadow: 0 1px 2px rgba(4, 120, 87, 0.06) !important;
    }

    /* Link URL spesifikasi OpenAPI di bawah judul */
    .swagger-ui .info .base-url,
    .swagger-ui .info a.link[href*="openapi.json"],
    .swagger-ui .info a[href*="openapi.json"] {
      display: inline-flex !important;
      align-items: center !important;
      gap: 6px !important;
      font-family: 'JetBrains Mono', monospace !important;
      font-size: 12px !important;
      font-weight: 500 !important;
      color: #0284c7 !important;
      text-decoration: none !important;
      background: #f0f9ff !important;
      padding: 4px 12px !important;
      border-radius: 8px !important;
      border: 1px solid #bae6fd !important;
      margin: 4px 0 16px !important;
      transition: all 150ms ease !important;
      width: fit-content !important;
    }
    .swagger-ui .info a.link[href*="openapi.json"]:hover,
    .swagger-ui .info a[href*="openapi.json"]:hover {
      background: #e0f2fe !important;
      border-color: #7dd3fc !important;
      color: #0369a1 !important;
    }

    .swagger-ui .info .description {
      font-size: 14px;
      line-height: 1.7;
      color: var(--color-slate-700);
    }

    .swagger-ui .info .description h3 {
      color: var(--color-brand-navy);
      font-size: 16px;
      font-weight: 700;
      margin-top: 28px;
      margin-bottom: 10px;
    }

    .swagger-ui .info .description hr {
      border: none;
      border-top: 1px solid var(--color-slate-200);
      margin: 24px 0;
    }

    /* Tabel Bersih & Rapi */
    .swagger-ui .info .description table {
      width: 100%;
      border-collapse: separate;
      border-spacing: 0;
      margin: 16px 0;
      border-radius: 10px;
      overflow: hidden;
      border: 1px solid var(--color-slate-200);
      font-size: 13px;
    }

    .swagger-ui .info .description th {
      background: var(--color-slate-100);
      color: var(--color-brand-navy);
      font-weight: 700;
      text-align: left;
      padding: 10px 14px;
      border-bottom: 1px solid var(--color-slate-200);
    }

    .swagger-ui .info .description td {
      padding: 10px 14px;
      border-bottom: 1px solid var(--color-slate-100);
      color: var(--color-slate-700);
    }

    .swagger-ui .info .description tr:last-child td {
      border-bottom: none;
    }

    /* ============================================================
       ELIMINASI TOTAL WARNA UNGU (#9012fe, #55a, #b68ae1)
       SEMUA KODE MENGGUNAKAN WARNA TEKNIS YANG SEJUK & NYAMAN DI MATA
       ============================================================ */

    /* 1. KODE INLINE (:not(pre) > code) - Latar abu-abu terang dengan teks Navy pekat */
    .swagger-ui code,
    .swagger-ui .markdown code,
    .swagger-ui .renderedMarkdown code,
    .swagger-ui p code,
    .swagger-ui li code,
    .swagger-ui td code,
    .swagger-ui span code,
    .swagger-ui a code {
      background: #eef2f6 !important;
      color: #071E49 !important; /* Navy pekat, sangat nyaman & kontras */
      border: 1px solid #cbd5e1 !important;
      border-radius: 5px !important;
      font-family: 'JetBrains Mono', Consolas, Monaco, monospace !important;
      font-size: 12.5px !important;
      font-weight: 600 !important;
      padding: 2px 6px !important;
      text-shadow: none !important;
    }

    /* 2. BLOK KODE BESAR (pre dan code di dalamnya: cURL, JS, Python, JSON) */
    /* Menimpa semua aturan .renderedMarkdown code agar teks di dalam <pre> TIDAK PERNAH UNGU */
    .swagger-ui pre,
    .swagger-ui .renderedMarkdown pre,
    .swagger-ui .markdown pre,
    .swagger-ui .highlight-code pre,
    .swagger-ui .info .description pre,
    .swagger-ui .example__code {
      background: #081326 !important; /* Latar Dark Navy teduh khas dashboard */
      color: #e2e8f0 !important;      /* Teks putih gading lembut, BUKAN UNGU */
      border: 1px solid rgba(255, 255, 255, 0.12) !important;
      border-radius: 12px !important;
      padding: 18px 20px !important;
      font-family: 'JetBrains Mono', Consolas, Monaco, monospace !important;
      font-size: 13px !important;
      line-height: 1.65 !important;
      overflow-x: auto !important;
      box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.3) !important;
    }

    /* Target spesifik code di dalam pre */
    .swagger-ui pre code,
    .swagger-ui .renderedMarkdown pre code,
    .swagger-ui .markdown pre code,
    .swagger-ui .highlight-code pre code,
    .swagger-ui pre.microlight code {
      background: transparent !important;
      color: #38bdf8 !important; /* Warna Cyan / Sky-blue sejuk (BUKAN UNGU) */
      border: none !important;
      padding: 0 !important;
      font-family: 'JetBrains Mono', Consolas, Monaco, monospace !important;
      font-size: 13px !important;
      font-weight: 400 !important;
      text-shadow: none !important;
    }

    /* Pastikan SEMUA elemen anak di dalam blok pre mewarisi warna sejuk, TIDAK ADA UNGU SAMA SEKALI */
    .swagger-ui .renderedMarkdown pre *,
    .swagger-ui .markdown pre *,
    .swagger-ui pre code *,
    .swagger-ui .highlight-code pre * {
      color: inherit;
    }

    /* Token warna lembut untuk syntax highlight di dalam pre */
    .swagger-ui pre .hljs-string,
    .swagger-ui pre span.token-string {
      color: #7dd3fc !important; /* Soft Sky Blue */
    }
    .swagger-ui pre .hljs-attr,
    .swagger-ui pre .hljs-attribute {
      color: #a5f3fc !important; /* Soft Aqua */
    }
    .swagger-ui pre .hljs-keyword {
      color: #38bdf8 !important; /* Cyan */
      font-weight: 600 !important;
    }
    .swagger-ui pre .hljs-number {
      color: #fde047 !important; /* Soft Amber */
    }
    .swagger-ui pre .hljs-literal,
    .swagger-ui pre .hljs-boolean {
      color: #86efac !important; /* Soft Green */
    }
    .swagger-ui pre .hljs-comment {
      color: #64748b !important; /* Slate Muted */
      font-style: italic !important;
    }

    /* 3. TIPE DATA SKEMA/MODEL (default Swagger UI: ungu #55a / #b68ae1) */
    .swagger-ui .prop-type,
    .swagger-ui .model .prop-type,
    .swagger-ui .parameter__type,
    .swagger-ui .parameter__extension {
      color: #0284c7 !important; /* Biru bersih profesional, 0% UNGU */
      font-family: 'JetBrains Mono', Consolas, Monaco, monospace !important;
      font-weight: 600 !important;
    }

    .swagger-ui .prop-format {
      color: #64748b !important;
      font-style: italic !important;
    }

    /* ============================================================
       OPERATION BLOCKS & TOMBOL SWAGGER UI
       ============================================================ */
    .swagger-ui .btn.authorize {
      background: var(--color-brand-navy);
      color: #ffffff;
      border: 1px solid var(--color-brand-gold);
      border-radius: 8px;
      padding: 8px 18px;
      font-weight: 600;
      font-size: 13px;
      box-shadow: 0 2px 6px rgba(7, 30, 73, 0.15);
      transition: all 150ms ease;
    }
    .swagger-ui .btn.authorize:hover {
      background: #0d2a61;
      border-color: #e2c486;
    }
    .swagger-ui .btn.authorize:active {
      transform: scale(0.97);
    }
    .swagger-ui .btn.authorize svg {
      fill: #ffffff;
    }

    .swagger-ui .opblock {
      border-radius: 12px;
      box-shadow: none;
      margin: 0 0 14px;
      border: 1px solid var(--color-slate-200);
      background: #ffffff;
      transition: border-color 150ms ease;
    }
    .swagger-ui .opblock:hover {
      border-color: var(--color-slate-300);
    }
    .swagger-ui .opblock.opblock-get {
      border-left: 4px solid var(--color-brand-blue);
      background: #ffffff;
    }
    .swagger-ui .opblock.opblock-get .opblock-summary-method {
      background: var(--color-brand-blue);
      border-radius: 6px;
      font-weight: 700;
      font-size: 12px;
      min-width: 60px;
    }
    .swagger-ui .opblock .opblock-summary-path {
      font-family: 'JetBrains Mono', monospace;
      font-size: 13.5px;
      font-weight: 600;
      color: var(--color-slate-900);
    }

    .swagger-ui .btn.execute {
      background: var(--color-brand-blue);
      border-color: var(--color-brand-blue);
      color: #ffffff;
      border-radius: 8px;
      font-weight: 600;
      transition: all 120ms ease;
    }
    .swagger-ui .btn.execute:active {
      transform: scale(0.97);
    }

    .swagger-ui .btn.try-out__btn {
      border-radius: 8px;
      font-weight: 600;
      transition: all 120ms ease;
    }
    .swagger-ui .btn.try-out__btn:active {
      transform: scale(0.97);
    }

    .swagger-ui .dialog-ux .modal-ux {
      border-radius: 16px;
      border: 1px solid var(--color-slate-200);
      box-shadow: 0 20px 40px -8px rgba(7, 30, 73, 0.2);
    }
    .swagger-ui .dialog-ux .modal-ux-header {
      border-bottom: 1px solid var(--color-slate-200);
      padding: 18px 24px;
    }
    .swagger-ui .dialog-ux .modal-ux-header h3 {
      color: var(--color-brand-navy);
      font-weight: 700;
    }

    /* ============================================================
       PERAPIHAN RESPONSES, PARAMETERS, MEDIA TYPE & CODE EXAMPLES
       ============================================================ */

    /* 1. TABEL RESPONSES BERSIH & RAPI */
    .swagger-ui .responses-wrapper {
      padding: 12px 0 !important;
    }
    .swagger-ui table.responses-table {
      width: 100% !important;
      border-collapse: separate !important;
      border-spacing: 0 !important;
      margin-top: 10px !important;
    }
    .swagger-ui .responses-table thead tr th,
    .swagger-ui tr.responses-header td {
      font-family: 'Poppins', sans-serif !important;
      font-size: 11.5px !important;
      font-weight: 700 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.05em !important;
      color: #64748b !important;
      border-bottom: 2px solid #e2e8f0 !important;
      padding: 10px 14px !important;
    }

    /* Sembunyikan kolom "Links" yang hanya berisi "No links" agar tabel tidak penuh sesak */
    .swagger-ui .responses-table .response-col_links,
    .swagger-ui .responses-table .col_header.response-col_links,
    .swagger-ui td.response-col_links,
    .swagger-ui th.response-col_links {
      display: none !important;
    }

    /* Baris Respons & Status Code Badge */
    .swagger-ui tr.response {
      border-bottom: 1px solid #f1f5f9 !important;
    }
    .swagger-ui td.response-col_status {
      padding: 16px 14px !important;
      vertical-align: top !important;
      width: 90px !important;
      font-family: 'JetBrains Mono', monospace !important;
      font-size: 13.5px !important;
      font-weight: 700 !important;
    }

    /* Indikator Status 200 (Success): Hijau Emerald dengan titik status */
    .swagger-ui tr.response[data-code="200"] td.response-col_status,
    .swagger-ui tr.response[data-code^="2"] td.response-col_status {
      color: #047857 !important;
    }
    .swagger-ui tr.response[data-code="200"] td.response-col_status:before,
    .swagger-ui tr.response[data-code^="2"] td.response-col_status:before {
      content: "● ";
      font-size: 10px;
      color: #10b981;
    }

    /* Indikator Status 4xx (Client Error): Amber / Oranye Lembut */
    .swagger-ui tr.response[data-code^="4"] td.response-col_status {
      color: #b45309 !important;
    }
    .swagger-ui tr.response[data-code^="4"] td.response-col_status:before {
      content: "● ";
      font-size: 10px;
      color: #f59e0b;
    }

    /* Indikator Status 5xx (Server Error): Rose / Merah Lembut */
    .swagger-ui tr.response[data-code^="5"] td.response-col_status {
      color: #b91c1c !important;
    }
    .swagger-ui tr.response[data-code^="5"] td.response-col_status:before {
      content: "● ";
      font-size: 10px;
      color: #ef4444;
    }

    .swagger-ui td.response-col_description {
      padding: 16px 14px !important;
      vertical-align: top !important;
    }
    .swagger-ui td.response-col_description .markdown p,
    .swagger-ui td.response-col_description .response-col_description__inner div.markdown p {
      font-size: 13.5px !important;
      font-weight: 600 !important;
      color: #0f172a !important;
      margin: 0 0 10px 0 !important;
    }

    /* 2. MEDIA TYPE DROPDOWN RAPI (Eliminasi border hijau kasar & teks hijau) */
    .swagger-ui .response-control-media-type {
      margin: 12px 0 8px !important;
    }
    .swagger-ui .response-control-media-type label {
      display: flex !important;
      flex-direction: column !important;
      align-items: flex-start !important;
      gap: 4px !important;
      margin-bottom: 2px !important;
    }
    .swagger-ui .response-control-media-type label span.response-control-media-type__accept-message {
      font-family: 'Poppins', sans-serif !important;
      font-size: 11px !important;
      font-weight: 700 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.05em !important;
      color: #64748b !important;
      margin: 0 !important;
    }

    /* Dropdown Elegan Standar Apple */
    .swagger-ui .opblock.opblock-get select,
    .swagger-ui .response-control-media-type select,
    .swagger-ui select.content-type,
    .swagger-ui select {
      background: #ffffff !important;
      border: 1px solid #cbd5e1 !important;
      border-radius: 8px !important;
      padding: 6px 30px 6px 12px !important;
      font-family: 'JetBrains Mono', monospace !important;
      font-size: 12.5px !important;
      font-weight: 500 !important;
      color: #0f172a !important;
      box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04) !important;
      outline: none !important;
      cursor: pointer !important;
      transition: all 150ms ease !important;
    }
    .swagger-ui select:hover {
      border-color: #94a3b8 !important;
    }
    .swagger-ui select:focus {
      border-color: #0284c7 !important;
      box-shadow: 0 0 0 3px rgba(2, 132, 199, 0.15) !important;
    }

    /* Teks Bantuan "Controls Accept header." Dibuat Lembut & Rapi (Bukan Hijau Terang) */
    .swagger-ui .opblock.opblock-get .response-control-media-type__accept-message,
    .swagger-ui .response-control-media-type__accept-message,
    .swagger-ui .response-control-media-type__accept-message * {
      color: #64748b !important;
      font-size: 11.5px !important;
    }
    .swagger-ui .response-control-media-type__accept-message small.header-name,
    .swagger-ui .response-control-media-type__accept-message code {
      background: #eef2f6 !important;
      color: #071E49 !important;
      border: 1px solid #cbd5e1 !important;
      border-radius: 4px !important;
      padding: 1px 6px !important;
      font-family: 'JetBrains Mono', monospace !important;
      font-weight: 600 !important;
      font-style: normal !important;
      display: inline-block !important;
    }

    /* 3. SEGMENTED CONTROL TABS: Example Value | Schema (Desain Tab Modern Apple) */
    .swagger-ui ul.tab {
      display: inline-flex !important;
      align-items: center !important;
      background: #f1f5f9 !important;
      padding: 3px !important;
      border-radius: 8px !important;
      border: 1px solid #e2e8f0 !important;
      margin: 10px 0 12px !important;
      list-style: none !important;
      gap: 3px !important;
    }
    .swagger-ui ul.tab li.tabitem {
      padding: 0 !important;
      margin: 0 !important;
    }
    .swagger-ui ul.tab li.tabitem:not(:last-child):after {
      display: none !important; /* Hilangkan garis pipa tebal '|' */
    }
    .swagger-ui ul.tab li.tabitem .tablinks,
    .swagger-ui ul.tab li.tabitem button.tablinks {
      background: transparent !important;
      border: none !important;
      border-radius: 6px !important;
      padding: 4px 14px !important;
      font-family: 'Poppins', sans-serif !important;
      font-size: 12px !important;
      font-weight: 500 !important;
      color: #64748b !important;
      cursor: pointer !important;
      transition: all 150ms ease !important;
    }
    .swagger-ui ul.tab li.tabitem:hover .tablinks {
      color: #0f172a !important;
    }
    .swagger-ui ul.tab li.tabitem.active .tablinks,
    .swagger-ui ul.tab li.tabitem.active button.tablinks {
      background: #ffffff !important;
      color: var(--color-brand-navy) !important;
      font-weight: 600 !important;
      box-shadow: 0 1px 3px rgba(0, 0, 0, 0.08) !important;
    }

    /* 4. BLOK CONTOH RESPON JSON (model-example & pre.example) */
    .swagger-ui .model-example {
      margin-top: 6px !important;
    }
    .swagger-ui pre.example.microlight,
    .swagger-ui .model-example pre {
      background: #081326 !important;
      border: 1px solid rgba(255, 255, 255, 0.12) !important;
      border-radius: 12px !important;
      padding: 16px 20px !important;
      font-family: 'JetBrains Mono', Consolas, Monaco, monospace !important;
      font-size: 12.5px !important;
      line-height: 1.6 !important;
      color: #e2e8f0 !important;
      box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.35) !important;
    }

    /* Syntax Highlighting JSON Bersih & Kontras (Angka tidak merah silau) */
    .swagger-ui pre.example span[style*="205, 85, 85"],
    .swagger-ui pre.example span[style*="205,85,85"],
    .swagger-ui pre.example span[style*="#cd5555"],
    .swagger-ui .model-example pre span[style*="205, 85, 85"],
    .swagger-ui .model-example pre span[style*="205,85,85"],
    .swagger-ui pre.example .number {
      color: #fde047 !important; /* Warm Amber untuk angka (BUKAN MERAH/SALMON) */
      font-weight: 500 !important;
    }
    .swagger-ui pre.example .key {
      color: #38bdf8 !important; /* Soft Cyan untuk nama properti / keys */
      font-weight: 500 !important;
    }
    .swagger-ui pre.example .string {
      color: #a5f3fc !important; /* Soft Aqua / Sky Blue untuk nilai string */
    }
    .swagger-ui pre.example .boolean {
      color: #86efac !important; /* Mint Green untuk nilai boolean true/false */
      font-weight: 600 !important;
    }
    .swagger-ui pre.example .null {
      color: #94a3b8 !important;
      font-style: italic !important;
    }

    /* 5. CUSTOM SCROLLBAR RAMAH MATA (Menggantikan scrollbar tebal default Windows) */
    .swagger-ui pre.example::-webkit-scrollbar,
    .swagger-ui .model-example pre::-webkit-scrollbar,
    .swagger-ui pre::-webkit-scrollbar {
      width: 6px !important;
      height: 6px !important;
    }
    .swagger-ui pre.example::-webkit-scrollbar-track,
    .swagger-ui .model-example pre::-webkit-scrollbar-track,
    .swagger-ui pre::-webkit-scrollbar-track {
      background: rgba(255, 255, 255, 0.04) !important;
      border-radius: 9999px !important;
    }
    .swagger-ui pre.example::-webkit-scrollbar-thumb,
    .swagger-ui .model-example pre::-webkit-scrollbar-thumb,
    .swagger-ui pre::-webkit-scrollbar-thumb {
      background: rgba(255, 255, 255, 0.22) !important;
      border-radius: 9999px !important;
    }
    .swagger-ui pre.example::-webkit-scrollbar-thumb:hover,
    .swagger-ui .model-example pre::-webkit-scrollbar-thumb:hover,
    .swagger-ui pre::-webkit-scrollbar-thumb:hover {
      background: rgba(255, 255, 255, 0.38) !important;
    }

    /* 6. TABEL PARAMETERS */
    .swagger-ui .parameters-container {
      padding: 12px 0 !important;
    }
    .swagger-ui table.parameters {
      width: 100% !important;
      border-collapse: separate !important;
      border-spacing: 0 !important;
    }
    .swagger-ui table.parameters thead tr th {
      font-family: 'Poppins', sans-serif !important;
      font-size: 11.5px !important;
      font-weight: 700 !important;
      text-transform: uppercase !important;
      letter-spacing: 0.05em !important;
      color: #64748b !important;
      border-bottom: 2px solid #e2e8f0 !important;
      padding: 10px 14px !important;
    }
    .swagger-ui .parameter__name {
      font-family: 'JetBrains Mono', monospace !important;
      font-size: 13.5px !important;
      font-weight: 700 !important;
      color: #0f172a !important;
    }
    .swagger-ui .parameter__name.required:after {
      color: #ef4444 !important;
    }
    .swagger-ui .parameter__type {
      font-family: 'JetBrains Mono', monospace !important;
      font-size: 12px !important;
      color: #0284c7 !important;
    }
    .swagger-ui .parameter__in {
      font-size: 11px !important;
      color: #64748b !important;
      font-style: italic !important;
    }
  </style>
</head>
<body>
  <!-- Header persis seperti Header biasa di website utama (Header.jsx) -->
  <header class="navbar-header">
    <div class="navbar-container">
      <!-- Bagian Kiri: Identitas Logo Resmi Kota Bandung & DKPP persis Header.jsx -->
      <a href="/" class="brand-link" title="Kembali ke Beranda">
        <img src="${bandungLogoBase64}" alt="Logo Kota Bandung" class="brand-logo" />
        <img src="${dkppLogoBase64}" alt="Logo DKPP Kota Bandung" class="brand-logo-dkpp" />
        <div class="brand-text">
          <span class="brand-title">SKB GEO MBG</span>
          <span class="brand-subtitle">KOTA BANDUNG &bull; DKPP</span>
        </div>
      </a>

      <!-- Bagian Tengah: Menu Navigasi persis Header.jsx -->
      <nav class="nav-links">
        <a href="/#home" class="nav-link">Beranda</a>
        <a href="/#statistics" class="nav-link">Statistik</a>
        <a href="/#mapping" class="nav-link">Pemetaan</a>
        <a href="/#contact" class="nav-link">Kontak</a>
        <a href="/api/v1/integration/docs" class="nav-link active">Dokumentasi API</a>
      </nav>

      <!-- Bagian Kanan: Tombol Admin & Navigasi -->
      <div class="header-right">
        <a href="/admin" class="btn-admin">
          Admin
          <svg class="admin-arrow" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M9 5l7 7-7 7" />
          </svg>
        </a>
        <a href="/" class="btn-back">
          ← Kembali
        </a>
      </div>
    </div>
  </header>

  <div id="swagger-ui"></div>
  <script src="/api/v1/integration/docs/swagger-ui-bundle.js" charset="UTF-8"></script>
  <script src="/api/v1/integration/docs/swagger-ui-standalone-preset.js" charset="UTF-8"></script>
  <script>
    window.onload = function() {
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
    };
  </script>
</body>
</html>`;

// Sajikan HTML dokumentasi di /docs dan /docs/ dengan header anti-cache agar browser selalu memuat versi terkini
router.get(['/docs', '/docs/'], (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.send(swaggerHtml);
});

// Sajikan aset statis Swagger UI (css, js, icons) dari paket swagger-ui-dist dengan caching 1 jam
// index: false penting agar Express tidak menyajikan index.html bawaan swagger-ui-dist
router.use('/docs', express.static(swaggerUiDist.getAbsoluteFSPath(), {
  maxAge: '1h',
  etag: true,
  index: false,
}));

module.exports = router;
