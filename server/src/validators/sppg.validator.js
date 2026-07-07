// validators/sppg.validator.js — Validation for SPPG input
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Validate SPPG create/update body.
 * @param {object} body  Request body
 * @returns {Array<{field: string, message: string}>} Empty array = valid
 */
function validateSPPGInput(body) {
  const errors = [];

  if (!body.nama || !String(body.nama).trim()) {
    errors.push({ field: 'nama', message: 'Nama SPPG wajib diisi' });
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

  return errors;
}

/**
 * Validate coordinate fields only (used for PUT partial updates).
 * @returns {string|null} First error message or null if valid
 */
function validateCoordinatesOnly({ latitude, longitude } = {}) {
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
  return null;
}

module.exports = { validateSPPGInput, validateCoordinatesOnly };
