/**
 * @file SPPGReportController.js
 * @description Controller untuk endpoint pelaporan menu harian SPPG dan checklist kelayakan operasional BGN.
 * Dilengkapi kompresi gambar otomatis tingkat tinggi (Sharp / MozJPEG / WebP) dan penyimpanan permanen arsip.
 */

const { handle } = require('../middleware/errorHandler');
const SPPGReportService = require('../services/SPPGReportService');
const { compressImage } = require('../lib/upload/imageCompressor');
const AuditLog = require('../repositories/AuditLogRepository');

// Submit Laporan Menu Harian (Mendukung upload foto dan video masakan dengan kompresi otomatis)
const submitDailyReport = handle(async (req, res) => {
  const { sppg_id, date, menu_name, menu_description, portions_sent, distribution_time, notes } = req.body;

  let photo_url = req.body.photo_url || null;
  let video_url = req.body.video_url || null;

  // Tangkap file dari Multer jika ada upload langsung
  if (req.files) {
    if (req.files.photo && req.files.photo[0]) {
      const photoFile = req.files.photo[0];
      // Kompresi foto menu secara otomatis menggunakan Sharp (1280px, quality 75, hemat kapasitas penyimpanan)
      await compressImage(photoFile.path, { maxWidth: 1280, maxHeight: 1280, quality: 75 });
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

  // Foto dan media laporan disimpan permanen tanpa penghapusan retensi otomatis

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'CREATE',
    entity_type: 'sppg_daily_report',
    entity_id: parseInt(sppg_id, 10),
    entity_name: menu_name,
    ip_address: req.ip || null,
    note: `Laporan menu harian SPPG #${sppg_id} (${date}): ${menu_name} - ${portions_sent || 0} porsi`,
    new_values: { sppg_id, date, menu_name, portions_sent, distribution_time },
  });

  res.status(201).json({
    success: true,
    message: 'Laporan menu harian SPPG berhasil disimpan dan langsung dipublikasikan.',
    data: result,
  });
});

// Mengambil riwayat laporan menu harian SPPG (Default menampilkan 30 laporan terakhir, dapat dikustomisasi)
const getDailyReports = handle(async (req, res) => {
  const sppgId = parseInt(req.params.sppg_id, 10);
  if (isNaN(sppgId)) {
    return res.status(400).json({ error: 'ID SPPG tidak valid.' });
  }

  const limit = parseInt(req.query.limit, 10) || 30;
  const reports = await SPPGReportService.getDailyReports(sppgId, limit);
  res.json({ success: true, data: reports, retention_days: null });
});

// Mengambil seluruh riwayat laporan menu harian gabungan semua SPPG (khusus Admin & Super Admin)
const getAllDailyReports = handle(async (req, res) => {
  const rawLimit = parseInt(req.query.limit, 10);
  const limit = Number.isFinite(rawLimit) ? Math.min(1000, Math.max(1, rawLimit)) : 300;
  const reports = await SPPGReportService.getAllDailyReports(limit);
  res.json({ success: true, data: reports, retention_days: null });
});

// Upload media bukti checklist (foto atau video alur) dengan kompresi gambar otomatis
const uploadChecklistMedia = handle(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Tidak ada file media yang diunggah.' });
  }

  // Jika berupa gambar, lakukan kompresi langsung (1280px, quality 75)
  if (req.file.mimetype && req.file.mimetype.startsWith('image/')) {
    await compressImage(req.file.path, { maxWidth: 1280, maxHeight: 1280, quality: 75 });
  }

  // Foto bukti inspeksi disimpan permanen tanpa penghapusan berkala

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

  await AuditLog.createLog({
    id_user: req.userId || null,
    action: 'UPDATE',
    entity_type: 'sppg_checklist',
    entity_id: sppgId,
    entity_name: `Checklist SPPG #${sppgId}`,
    ip_address: req.ip || null,
    note: `Pembaruan checklist kelayakan operasional BGN (Skor: ${result?.total_score || 0}%, Rekomendasi: ${result?.recommendation || 'Belum Dinilai'})`,
    new_values: { sppg_id: sppgId, total_score: result?.total_score, is_verified: result?.is_verified },
  });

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

// Mengambil statistik kepatuhan pelaporan (jumlah SPPG unik melapor per periode/tanggal)
const getReportingStats = handle(async (req, res) => {
  const period = typeof req.query.period === 'string' ? req.query.period.trim() : 'today';
  const date = typeof req.query.date === 'string' ? req.query.date.trim() : null;
  const stats = await SPPGReportService.getReportingStats({ period, date });
  res.json({ success: true, data: stats });
});

module.exports = {
  submitDailyReport,
  getDailyReports,
  getAllDailyReports,
  uploadChecklistMedia,
  submitChecklist,
  getChecklist,
  getPublicSummary,
  getReportingStats,
};
