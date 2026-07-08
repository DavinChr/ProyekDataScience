// controllers/DashboardController.js — Stats & relations endpoints
// ─────────────────────────────────────────────────────────────────────────────
const { handle }       = require('../middleware/errorHandler');
const DashboardService = require('../services/DashboardService');

/**
 * GET /api/stats
 * Server-side KPI aggregation.
 */
const getStats = handle(async (req, res) => {
  const stats = await DashboardService.getStats();
  res.json(stats);
});

/**
 * GET /api/relations
 * Flat SPPG-Sasaran join for map & analytics.
 */
const getRelations = handle(async (req, res) => {
  const rows = await DashboardService.getRelations();
  res.json(rows);
});

module.exports = { getStats, getRelations };
