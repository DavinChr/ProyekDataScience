// Layanan bisnis untuk ringkasan KPI metrik analitik dashboard dan visualisasi relasi peta

const LocationRepo = require('../repositories/LocationRepository');

// Mengambil statistik ringkasan agregat (total SPPG, total Sasaran, total porsi, kecamatan)
async function getStats() {
  return LocationRepo.fetchStats();
}

// Mengambil seluruh relasi datar SPPG ke Sekolah untuk garis peta distribusi
async function getRelations() {
  return LocationRepo.findAllRelations();
}

module.exports = { getStats, getRelations };
