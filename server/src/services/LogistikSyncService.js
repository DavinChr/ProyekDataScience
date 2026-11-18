// Service untuk sinkronisasi dataset PostgreSQL ke modul optimasi logistik & rute MBG
// Menjamin tidak ada koordinat NULL agar CVRPTW & CPMP tidak crash (0 infs / NaNs).

const fs = require('fs');
const path = require('path');
const pool = require('../database/connection');
const centroids = require('../constants/kelurahanCentroids.json');

// Direktori penyimpanan file dataset modul logistik (tersedia di server lokal & volume Docker)
const LOGISTIK_STORAGE_DIR = path.resolve(__dirname, '../../storage/logistik');
const CONSTANTS_LOGISTIK_DIR = path.resolve(__dirname, '../constants/logistik');
const WORKSPACE_DIR = path.resolve(__dirname, '../../../Azriel/Perangkat-Lunak-Optimasi-Logistik-MBG-main');
const MASTER_SEKOLAH_PATH = path.resolve(__dirname, '../../../analisis/output_bersih/master_sekolah.csv');

const CSV_DATASET_NAME = 'Data_Logistik_MBG_Final.csv';
const CSV_YAYASAN_NAME = 'Data_Yayasan_SPPG.csv';
const CSV_DATASET_PATH = path.join(LOGISTIK_STORAGE_DIR, CSV_DATASET_NAME);
const CSV_YAYASAN_PATH = path.join(LOGISTIK_STORAGE_DIR, CSV_YAYASAN_NAME);

function getResolvedPaths() {
  const storageDataset = CSV_DATASET_PATH;
  const storageYayasan = CSV_YAYASAN_PATH;
  const constantsDataset = path.join(CONSTANTS_LOGISTIK_DIR, CSV_DATASET_NAME);
  const constantsYayasan = path.join(CONSTANTS_LOGISTIK_DIR, CSV_YAYASAN_NAME);
  const workspaceDataset = path.join(WORKSPACE_DIR, CSV_DATASET_NAME);
  const workspaceYayasan = path.join(WORKSPACE_DIR, CSV_YAYASAN_NAME);

  let activeDataset = storageDataset;
  if (!fs.existsSync(activeDataset)) {
    if (fs.existsSync(constantsDataset)) {
      activeDataset = constantsDataset;
    } else if (fs.existsSync(workspaceDataset)) {
      activeDataset = workspaceDataset;
    }
  }

  let activeYayasan = storageYayasan;
  if (!fs.existsSync(activeYayasan)) {
    if (fs.existsSync(constantsYayasan)) {
      activeYayasan = constantsYayasan;
    } else if (fs.existsSync(workspaceYayasan)) {
      activeYayasan = workspaceYayasan;
    }
  }

  return {
    storageDataset,
    storageYayasan,
    constantsDataset,
    constantsYayasan,
    workspaceDataset,
    workspaceYayasan,
    activeDataset,
    activeYayasan,
  };
}

// Helper normalisasi nama untuk pencocokan teks
function norm(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

// Helper escape CSV cell dengan proteksi CSV / Formula Injection (DDE)
function escapeCsv(val) {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  // Cegah CSV Formula Injection jika nilai diawali karakter =, +, -, @, \t, \r
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

// Helper parser baris CSV dengan dukungan tanda kutip
function parseCsvLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += c;
    }
  }
  result.push(cur.trim());
  return result;
}

// Muat kamus sekolah master geocoded jika tersedia
let masterSekolahCache = null;
function getMasterSekolah() {
  if (masterSekolahCache) return masterSekolahCache;
  const map = new Map();
  try {
    if (fs.existsSync(MASTER_SEKOLAH_PATH)) {
      const content = fs.readFileSync(MASTER_SEKOLAH_PATH, 'utf8');
      const lines = content.split('\n');
      for (let i = 1; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;
        const parts = line.split(',');
        if (parts.length >= 3) {
          const nameKey = norm(parts[0]);
          const lat = parseFloat(parts[1]);
          const lng = parseFloat(parts[2]);
          if (nameKey && !isNaN(lat) && !isNaN(lng)) {
            map.set(nameKey, { lat, lng });
          }
        }
      }
    }
  } catch (err) {
    console.warn('[LogistikSyncService] Gagal memuat master_sekolah.csv:', err.message);
  }
  masterSekolahCache = map;
  return map;
}

// Cari kelurahan dari teks alamat jika id_kelurahan belum terisi di DB
function extractKelurahanFromText(text) {
  if (!text) return null;
  const lower = text.toLowerCase();
  for (const [kelName, data] of Object.entries(centroids)) {
    if (lower.includes(kelName)) {
      return { kelName, data };
    }
  }
  return null;
}

class LogistikSyncService {
  /**
   * Mengambil status terkini sinkronisasi dataset modul logistik
   */
  static async getStatus() {
    const paths = getResolvedPaths();
    let csvExists = false;
    let csvMtime = null;
    let csvRows = 0;
    let csvUniqueSppg = 0;

    if (fs.existsSync(paths.activeDataset)) {
      csvExists = true;
      const stats = fs.statSync(paths.activeDataset);
      csvMtime = stats.mtime;

      try {
        const content = fs.readFileSync(paths.activeDataset, 'utf8');
        const lines = content.split('\n').filter(l => l.trim().length > 0);
        csvRows = Math.max(0, lines.length - 1);

        const sppgSet = new Set();
        for (let i = 1; i < lines.length; i++) {
          const cols = parseCsvLine(lines[i]);
          if (cols[1]) sppgSet.add(cols[1]);
        }
        csvUniqueSppg = sppgSet.size;
      } catch (e) {
        // Abaikan galat parsing ringan
      }
    }

    // Ambil statistik dari database
    let dbTotalSppg = 0;
    let dbTotalSasaran = 0;
    try {
      const dbSppgRes = await pool.query('SELECT count(*) FROM sppg WHERE datedeleted IS NULL');
      const dbSasaranRes = await pool.query('SELECT count(*) FROM sasaran WHERE datedeleted IS NULL AND id_sppg IS NOT NULL');
      dbTotalSppg = parseInt(dbSppgRes.rows[0].count, 10);
      dbTotalSasaran = parseInt(dbSasaranRes.rows[0].count, 10);
    } catch (_) {}

    return {
      csvExists,
      csvMtime,
      csvRows,
      csvUniqueSppg,
      dbTotalSppg,
      dbTotalSasaran,
      isUpToDate: csvRows >= dbTotalSasaran && csvUniqueSppg >= dbTotalSppg,
    };
  }

  /**
   * Mengambil ringkasan data logistik dan daftar SPPG terpetakan untuk dashboard UI
   */
  static async getSummary() {
    const paths = getResolvedPaths();
    if (!fs.existsSync(paths.activeDataset)) {
      return {
        totalSppg: 0,
        totalSasaran: 0,
        totalPorsi: 0,
        sppgList: [],
      };
    }

    const content = fs.readFileSync(paths.activeDataset, 'utf8');
    const lines = content.split('\n').filter(l => l.trim().length > 0);

    const sppgAgg = new Map();
    let totalPorsiAll = 0;

    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (cols.length < 14) continue;

      const sppgNama = cols[1];
      const kecamatan = cols[2];
      const alamatSppg = cols[3];
      const latSppg = parseFloat(cols[4]) || 0;
      const lonSppg = parseFloat(cols[5]) || 0;
      const porsi = parseInt(cols[13], 10) || 0;

      totalPorsiAll += porsi;

      if (!sppgAgg.has(sppgNama)) {
        sppgAgg.set(sppgNama, {
          nama: sppgNama,
          kecamatan,
          alamat: alamatSppg,
          lat: latSppg,
          lon: lonSppg,
          totalSasaran: 0,
          totalPorsi: 0,
        });
      }

      const rec = sppgAgg.get(sppgNama);
      rec.totalSasaran += 1;
      rec.totalPorsi += porsi;
    }

    const sppgList = Array.from(sppgAgg.values()).map(s => {
      // Estimasi kebutuhan armada pengantaran
      // Motor keranjang: kapasitas ~250 porsi
      // Triseda (Roda 3): kapasitas ~800 porsi
      // Mobil box / pickup: kapasitas ~2000 porsi
      const mobilBox = Math.floor(s.totalPorsi / 2000);
      const sisa1 = s.totalPorsi % 2000;
      const triseda = Math.floor(sisa1 / 800);
      const sisa2 = sisa1 % 800;
      const motor = Math.ceil(sisa2 / 250);

      return {
        ...s,
        estimasiArmada: {
          mobilBox,
          triseda,
          motor: Math.max(1, motor),
        },
      };
    });

    return {
      totalSppg: sppgList.length,
      totalSasaran: Math.max(0, lines.length - 1),
      totalPorsi: totalPorsiAll,
      sppgList: sppgList.sort((a, b) => a.nama.localeCompare(b.nama)),
    };
  }

  /**
   * Mengambil daftar sasaran sekolah untuk SPPG tertentu
   */
  static async getAssignments(sppgName) {
    const paths = getResolvedPaths();
    if (!fs.existsSync(paths.activeDataset)) return [];

    const content = fs.readFileSync(paths.activeDataset, 'utf8');
    const lines = content.split('\n').filter(l => l.trim().length > 0);
    const target = (sppgName || '').trim().toLowerCase();

    const list = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = parseCsvLine(lines[i]);
      if (cols.length < 16) continue;

      const currentSppg = (cols[1] || '').trim();
      if (target && currentSppg.toLowerCase() !== target) continue;

      list.push({
        no: cols[0],
        sppgNama: cols[1],
        sppgKecamatan: cols[2],
        sppgAlamat: cols[3],
        sppgLat: parseFloat(cols[4]),
        sppgLon: parseFloat(cols[5]),
        sekolahId: cols[6],
        sekolahNama: cols[7],
        sekolahAlamat: cols[8],
        sekolahLat: parseFloat(cols[9]),
        sekolahLon: parseFloat(cols[10]),
        skorFuzzy: parseFloat(cols[11]),
        sumberKoordinat: cols[12],
        jumlahPorsi: parseInt(cols[13], 10) || 0,
        jamMakan1: cols[14],
        jamMakan2: cols[15],
      });
    }

    return list;
  }

  /**
   * Sinkronkan data dari PostgreSQL langsung ke berkas CSV modul logistik
   */
  static async syncDataToLogistik() {
    // 1. Ambil seluruh data SPPG aktif
    const sppgQuery = `
      SELECT
        s.id_sppg,
        s.nama,
        s.alamat,
        s.latitude,
        s.longitude,
        s.nama_yayasan,
        COALESCE(kec.nama, 'Kota Bandung') AS kecamatan_nama,
        COALESCE(kel.nama, '') AS kelurahan_nama
      FROM sppg s
      LEFT JOIN kelurahan kel ON s.id_kelurahan = kel.id_kelurahan
      LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
      WHERE s.datedeleted IS NULL
      ORDER BY s.nama
    `;
    const sppgRes = await pool.query(sppgQuery);
    const sppgMap = new Map();
    const yayasanRows = [['Nama SPPG', 'Nama Yayasan']];

    for (const s of sppgRes.rows) {
      let lat = s.latitude ? parseFloat(s.latitude) : null;
      let lon = s.longitude ? parseFloat(s.longitude) : null;

      // Fallback koordinat SPPG jika NULL
      if (lat === null || lon === null || isNaN(lat) || isNaN(lon)) {
        const kelKey = norm(s.kelurahan_nama);
        if (centroids[kelKey]) {
          lat = centroids[kelKey].lat;
          lon = centroids[kelKey].lng;
        } else {
          lat = -6.917464;
          lon = 107.609311;
        }
      }

      sppgMap.set(s.id_sppg, {
        nama: s.nama,
        alamat: s.alamat || 'Kota Bandung',
        kecamatan: s.kecamatan_nama || 'Kota Bandung',
        lat,
        lon,
        yayasan: s.nama_yayasan || `Yayasan Mitra ${s.nama}`,
      });

      yayasanRows.push([escapeCsv(s.nama), escapeCsv(s.nama_yayasan || '-')]);
    }

    // 2. Ambil seluruh data Sasaran (Sekolah) aktif yang memiliki SPPG pengirim
    const sasaranQuery = `
      SELECT
        sa.id_sasaran,
        sa.nama,
        sa.alamat,
        sa.latitude,
        sa.longitude,
        sa.jumlahporsi,
        sa.id_sppg,
        COALESCE(kel.nama, '') AS kelurahan_nama,
        COALESCE(kec.nama, '') AS kecamatan_nama
      FROM sasaran sa
      LEFT JOIN kelurahan kel ON sa.id_kelurahan = kel.id_kelurahan
      LEFT JOIN kecamatan kec ON kel.id_kecamatan = kec.id_kecamatan
      WHERE sa.datedeleted IS NULL AND sa.id_sppg IS NOT NULL
      ORDER BY sa.id_sppg, sa.nama
    `;
    const sasaranRes = await pool.query(sasaranQuery);
    const masterSekolah = getMasterSekolah();

    let coordsFromDb = 0;
    let coordsFromMaster = 0;
    let coordsFromCentroid = 0;
    let coordsFromFallback = 0;

    const datasetRows = [
      [
        'No',
        'Nama SPPG',
        'Kecamatan_SPPG',
        'Alamat_SPPG',
        'Lat_SPPG',
        'Long_SPPG',
        'ID_Sekolah',
        'Nama_Sekolah',
        'Alamat_Sekolah',
        'Lat_Sekolah',
        'Long_Sekolah',
        'skor_fuzzy',
        'sumber_koordinat',
        'Jumlah_Siswa',
        'Jam makan 1',
        'Jam makan 2',
      ],
    ];

    let rowNumber = 1;
    for (const r of sasaranRes.rows) {
      const sppg = sppgMap.get(r.id_sppg);
      if (!sppg) continue;

      let lat = r.latitude ? parseFloat(r.latitude) : null;
      let lon = r.longitude ? parseFloat(r.longitude) : null;
      let sumber = 'Database';
      let skorFuzzy = 1.0;

      // 5-Tier Fallback Resolusi Koordinat
      if (lat !== null && lon !== null && !isNaN(lat) && !isNaN(lon) && Math.abs(lat) > 0.1) {
        coordsFromDb++;
      } else {
        const nameKey = norm(r.nama);
        if (masterSekolah.has(nameKey)) {
          const match = masterSekolah.get(nameKey);
          lat = match.lat;
          lon = match.lng;
          sumber = 'Master Geocode';
          skorFuzzy = 0.90;
          coordsFromMaster++;
        } else {
          const kelKey = norm(r.kelurahan_nama);
          if (centroids[kelKey]) {
            lat = centroids[kelKey].lat;
            lon = centroids[kelKey].lng;
            sumber = 'Centroid Kelurahan';
            skorFuzzy = 0.70;
            coordsFromCentroid++;
          } else {
            const textMatch = extractKelurahanFromText(r.alamat);
            if (textMatch) {
              lat = textMatch.data.lat;
              lon = textMatch.data.lng;
              sumber = 'Centroid Alamat';
              skorFuzzy = 0.65;
              coordsFromCentroid++;
            } else {
              lat = sppg.lat + (Math.random() - 0.5) * 0.005;
              lon = sppg.lon + (Math.random() - 0.5) * 0.005;
              sumber = 'Estimasi Wilayah SPPG';
              skorFuzzy = 0.50;
              coordsFromFallback++;
            }
          }
        }
      }

      const porsi = parseInt(r.jumlahporsi, 10) || 100;
      const jamMakan1 = '09:30';
      const jamMakan2 = porsi > 500 ? '12:00' : '-';
      const idSekolah = `${r.nama} | ${lat.toFixed(6)}, ${lon.toFixed(6)}`;

      datasetRows.push([
        rowNumber++,
        escapeCsv(sppg.nama),
        escapeCsv(sppg.kecamatan),
        escapeCsv(sppg.alamat),
        lat.toFixed(8),
        lon.toFixed(8),
        escapeCsv(idSekolah),
        escapeCsv(r.nama),
        escapeCsv(r.alamat || `Kelurahan ${r.kelurahan_nama || sppg.kecamatan}, Kota Bandung`),
        lat.toFixed(8),
        lon.toFixed(8),
        skorFuzzy.toFixed(2),
        escapeCsv(sumber),
        porsi,
        escapeCsv(jamMakan1),
        escapeCsv(jamMakan2),
      ]);
    }

    const paths = getResolvedPaths();
    const filesWritten = [];

    // Tulis ke direktori penyimpanan server (paling stabil)
    if (!fs.existsSync(LOGISTIK_STORAGE_DIR)) {
      fs.mkdirSync(LOGISTIK_STORAGE_DIR, { recursive: true });
    }
    const csvContent = datasetRows.map(row => row.join(',')).join('\n');
    const yayasanContent = yayasanRows.map(row => row.join(',')).join('\n');

    fs.writeFileSync(paths.storageDataset, csvContent, 'utf8');
    fs.writeFileSync(paths.storageYayasan, yayasanContent, 'utf8');
    filesWritten.push(paths.storageDataset, paths.storageYayasan);

    // Tulis juga ke workspace jika direktori tersedia
    if (fs.existsSync(WORKSPACE_DIR)) {
      fs.writeFileSync(paths.workspaceDataset, csvContent, 'utf8');
      fs.writeFileSync(paths.workspaceYayasan, yayasanContent, 'utf8');
      filesWritten.push(paths.workspaceDataset, paths.workspaceYayasan);
    }

    return {
      success: true,
      totalSPPG: sppgMap.size,
      totalSasaran: datasetRows.length - 1,
      stats: {
        coordsFromDb,
        coordsFromMaster,
        coordsFromCentroid,
        coordsFromFallback,
        totalResolvedWith100PercentCoords: datasetRows.length - 1,
      },
      filesWritten,
      syncedAt: new Date().toISOString(),
    };
  }

  // Alias untuk kompatibilitas ke belakang
  static async syncDataToAzriel() {
    return this.syncDataToLogistik();
  }
}

module.exports = LogistikSyncService;
