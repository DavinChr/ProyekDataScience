// Data Transfer Object (DTO) / Response Mappers untuk External Integration API
// Menggunakan pendekatan whitelist ketat untuk mencegah kebocoran data sensitif (seperti kontak pribadi kepala SPPG)

function toCoord(val) {
  if (val === null || val === undefined || val === '') return null;
  const n = parseFloat(val);
  return isNaN(n) ? null : n;
}

// Mapper SPPG: WHITELIST EKSPLISIT
// Field nama_kepala, email_kepala, nohp_kepala TIDAK disertakan demi privasi & keamanan
function mapSppg(row) {
  if (!row) return null;
  return {
    id_sppg: row.id_sppg,
    nama: row.nama,
    alamat: row.alamat,
    latitude: toCoord(row.latitude),
    longitude: toCoord(row.longitude),
    waktu_masak: row.waktu_masak || null,
    waktu_mulai_distribusi: row.waktu_mulai_distribusi || null,
    waktu_selesai_distribusi: row.waktu_selesai_distribusi || null,
    isactive: Boolean(row.isactive),
    nama_yayasan: row.nama_yayasan || null,
    kelurahan_nama: row.kelurahan_nama || null,
    kecamatan_nama: row.kecamatan_nama || null,
    datecreated: row.datecreated || null,
  };
}

// Mapper Sekolah (Sasaran):
function mapSekolah(row) {
  if (!row) return null;
  return {
    id_sekolah: row.id_sasaran,
    nama: row.nama,
    alamat: row.alamat,
    latitude: toCoord(row.latitude),
    longitude: toCoord(row.longitude),
    jumlah_porsi: row.jumlahporsi != null ? parseInt(row.jumlahporsi, 10) : 0,
    tanggal_pemberian: row.tanggal_pemberian || null,
    isactive: Boolean(row.isactive),
    sppg: row.id_sppg ? {
      id_sppg: row.id_sppg,
      nama: row.sppg_nama || null,
    } : null,
    kelurahan_nama: row.kelurahan_nama || null,
    kecamatan_nama: row.kecamatan_nama || null,
    datecreated: row.datecreated || null,
  };
}

// Mapper Koperasi:
function mapKoperasi(row) {
  if (!row) return null;
  return {
    id_koperasi: row.id_koperasi,
    nama: row.nama,
    alamat: row.alamat,
    latitude: toCoord(row.latitude),
    longitude: toCoord(row.longitude),
    isactive: Boolean(row.isactive),
    kelurahan_nama: row.kelurahan_nama || null,
    kecamatan_nama: row.kecamatan_nama || null,
  };
}

// Mapper Pasar:
function mapPasar(row) {
  if (!row) return null;
  return {
    id_pasar: row.id_pasar,
    nama: row.nama,
    alamat: row.alamat,
    latitude: toCoord(row.latitude),
    longitude: toCoord(row.longitude),
    isactive: Boolean(row.isactive),
    kelurahan_nama: row.kelurahan_nama || null,
    kecamatan_nama: row.kecamatan_nama || null,
  };
}

// Mapper Buruan SAE:
function mapBuruanSae(row) {
  if (!row) return null;
  let bahanBaku = [];
  if (Array.isArray(row.bahan_baku)) {
    bahanBaku = row.bahan_baku;
  } else if (typeof row.bahan_baku === 'string') {
    try {
      bahanBaku = JSON.parse(row.bahan_baku);
    } catch {
      bahanBaku = [];
    }
  }

  return {
    id_buruan: row.id_buruan,
    nama: row.nama,
    alamat: row.alamat,
    latitude: toCoord(row.latitude),
    longitude: toCoord(row.longitude),
    isactive: Boolean(row.isactive),
    kelurahan_nama: row.kelurahan_nama || null,
    kecamatan_nama: row.kecamatan_nama || null,
    bahan_baku: bahanBaku,
  };
}

module.exports = {
  mapSppg,
  mapSekolah,
  mapKoperasi,
  mapPasar,
  mapBuruanSae,
};
