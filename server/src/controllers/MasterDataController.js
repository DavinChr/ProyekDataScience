// server/src/controllers/MasterDataController.js — Handler endpoint master data JENIS & KOMODITAS
const { handle } = require('../middleware/errorHandler');
const MasterDataService = require('../services/MasterDataService');

// Mengambil seluruh master jenis tanaman/panen aktif
const getJenis = handle(async (req, res) => {
  const { status } = req.query;
  const data = await MasterDataService.getJenis(status || 'ACTIVE');
  res.json(data);
});

// Mengambil master komoditas panen aktif dengan filter opsional jenis
const getKomoditas = handle(async (req, res) => {
  const { jenis_id, jenisId, jenis, status } = req.query;
  const data = await MasterDataService.getKomoditas({
    jenis_id: jenis_id || jenisId,
    jenis,
    status: status || 'ACTIVE',
  });
  res.json(data);
});

module.exports = {
  getJenis,
  getKomoditas,
};
