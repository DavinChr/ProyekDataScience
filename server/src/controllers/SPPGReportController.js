/**
 * @file SPPGReportController.js
 * @description Controller untuk endpoint pelaporan menu harian SPPG dan checklist kelayakan operasional BGN.
 * Dilengkapi kompresi gambar otomatis (Sharp / Pillow equivalent) dan retensi 5 hari untuk efisiensi penyimpanan HDD VPS.
 */

const path = require('path');
const { handle } = require('../middleware/errorHandler');
const SPPGReportService = require('../services/SPPGReportService');
const { compressImage, cleanupOldUploads } = require('../lib/upload/imageCompressor');

const SPPG_UPLOAD_DIR = path.resolve(__dirname, '../../../uploads/sppg');

// Submit Laporan Menu Harian (Mendukung upload foto dan video masakan dengan kompresi otomatis)
const submitDailyReport = handle(async (req, res) => {
  const { sppg_id, date, menu_name, menu_description, portions_sent, distribution_time, notes } = req.body;

  let photo_url = req.body.photo_url || null;
  let video_url = req.body.video_url || null;

  // Tangkap file dari Multer jika ada upload langsung
  if (req.files) {
    if (req.files.photo && req.files.photo[0]) {
      const photoFile = req.files.photo[0];
      // Kompresi foto menu secara otomatis menggunakan Sharp (hemat kapasitas HDD VPS)
      await compressImage(photoFile.path, { maxWidth: 1600, maxHeight: 1600, quality: 80 });
      photo_url = `/uploads/sppg/${photoFile.filename}`;
    }
    if (req.files.video && req.files.video[0]) {
      video_url = `/uploads/sppg/${req.files.video[0].filename}`;
    }
  }

  const result = await SPPGReportService.submitDailyReport({
    sppg_id: parseInt(sppg_id, 10),
    date,
    menu_name,
    menu_description,
    portions_sent,
    distribution_time,
    notes,
    photo_url,
    video_url,
  });

  // Pembersihan berkas lama (> 5 hari) di latar belakang agar tidak boros storage
  setImmediate(() => {
    try {
      cleanupOldUploads(SPPG_UPLOAD_DIR, 5);
    } catch (_) {}
  });

  res.status(201).json({
    success: true,
    message: 'Laporan menu harian SPPG berhasil disimpan dan langsung dipublikasikan.',
    data: result,
  });
});

// Mengambil riwayat laporan menu harian SPPG (Dibatasi 5 hari terakhir secara default)
const getDailyReports = handle(async (req, res) => {
  const sppgId = parseInt(req.params.sppg_id, 10);
  if (isNaN(sppgId)) {
    return res.status(400).json({ error: 'ID SPPG tidak valid.' });
  }

  const limit = parseInt(req.query.limit, 10) || 5;
  const reports = await SPPGReportService.getDailyReports(sppgId, limit);
  res.json({ success: true, data: reports, retention_days: limit });
});

// Upload media bukti checklist (foto atau video alur) dengan kompresi gambar otomatis
const uploadChecklistMedia = handle(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Tidak ada file media yang diunggah.' });
  }

  // Jika berupa gambar, lakukan kompresi langsung
  if (req.file.mimetype && req.file.mimetype.startsWith('image/')) {
    await compressImage(req.file.path, { maxWidth: 1600, maxHeight: 1600, quality: 80 });
  }

  // Pembersihan berkas lama di latar belakang
  setImmediate(() => {
    try {
      cleanupOldUploads(SPPG_UPLOAD_DIR, 5);
    } catch (_) {}
  });

  const fileUrl = `/uploads/sppg/${req.file.filename}`;
  res.json({
    success: true,
    file_url: fileUrl,
    filename: req.file.filename,
    mimetype: req.file.mimetype,
  });
});

// Submit / Update Form Checklist Kelayakan Operasional BGN (14 Indikator)
const submitChecklist = handle(async (req, res) => {
  const sppgId = parseInt(req.params.sppg_id, 10);
  if (isNaN(sppgId)) {
    return res.status(400).json({ error: 'ID SPPG tidak valid.' });
  }

  const checklistData = req.body;
  const result = await SPPGReportService.submitChecklist(
    sppgId,
    checklistData,
    req.userId,
    req.userRole
  );

  res.status(200).json({
    success: true,
    message: 'Checklist kelayakan operasional BGN berhasil disimpan.',
    data: result,
  });
});

// Mengambil data checklist kelayakan suatu SPPG
const getChecklist = handle(async (req, res) => {
  const sppgId = parseInt(req.params.sppg_id, 10);
  if (isNaN(sppgId)) {
    return res.status(400).json({ error: 'ID SPPG tidak valid.' });
  }

  const data = await SPPGReportService.getChecklist(sppgId);
  res.json({ success: true, data });
});

// Mengambil ringkasan checklist & menu terbaru seluruh SPPG (Public Overview)
const getPublicSummary = handle(async (req, res) => {
  const summary = await SPPGReportService.getPublicSummary();
  res.json({ success: true, data: summary });
});

module.exports = {
  submitDailyReport,
  getDailyReports,
  uploadChecklistMedia,
  submitChecklist,
  getChecklist,
  getPublicSummary,
};
