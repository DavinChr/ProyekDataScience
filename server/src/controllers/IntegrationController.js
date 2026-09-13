// Controller untuk External Integration API (Read-Only)
// Menyediakan endpoint publik berotentikasi API Key untuk integrasi sistem pihak ketiga

const IntegrationService = require('../services/IntegrationService');

// GET /api/v1/integration/sppg
const getSppg = async (req, res, next) => {
  try {
    const { aktif } = req.query;
    const data = await IntegrationService.getSppg(aktif);
    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/integration/sekolah
const getSekolah = async (req, res, next) => {
  try {
    const { aktif, id_sppg } = req.query;
    const data = await IntegrationService.getSekolah(aktif, id_sppg);
    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/integration/koperasi
const getKoperasi = async (req, res, next) => {
  try {
    const { aktif } = req.query;
    const data = await IntegrationService.getKoperasi(aktif);
    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/integration/pasar
const getPasar = async (req, res, next) => {
  try {
    const { aktif } = req.query;
    const data = await IntegrationService.getPasar(aktif);
    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/v1/integration/buruan-sae
const getBuruanSae = async (req, res, next) => {
  try {
    const { aktif } = req.query;
    const data = await IntegrationService.getBuruanSae(aktif);
    return res.json({
      success: true,
      count: data.length,
      data,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSppg,
  getSekolah,
  getKoperasi,
  getPasar,
  getBuruanSae,
};
