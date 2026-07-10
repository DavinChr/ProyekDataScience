// services/LocationService.js — Business logic for location/GIS reference data
// ─────────────────────────────────────────────────────────────────────────────
const LocationRepo = require('../repositories/LocationRepository');

async function getKecamatan()          { return LocationRepo.findAllKecamatan(); }
async function getKelurahan()          { return LocationRepo.findAllKelurahan(); }
async function getPasar()              { return LocationRepo.findAllPasar(); }
async function getBuruanSae()          { return LocationRepo.findAllBuruanSae(); }
async function getKoperasi()           { return LocationRepo.findAllKoperasi(); }
async function getSertifikatBySPPG(id) { return LocationRepo.findSertifikatBySPPGId(id); }

module.exports = { getKecamatan, getKelurahan, getPasar, getBuruanSae, getKoperasi, getSertifikatBySPPG };
