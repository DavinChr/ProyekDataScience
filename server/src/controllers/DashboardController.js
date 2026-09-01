// Handler endpoint analitik dan agregasi data untuk dashboard utama

const { handle } = require('../middleware/errorHandler');
const DashboardService = require('../services/DashboardService');

// Mengambil ringkasan statistik KPI (total SPPG, sasaran penerima, buruan sae, pasar, koperasi)
const getStats = handle(async (req, res) => {
  const stats = await DashboardService.getStats();
  res.json(stats);
});

// Mengambil relasi distribusi antara SPPG dan Sekolah sasaran untuk visualisasi garis di peta
const getRelations = handle(async (req, res) => {
  const rows = await DashboardService.getRelations();
  res.json(rows);
});

module.exports = { getStats, getRelations };
