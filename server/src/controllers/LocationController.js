// controllers/LocationController.js — Reference data endpoints
// ─────────────────────────────────────────────────────────────────────────────
const { handle }       = require('../middleware/errorHandler');
const LocationService  = require('../services/LocationService');

/** GET /api/kecamatan */
const getKecamatan = handle(async (req, res) => {
  res.json(await LocationService.getKecamatan());
});

/** GET /api/kelurahan */
const getKelurahan = handle(async (req, res) => {
  res.json(await LocationService.getKelurahan());
});

/** GET /api/pasar */
const getPasar = handle(async (req, res) => {
  res.json(await LocationService.getPasar());
});

/** GET /api/buruan-sae */
const getBuruanSae = handle(async (req, res) => {
  res.json(await LocationService.getBuruanSae());
});

/** GET /api/koperasi */
const getKoperasi = handle(async (req, res) => {
  res.json(await LocationService.getKoperasi());
});

module.exports = { getKecamatan, getKelurahan, getPasar, getBuruanSae, getKoperasi };
