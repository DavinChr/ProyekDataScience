// services/DashboardService.js — Business logic for dashboard/analytics
// ─────────────────────────────────────────────────────────────────────────────
const LocationRepo = require('../repositories/LocationRepository');

/** Get aggregated KPI stats from DB. */
async function getStats() {
  return LocationRepo.fetchStats();
}

/** Get flat SPPG-Sasaran relations for map & analytics. */
async function getRelations() {
  return LocationRepo.findAllRelations();
}

module.exports = { getStats, getRelations };
