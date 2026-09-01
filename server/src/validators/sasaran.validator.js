// Validator input untuk data Sasaran/Sekolah penerima manfaat

// Memvalidasi integritas data saat penambahan sasaran sekolah baru
function validateSasaranInput(body) {
  const errors = [];

  if (!body.nama || !String(body.nama).trim()) {
    errors.push({ field: 'nama', message: 'Nama Sasaran/Sekolah wajib diisi' });
  }
  if (!body.alamat || !String(body.alamat).trim()) {
    errors.push({ field: 'alamat', message: 'Alamat wajib diisi' });
  }
  if (body.latitude !== null && body.latitude !== undefined) {
    const lat = parseFloat(body.latitude);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      errors.push({ field: 'latitude', message: 'Latitude harus antara -90 dan 90' });
    }
  }
  if (body.longitude !== null && body.longitude !== undefined) {
    const lng = parseFloat(body.longitude);
    if (isNaN(lng) || lng < -180 || lng > 180) {
      errors.push({ field: 'longitude', message: 'Longitude harus antara -180 dan 180' });
    }
  }
  if (body.jumlahporsi !== null && body.jumlahporsi !== undefined) {
    const porsi = parseInt(body.jumlahporsi);
    if (isNaN(porsi) || porsi < 0) {
      errors.push({ field: 'jumlahporsi', message: 'Jumlah porsi harus >= 0' });
    }
  }

  return errors;
}

// Memvalidasi format kolom koordinat dan porsi saat pembaruan parsial data sasaran
function validateSasaranUpdateFields({ latitude, longitude, jumlahporsi } = {}) {
  if (latitude !== undefined && latitude !== null) {
    const lat = parseFloat(latitude);
    if (isNaN(lat) || lat < -90 || lat > 90) {
      return { field: 'latitude', message: 'Latitude harus antara -90 dan 90' };
    }
  }
  if (longitude !== undefined && longitude !== null) {
    const lng = parseFloat(longitude);
    if (isNaN(lng) || lng < -180 || lng > 180) {
      return { field: 'longitude', message: 'Longitude harus antara -180 dan 180' };
    }
  }
  if (jumlahporsi !== undefined && jumlahporsi !== null) {
    const porsi = parseInt(jumlahporsi);
    if (isNaN(porsi) || porsi < 0) {
      return { field: 'jumlahporsi', message: 'Jumlah porsi harus >= 0' };
    }
  }
  return null;
}

module.exports = { validateSasaranInput, validateSasaranUpdateFields };
