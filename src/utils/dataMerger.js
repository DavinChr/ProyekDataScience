// Menggabungkan data Buruan SAE dari CSV statis dengan data dari Database
// Data dari Database menimpa koordinat dan komoditas dari CSV jika nama kebun cocok

import Papa from 'papaparse';

export function mergeBuruanSaeData(csvRaw, dbRaw) {
  // 1. Parse berkas CSV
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

  // 2. Buat map index berdasarkan nama kebun
  const mergedMap = new Map();
  csvData.forEach(item => {
    const key = item.namaKelom.toLowerCase().trim();
    mergedMap.set(key, item);
  });

  // 3. Timpa atau tambahkan data dari Database
  if (Array.isArray(dbRaw)) {
    dbRaw.forEach(dbItem => {
      const key = (dbItem.nama || '').toLowerCase().trim();
      if (!key) return;

      let komoditasString = '';
      if (Array.isArray(dbItem.bahan_baku)) {
        const komoditasArray = dbItem.bahan_baku.map(k => k.nama || '').filter(Boolean);
        komoditasString = komoditasArray.join(', ');
      }

      const dbLat = parseFloat(dbItem.latitude);
      const dbLng = parseFloat(dbItem.longitude);

      if (mergedMap.has(key)) {
        const existing = mergedMap.get(key);
        existing.id = dbItem.id_buruan;
        existing.lat = !isNaN(dbLat) ? dbLat : existing.lat;
        existing.lng = !isNaN(dbLng) ? dbLng : existing.lng;
        existing.alamat = dbItem.alamat || '';
        if (komoditasString) {
          existing.komoditas = komoditasString;
        }
        existing.komoditi = dbItem.bahan_baku || [];
        existing.fromDB = true;
      } else {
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
          komoditi:    dbItem.bahan_baku || [],
          keterangan:  'LENGKAP',
          fromDB:      true,
        });
      }
    });
  }

  return Array.from(mergedMap.values()).map(item => ({
    ...item,
    nama: item.namaKelom
  }));
}
