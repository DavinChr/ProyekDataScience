// Handler endpoint untuk data sertifikasi higienitas & halal pada unit SPPG
// Endpoint: /api/sppg/:id/sertifikat

const { handle } = require('../middleware/errorHandler');
const LocationService = require('../services/LocationService');

// Mengambil daftar sertifikasi (misal Halal, Laik Higiene) yang dimiliki oleh SPPG tertentu
const getSertifikat = handle(async (req, res) => {
  const { id } = req.params;
  const rows = await LocationService.getSertifikatBySPPG(id);
  res.json(rows);
});

module.exports = { getSertifikat };
