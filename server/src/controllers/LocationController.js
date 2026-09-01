// Handler endpoint data referensi geografis dan master lokasi untuk dropdown dan filter peta

const { handle } = require('../middleware/errorHandler');
const LocationService = require('../services/LocationService');

// Mengambil daftar seluruh Kecamatan di Kota Bandung
const getKecamatan = handle(async (req, res) => {
  res.json(await LocationService.getKecamatan());
});

// Mengambil daftar seluruh Kelurahan di Kota Bandung
const getKelurahan = handle(async (req, res) => {
  res.json(await LocationService.getKelurahan());
});

// Mengambil daftar lokasi Pasar tradisional/modern aktif
const getPasar = handle(async (req, res) => {
  res.json(await LocationService.getPasar());
});

// Mengambil daftar titik kebun pangan Buruan SAE aktif
const getBuruanSae = handle(async (req, res) => {
  res.json(await LocationService.getBuruanSae());
});

// Mengambil daftar Koperasi aktif pemasok bahan pangan
const getKoperasi = handle(async (req, res) => {
  res.json(await LocationService.getKoperasi());
});

module.exports = { getKecamatan, getKelurahan, getPasar, getBuruanSae, getKoperasi };
