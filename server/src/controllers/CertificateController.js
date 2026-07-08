// controllers/CertificateController.js — SPPG certificate endpoint
// ─────────────────────────────────────────────────────────────────────────────
// /api/sppg/:id/sertifikat is a SPPG sub-resource, not a map feature.
// Separated from LocationController for correct domain ownership.
// ─────────────────────────────────────────────────────────────────────────────
const { handle }      = require('../middleware/errorHandler');
const LocationService = require('../services/LocationService');

/**
 * GET /api/sppg/:id/sertifikat
 * Returns certifications attached to a specific SPPG.
 */
const getSertifikat = handle(async (req, res) => {
  const { id } = req.params;
  const rows = await LocationService.getSertifikatBySPPG(id);
  res.json(rows);
});

module.exports = { getSertifikat };
