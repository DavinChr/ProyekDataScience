// Layanan logika bisnis untuk domain Sasaran/Sekolah (validasi nama + SPPG duplikat, CRUD, bulk delete)

const SasaranRepo = require('../repositories/SasaranRepository');
const { resolveKepalaOwnedSPPGIds } = require('../config/permissions');

// Mengambil seluruh data sasaran dengan opsi filter aktif dan id_sppg
async function getAll(aktif, id_sppg) {
  return SasaranRepo.findAll(aktif, id_sppg);
}

// Menambahkan sasaran sekolah baru dengan pengecekan ganda pada SPPG yang sama
async function createSasaran({ id_sppg, id_kelurahan, id_lokasi, nama, alamat,
  latitude, longitude, jumlahporsi, tanggal_pemberian, isactive }) {
  const existing = await SasaranRepo.findDuplicate(nama, id_sppg);
  if (existing) {
    return {
      conflict: {
        error: `Sasaran "${nama.trim()}" sudah terdaftar pada SPPG yang sama`,
        field: 'nama',
        detail: `Data sasaran dengan nama "${existing.nama}" sudah ada (ID: ${existing.id_sasaran}). Gunakan nama yang berbeda atau ubah SPPG pengirim.`,
        existingId: existing.id_sasaran,
      },
    };
  }

  const row = await SasaranRepo.create({
    id_sppg: id_sppg || null,
    id_kelurahan: id_kelurahan || null,
    id_lokasi: id_lokasi || null,
    nama: nama.trim(),
    alamat: alamat.trim(),
    latitude: latitude || null,
    longitude: longitude || null,
    jumlahporsi: jumlahporsi || null,
    tanggal_pemberian: tanggal_pemberian || null,
    isactive: isactive !== false,
  });
  return { data: row };
}

// Memperbarui data sasaran sekolah dan memastikan wewenang kepemilikan SPPG untuk Kepala SPPG
async function updateSasaran(id, patch, { userRole, userId } = {}) {
  const existing = await SasaranRepo.findById(id);
  if (!existing) return { notFound: true };

  // Validasi IDOR: Kepala SPPG hanya boleh mengubah sasaran yang terhubung ke unit SPPG miliknya
  if (userRole === 'Kepala SPPG' && userId) {
    const ownedIds = await resolveKepalaOwnedSPPGIds(userId);
    if (!existing.id_sppg || !ownedIds.includes(parseInt(existing.id_sppg))) {
      return {
        forbidden: {
          error: 'Akses ditolak: Anda hanya dapat mengubah data sasaran milik SPPG yang Anda kepalai',
          role: userRole,
          allowedSPPGs: ownedIds,
        },
      };
    }

    // Mencegah Kepala SPPG memindahkan sasaran ke unit SPPG lain di luar kepemilikannya
    if (patch.id_sppg && !ownedIds.includes(parseInt(patch.id_sppg))) {
      return {
        forbidden: {
          error: 'Akses ditolak: Tidak dapat memindahkan sasaran ke unit SPPG lain di luar kepemilikan Anda',
          role: userRole,
          allowedSPPGs: ownedIds,
        },
      };
    }
  }

  const row = await SasaranRepo.update(id, patch);
  if (!row) return { notFound: true };
  return { data: row };
}

// Menghapus lunak (soft-delete) data sasaran sekolah
async function deleteSasaran(id) {
  await SasaranRepo.softDelete(id);
}

// Menghapus banyak data sasaran sekaligus (bulk soft-delete)
async function bulkDeleteSasaran(ids) {
  const result = await SasaranRepo.bulkSoftDelete(ids);
  return result;
}

module.exports = { getAll, createSasaran, updateSasaran, deleteSasaran, bulkDeleteSasaran };
