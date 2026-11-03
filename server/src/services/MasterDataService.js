// server/src/services/MasterDataService.js — Layanan bisnis master data JENIS & KOMODITAS
const MasterDataRepo = require('../repositories/MasterDataRepository');

async function getJenis(status = 'ACTIVE') {
  return MasterDataRepo.findAllJenis({ status });
}

async function getKomoditas(filter = {}) {
  const jenis_id = filter.jenis_id || filter.jenisId || null;
  const jenis = filter.jenis || null;
  const status = filter.status || 'ACTIVE';

  return MasterDataRepo.findAllKomoditas({ jenis_id, jenis, status });
}

async function getJenisById(id) {
  return MasterDataRepo.findJenisById(id);
}

async function getKomoditasById(id) {
  return MasterDataRepo.findKomoditasById(id);
}

/**
 * Memvalidasi apakah komoditas benar-benar berelasi dengan jenis yang dipilih (M:N).
 * Mendukung validasi via ID maupun via Nama teks.
 *
 * @param {Object} params
 * @param {number|string} [params.komoditasId] - ID komoditas
 * @param {string} [params.komoditasNama] - Nama komoditas
 * @param {number|string} [params.jenisId] - ID jenis
 * @param {string} [params.jenisNama] - Nama jenis
 * @returns {Promise<{ valid: boolean, error?: string, komoditas?: Object, jenis?: Object }>}
 */
async function validateKomoditasMatch({ komoditasId, komoditasNama, jenisId, jenisNama }) {
  let komoditas = null;

  if (komoditasId) {
    komoditas = await MasterDataRepo.findKomoditasById(komoditasId);
  } else if (komoditasNama) {
    komoditas = await MasterDataRepo.findKomoditasByNama(komoditasNama);
  }

  // Jika komoditas tidak terdaftar di master data (misal entri custom lama), biarkan lolos
  // dengan flag warning agar backward compatibility tetap terjaga.
  if (!komoditas) {
    return { valid: true, isCustom: true };
  }

  const jenisList = komoditas.jenis_list || [];
  const allowedNames = jenisList.map(j => j.nama).join(', ');

  // Validasi kecocokan dengan jenisId jika diberikan
  if (jenisId) {
    const targetJenisId = parseInt(jenisId);
    const matched = jenisList.find(j => j.id === targetJenisId);
    if (!matched) {
      return {
        valid: false,
        error: allowedNames
          ? `Komoditas "${komoditas.nama}" tidak terdaftar dalam jenis ID ${targetJenisId} (seharusnya jenis "${allowedNames}")`
          : `Komoditas "${komoditas.nama}" tidak terdaftar dalam jenis apa pun`,
        komoditas,
      };
    }
    return { valid: true, komoditas, jenis: matched };
  }

  // Validasi kecocokan dengan nama jenis jika diberikan
  if (jenisNama && jenisNama.trim()) {
    const targetJenisName = jenisNama.trim().toLowerCase();
    const matched = jenisList.find(j => j.nama.toLowerCase() === targetJenisName);
    if (!matched) {
      return {
        valid: false,
        error: allowedNames
          ? `Komoditas "${komoditas.nama}" tidak terdaftar dalam jenis "${jenisNama}" (seharusnya jenis "${allowedNames}")`
          : `Komoditas "${komoditas.nama}" tidak terdaftar dalam jenis apa pun`,
        komoditas,
      };
    }
    return { valid: true, komoditas, jenis: matched };
  }

  return { valid: true, komoditas };
}

module.exports = {
  getJenis,
  getKomoditas,
  getJenisById,
  getKomoditasById,
  validateKomoditasMatch,
};
