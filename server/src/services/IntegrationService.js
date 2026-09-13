// Service layer untuk External Integration API (Read-Only)
// Menjembatani repository ke DTO mapper sebelum disajikan ke controller

const IntegrationRepo = require('../repositories/IntegrationRepository');
const {
  mapSppg,
  mapSekolah,
  mapKoperasi,
  mapPasar,
  mapBuruanSae,
} = require('../dto/integrationDto');

async function getSppg(aktif) {
  const rows = await IntegrationRepo.findAllSppg(aktif);
  return rows.map(mapSppg);
}

async function getSekolah(aktif, id_sppg) {
  const rows = await IntegrationRepo.findAllSekolah(aktif, id_sppg);
  return rows.map(mapSekolah);
}

async function getKoperasi(aktif) {
  const rows = await IntegrationRepo.findAllKoperasi(aktif);
  return rows.map(mapKoperasi);
}

async function getPasar(aktif) {
  const rows = await IntegrationRepo.findAllPasar(aktif);
  return rows.map(mapPasar);
}

async function getBuruanSae(aktif) {
  const rows = await IntegrationRepo.findAllBuruanSae(aktif);
  return rows.map(mapBuruanSae);
}

module.exports = {
  getSppg,
  getSekolah,
  getKoperasi,
  getPasar,
  getBuruanSae,
};
