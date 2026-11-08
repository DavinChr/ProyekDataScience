// Layanan bisnis untuk ekspor berkas Excel (.xlsx) selaras template impor resmi (Versi 3.0)

const { generateExcel } = require('../lib/excel/writer');
const LocationRepo = require('../repositories/LocationRepository');
const SPPGRepo = require('../repositories/SPPGRepository');
const SasaranRepo = require('../repositories/SasaranRepository');

// Mengambil seluruh data dari database dan menyusunnya ke dalam format buffer berkas .xlsx (6 sheet + metadata)
async function exportToXlsx() {
  const [distribusiData, buruanSaeData, pasarData, koperasiData, sppgData, sasaranData] = await Promise.all([
    LocationRepo.findRelationsForExport(),
    LocationRepo.findAllBuruanSae(),
    LocationRepo.findAllPasar(),
    LocationRepo.findAllKoperasi(),
    SPPGRepo.findAllForExport(),
    SasaranRepo.findAllForExport(),
  ]);

  const buffer = await generateExcel({
    distribusiData,
    sppgData,
    sasaranData,
    buruanSaeData,
    pasarData,
    koperasiData,
  });
  return Buffer.from(buffer);
}

module.exports = { exportToXlsx };
