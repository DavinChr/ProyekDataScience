// Helper pembersih & validasi koordinat geografis (Latitude / Longitude)
// Mengatasi format desimal koma (khas Indonesia/Excel: -6,917944 -> -6.917944),
// serta titik desimal yang hilang (misal: -6925038 -> -6.925038, 107634058 -> 107.634058)

function sanitizeCoord(val, isLat = true) {
  if (val === null || val === undefined || val === '') return null;

  if (typeof val === 'number') {
    if (isNaN(val)) return null;
    // Tangani angka tanpa desimal (misal: -6925038 atau 107634058)
    if (isLat && Math.abs(val) > 90) {
      const str = String(val);
      if (str.startsWith('-6') || str.startsWith('-7')) {
        const fixed = parseFloat(str.slice(0, 2) + '.' + str.slice(2));
        if (!isNaN(fixed) && fixed >= -90 && fixed <= 90) return fixed;
      }
    } else if (!isLat && Math.abs(val) > 180) {
      const str = String(val);
      if (str.startsWith('107') || str.startsWith('106') || str.startsWith('108')) {
        const fixed = parseFloat(str.slice(0, 3) + '.' + str.slice(3));
        if (!isNaN(fixed) && fixed >= -180 && fixed <= 180) return fixed;
      }
    }
    if (isLat && (val < -90 || val > 90)) return null;
    if (!isLat && (val < -180 || val > 180)) return null;
    return val;
  }

  const clean = String(val).trim().replace(',', '.');
  let n = parseFloat(clean);
  if (isNaN(n)) return null;

  if (isLat && Math.abs(n) > 90) {
    const raw = clean.replace(/[^0-9-]/g, '');
    if (raw.startsWith('-6') || raw.startsWith('-7')) {
      const fixed = parseFloat(raw.slice(0, 2) + '.' + raw.slice(2));
      if (!isNaN(fixed) && fixed >= -90 && fixed <= 90) n = fixed;
    }
  } else if (!isLat && Math.abs(n) > 180) {
    const raw = clean.replace(/[^0-9]/g, '');
    if (raw.startsWith('107') || raw.startsWith('106') || raw.startsWith('108')) {
      const fixed = parseFloat(raw.slice(0, 3) + '.' + raw.slice(3));
      if (!isNaN(fixed) && fixed >= -180 && fixed <= 180) n = fixed;
    }
  }

  if (isLat && (n < -90 || n > 90)) return null;
  if (!isLat && (n < -180 || n > 180)) return null;
  return n;
}

module.exports = { sanitizeCoord };
