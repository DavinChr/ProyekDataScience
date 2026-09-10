// Layanan bisnis untuk ekspor berkas Excel (.xlsx) selaras template impor resmi (Versi 3.0)

const { generateExcel } = require('../lib/excel/writer');
const LocationRepo = require('../repositories/LocationRepository');

// Mengambil seluruh data dari database dan menyusunnya ke dalam format buffer berkas .xlsx (4 sheet + metadata)
async function exportToXlsx() {
  const [distribusiData, buruanSaeData, pasarData, koperasiData] = await Promise.all([
    LocationRepo.findRelationsForExport(),
    LocationRepo.findAllBuruanSae(),
    LocationRepo.findAllPasar(),
    LocationRepo.findAllKoperasi(),
  ]);

  const buffer = await generateExcel({ distribusiData, buruanSaeData, pasarData, koperasiData });
  return Buffer.from(buffer);
}

module.exports = { exportToXlsx };
