import Papa from 'papaparse';

/**
 * Menggabungkan data Buruan SAE dari CSV statis dengan data dari Database.
 * Data dari Database akan menimpa (override) koordinat dan komoditas dari CSV
 * jika namanya sama. Data baru dari DB juga akan ditambahkan.
 */
export function mergeBuruanSaeData(csvRaw, dbRaw) {
  // 1. Parse CSV
  let csvData = [];
  try {
    if (csvRaw) {
      const parsed = Papa.parse(csvRaw, { header: true, skipEmptyLines: true });
      csvData = parsed.data.map((d) => ({
        id:          d['ogc_fid'] || d['no.'] || '',
        no:          d['no.'] || '',
        penyuluh:    d['penyuluh'] || '',
        pendamping:  d['pendamping'] || '',
        kecamatan:   (d['kecamatan'] || '').toUpperCase(),
        kelurahan:   (d['kelurahan'] || '').toUpperCase(),
        rw:          d['rw'] || '',
        namaKelom:   d['nama kelom'] || '',
        tahun:       d['tahun'] || '',
        lat:         parseFloat(String(d['lat']).replace(',', '.')) || null,
        lng:         parseFloat(String(d['long']).replace(',', '.')) || null,
        komoditas:   d['komoditas'] || '',
        keterangan:  d['keterangan'] || '',
        fromDB:      false,
      })).filter(d => d.namaKelom);
    }
  } catch (e) {
    console.error('Error parsing buruan_sae.csv:', e);
  }

  // 2. Buat peta berdasarkan nama agar mudah ditimpa
  const mergedMap = new Map();
  csvData.forEach(item => {
    // Gunakan huruf kecil tanpa spasi berlebih sebagai kunci (key)
    const key = item.namaKelom.toLowerCase().trim();
    mergedMap.set(key, item);
  });

  // 3. Gabungkan dengan data dari DB (dbRaw = rawBuruanSae)
  if (Array.isArray(dbRaw)) {
    dbRaw.forEach(dbItem => {
      const key = (dbItem.nama || '').toLowerCase().trim();
      if (!key) return;

      // Extract komoditas from DB format to string format
      let komoditasString = '';
      if (Array.isArray(dbItem.bahan_baku)) {
        const komoditasArray = dbItem.bahan_baku.map(k => k.nama || '').filter(Boolean);
        komoditasString = komoditasArray.join(', ');
      }

      const dbLat = parseFloat(dbItem.latitude);
      const dbLng = parseFloat(dbItem.longitude);

      if (mergedMap.has(key)) {
        // Timpa data CSV dengan data DB
        const existing = mergedMap.get(key);
        existing.id = dbItem.id_buruan; // Update ID with DB ID for easy editing
        existing.lat = !isNaN(dbLat) ? dbLat : existing.lat;
        existing.lng = !isNaN(dbLng) ? dbLng : existing.lng;
        existing.alamat = dbItem.alamat || '';
        // Jika ada komoditas di DB, pakai itu, kalau tidak tetap CSV
        if (komoditasString) {
          existing.komoditas = komoditasString;
        }
        existing.komoditi = dbItem.bahan_baku || []; // for AdminDashboard usage (expects 'komoditi')
        existing.fromDB = true;
      } else {
        // Tambahkan sebagai entri baru
        mergedMap.set(key, {
          id:          dbItem.id_buruan,
          no:          '-',
          penyuluh:    '-',
          pendamping:  '-',
          kecamatan:   (dbItem.kecamatan_nama || '').toUpperCase(),
          kelurahan:   (dbItem.kelurahan_nama || '').toUpperCase(),
          rw:          '-',
          namaKelom:   dbItem.nama,
          alamat:      dbItem.alamat || '',
          tahun:       '-',
          lat:         !isNaN(dbLat) ? dbLat : null,
          lng:         !isNaN(dbLng) ? dbLng : null,
          komoditas:   komoditasString,
          komoditi:    dbItem.bahan_baku || [], // for AdminDashboard usage
          keterangan:  'LENGKAP', // asumsikan lengkap jika sudah masuk DB
          fromDB:      true,
        });
      }
    });
  }

  // To be compatible with AdminDashboard, we should ensure the object structure matches
  // AdminDashboard expects: { id, nama, kecamatan, kelurahan, alamat, lat, lng, komoditi: [{jenis, komoditi, total}] }
  // We already mapped id, kecamatan, kelurahan, lat, lng. We just need to map namaKelom to nama.
  return Array.from(mergedMap.values()).map(item => ({
    ...item,
    nama: item.namaKelom // AdminDashboard uses 'nama'
  }));
}
