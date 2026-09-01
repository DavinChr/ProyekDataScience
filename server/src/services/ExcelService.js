// Layanan bisnis untuk ekspor berkas Excel (.xlsx) 3 sheet dari basis data

const { generateExcel } = require('../lib/excel/writer');
const SPPGRepo     = require('../repositories/SPPGRepository');
const SasaranRepo  = require('../repositories/SasaranRepository');
const LocationRepo = require('../repositories/LocationRepository');

// Mengambil seluruh data dari database dan menyusunnya ke dalam format buffer berkas .xlsx
async function exportToXlsx() {
  const [sppgData, sasaranData, relationsData] = await Promise.all([
    SPPGRepo.findAllForExport(),
    SasaranRepo.findAllForExport(),
    LocationRepo.findRelationsForExport(),
  ]);

  const buffer = await generateExcel({ sppgData, sasaranData, relationsData });
  return Buffer.from(buffer);
}

module.exports = { exportToXlsx };
