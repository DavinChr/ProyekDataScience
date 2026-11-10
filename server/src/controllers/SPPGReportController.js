/**
 * @file SPPGReportController.js
 * @description Controller untuk endpoint pelaporan menu harian SPPG dan checklist kelayakan operasional BGN.
 */

const { handle } = require('../middleware/errorHandler');
const SPPGReportService = require('../services/SPPGReportService');

// Submit Laporan Menu Harian (Mendukung upload foto dan video masakan)
const submitDailyReport = handle(async (req, res) => {
  const { sppg_id, date, menu_name, menu_description, portions_sent, distribution_time, notes } = req.body;

  let photo_url = req.body.photo_url || null;
  let video_url = req.body.video_url || null;

  // Tangkap file dari Multer jika ada upload langsung
  if (req.files) {
    if (req.files.photo && req.files.photo[0]) {
      photo_url = `/uploads/sppg/${req.files.photo[0].filename}`;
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

  res.status(201).json({
    success: true,
    message: 'Laporan menu harian SPPG berhasil disimpan dan langsung dipublikasikan.',
    data: result,
  });
});

// Mengambil riwayat laporan menu harian SPPG
const getDailyReports = handle(async (req, res) => {
  const sppgId = parseInt(req.params.sppg_id, 10);
  if (isNaN(sppgId)) {
    return res.status(400).json({ error: 'ID SPPG tidak valid.' });
  }

  const reports = await SPPGReportService.getDailyReports(sppgId);
  res.json({ success: true, data: reports });
});

// Upload media bukti checklist (foto atau video alur)
const uploadChecklistMedia = handle(async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'Tidak ada file media yang diunggah.' });
  }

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

  const { checklist_data, is_verified, verified_by, verified_at } = req.body;
  const result = await SPPGReportService.submitChecklist(
    sppgId,
    checklist_data || {},
    { is_verified, verified_by, verified_at }
  );

  res.json({
    success: true,
    message: 'Checklist kelayakan operasional SPPG berhasil diperbarui.',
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

// Ringkasan publik semua SPPG (digunakan oleh Peta Interaktif & Panel Transparansi)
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

