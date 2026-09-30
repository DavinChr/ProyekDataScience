// DataWarehouse.jsx — Pusat State & Data Terintegrasi (Single Source of Truth)
// Mengelola data PostgreSQL (SPPG, Sasaran, Relasi, Pasar, Koperasi, Buruan SAE),
// data analitik CSV, state tema UI, operasi mutasi CRUD, serta notifikasi toast.

import React, {
  createContext, useContext, useMemo, useState, useEffect, useCallback, useRef,
} from 'react';
import Papa from 'papaparse';

// Domain-specific API files (apiClient.js is the shared base)
import { apiFetch } from '../api/apiClient';
import { importExcel as importExcelApi, importExcelV2 as importExcelV2Api, exportExcel as exportExcelApi } from '../api/map.api';
import { getKelurahan, getKecamatan } from '../api/dashboard.api';

// Data analitik & GIS statis tetap dari CSV (belum ada tabel di DB)
import metrikRaw from '../data/perbaikan_metrik.csv?raw';
import outlierRaw from '../data/outlier_sekolah.csv?raw';
import jarakOptimalRaw from '../data/jarak_optimal.csv?raw';
import fsvaRaw from '../data/fsva.csv?raw';
// buruan_sae.csv dan mergeBuruanSaeData tidak lagi digunakan — data 100% dari DB

//Fallback data builder dari CSV lokal saat PostgreSQL / Backend tidak terhubung------
import mainDataRaw from '../data/main_data.csv?raw';
import buruanSaeRaw from '../data/buruan_sae.csv?raw';
//------------------------------

const DataWarehouseContext = createContext(null);
const USE_STATIC_DATA = import.meta.env.VITE_USE_STATIC_DATA !== 'false';

// Helpers
const parseCSV = (raw) => {
  if (!raw) return [];
  try { return Papa.parse(raw, { header: true, skipEmptyLines: true }).data || []; }
  catch (e) { console.error('CSV Parse Error:', e); return []; }
};

const toFloat = (v) => {
  if (v === undefined || v === null || v === '') return NaN;
  return parseFloat(String(v).replace(',', '.'));
};

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371, dLt = ((lat2 - lat1) * Math.PI) / 180,
    dLn = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(dLt / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLn / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

//Fallback data builder dari CSV lokal saat PostgreSQL / Backend tidak terhubung------
const buildFallbackData = () => {
  const parsedMain = parseCSV(mainDataRaw);
  const parsedBuruan = parseCSV(buruanSaeRaw);

  const sppgMap = new Map();
  const sasaranList = [];
  const relationsList = [];

  parsedMain.forEach((row, idx) => {
    const sppgNama = row['Nama SPPG']?.trim();
    const sekNama = row['Sekolah']?.trim();
    if (!sppgNama) return;

    if (!sppgMap.has(sppgNama)) {
      sppgMap.set(sppgNama, {
        id_sppg: sppgMap.size + 1,
        nama: sppgNama,
        nama_kepala: row['Nama Ka SPPG'] || '',
        kecamatan_nama: row['Kecamatan'] || '',
        kelurahan_nama: '',
        alamat: row['Alamat Dapur'] || '',
        latitude: toFloat(row['Lat_SPPG']),
        longitude: toFloat(row['Long_SPPG']),
        isactive: row['Is_Activate'] !== 'FALSE' && row['Is_Activate'] !== false,
      });
    }

    const currentSPPG = sppgMap.get(sppgNama);

    if (sekNama) {
      const latSek = toFloat(row['Lat_Sekolah']);
      const lngSek = toFloat(row['Long_Sekolah']);
      const latSPPG = currentSPPG.latitude;
      const lngSPPG = currentSPPG.longitude;

      sasaranList.push({
        id_sasaran: idx + 1,
        nama: sekNama,
        alamat: row['Alamat'] || '',
        latitude: latSek,
        longitude: lngSek,
        sppg_nama: sppgNama,
        id_sppg: currentSPPG.id_sppg,
        jumlahporsi: parseInt(row['Jumlah Siswa']) || 0,
        kecamatan_nama: row['Kecamatan'] || '',
        kelurahan_nama: '',
        isactive: row['Is_Activate'] !== 'FALSE' && row['Is_Activate'] !== false,
      });

      if (!isNaN(latSPPG) && !isNaN(lngSPPG) && !isNaN(latSek) && !isNaN(lngSek)) {
        relationsList.push({
          namaSPPG: sppgNama,
          namaKaSPPG: row['Nama Ka SPPG'] || '',
          kecamatan: row['Kecamatan'] || '',
          alamatDapur: row['Alamat Dapur'] || '',
          latSPPG,
          lngSPPG,
          namaSekolah: sekNama,
          alamatSekolah: row['Alamat'] || '',
          latSek,
          lngSek,
          jumlahSiswa: parseInt(row['Jumlah Siswa']) || 0,
          isActive: row['Is_Activate'] !== 'FALSE' && row['Is_Activate'] !== false,
        });
      }
    }
  });

  const buruanList = parsedBuruan.map((b, idx) => ({
    id_buruan: b['ogc_fid'] || b['no.'] || idx + 1,
    nama: b['nama kelom'] || `Buruan SAE #${idx + 1}`,
    alamat: '',
    latitude: toFloat(b['lat']),
    longitude: toFloat(b['long']),
    kecamatan_nama: b['kecamatan'] || '',
    kelurahan_nama: b['kelurahan'] || '',
    isactive: true,
    rw: b['rw'] || '-',
    tahun: b['tahun'] || '-',
    penyuluh: b['penyuluh'] || '-',
    pendamping: b['pendamping'] || '-',
    bahan_baku: (b['komoditas'] || '').split(',').map(k => ({ nama: k.trim() })).filter(k => k.nama),
  }));

  const mockPasar = [
    { id_pasar: 1, id: 1, nama: 'Pasar Baru Trade Center', kecamatan_nama: 'Andir', kecamatan: 'Andir', alamat: 'Jl. Otto Iskandardinata No.70', latitude: -6.9179, longitude: 107.6033, lat: -6.9179, lng: 107.6033 },
    { id_pasar: 2, id: 2, nama: 'Pasar Ciroyom', kecamatan_nama: 'Andir', kecamatan: 'Andir', alamat: 'Jl. Ciroyom No.1', latitude: -6.9137, longitude: 107.5872, lat: -6.9137, lng: 107.5872 },
    { id_pasar: 3, id: 3, nama: 'Pasar Kosambi', kecamatan_nama: 'Sumur Bandung', kecamatan: 'Sumur Bandung', alamat: 'Jl. Jend. A. Yani No.221', latitude: -6.9192, longitude: 107.6256, lat: -6.9192, lng: 107.6256 },
    { id_pasar: 4, id: 4, nama: 'Pasar Sederhana', kecamatan_nama: 'Sukajadi', kecamatan: 'Sukajadi', alamat: 'Jl. Jurang No.1', latitude: -6.8913, longitude: 107.5975, lat: -6.8913, lng: 107.5975 },
    { id_pasar: 5, id: 5, nama: 'Pasar Kiaracondong', kecamatan_nama: 'Kiaracondong', kecamatan: 'Kiaracondong', alamat: 'Jl. Stasiun Kiaracondong', latitude: -6.9255, longitude: 107.6471, lat: -6.9255, lng: 107.6471 },
  ];

  const mockKoperasi = [
    { id_koperasi: 1, id: 1, nama: 'Koperasi Merah Putih Sukasari', kecamatan_nama: 'Sukasari', kecamatan: 'Sukasari', alamat: 'Jl. Gegerkalong Hilir', latitude: -6.8722, longitude: 107.5891, lat: -6.8722, lng: 107.5891 },
    { id_koperasi: 2, id: 2, nama: 'Koperasi Merah Putih Coblong', kecamatan_nama: 'Coblong', kecamatan: 'Coblong', alamat: 'Jl. Dago No.120', latitude: -6.8865, longitude: 107.6152, lat: -6.8865, lng: 107.6152 },
    { id_koperasi: 3, id: 3, nama: 'Koperasi Merah Putih Lengkong', kecamatan_nama: 'Lengkong', kecamatan: 'Lengkong', alamat: 'Jl. Buah Batu No.85', latitude: -6.9321, longitude: 107.6224, lat: -6.9321, lng: 107.6224 },
  ];

  return {
    sppg: Array.from(sppgMap.values()),
    sasaran: sasaranList,
    relations: relationsList,
    buruan: buruanList,
    pasar: mockPasar,
    koperasi: mockKoperasi,
  };
};
//----------------------

// Provider
export function DataWarehouseProvider({ children }) {

  // Reactive data version (increments on every successful mutation)
  const [dataVersion, setDataVersion] = useState(0);
  const [lastMutationEvent, setLastMutationEvent] = useState(null);

  // Toast notification queue
  const [toasts, setToasts] = useState([]);
  const toastIdRef = useRef(0);

  const addToast = useCallback((message, type = 'info', duration = 5000) => {
    const id = ++toastIdRef.current;
    setToasts(prev => [...prev, { id, message, type, duration }]);
    return id;
  }, []);

  const removeToast = useCallback((id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  }, []);

  // Theme
  const [theme, setTheme] = useState(() =>
    localStorage.getItem('mbg-theme') || 'light'
  );
  const toggleTheme = useCallback(() => {
    setTheme(prev => {
      const next = prev === 'light' ? 'dark' : 'light';
      localStorage.setItem('mbg-theme', next);
      return next;
    });
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  // Selected map entity (for FloatingInfoPanel)
  const [selectedEntity, setSelectedEntity] = useState(null);
  const clearSelected = useCallback(() => setSelectedEntity(null), []);

  // Loading & Error state
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState(null);

  // Core data dari PostgreSQL
  const [rawSPPG, setRawSPPG] = useState([]);
  const [rawSasaran, setRawSasaran] = useState([]);
  const [rawRelations, setRawRelations] = useState([]);
  const [rawPasar, setRawPasar] = useState([]);
  const [rawKoperasi, setRawKoperasi] = useState([]);
  const [rawBuruanSae, setRawBuruanSae] = useState([]);

  // Referensi wilayah untuk autocomplete dropdown
  const [kelurahanList, setKelurahanList] = useState([]);
  const [kecamatanList, setKecamatanList] = useState([]);

  const [isOfflineMode, setIsOfflineMode] = useState(false);
  const offlineToastShownRef = useRef(false);

  const applyFallbackData = useCallback(() => {
    const fallback = buildFallbackData();
    setRawSPPG(fallback.sppg);
    setRawSasaran(fallback.sasaran);
    setRawRelations(fallback.relations);
    setRawBuruanSae(fallback.buruan);
    setRawPasar(fallback.pasar);
    setRawKoperasi(fallback.koperasi);
    setKelurahanList([]);
    setKecamatanList([]);
    setIsOfflineMode(true);
    setDbError(null);
  }, []);

  // Fungsi fetch dari API dengan auto-fallback ke CSV lokal
  const fetchAll = useCallback(async (mutationEvent = null) => {
    setLoading(true);
    setDbError(null);
    if (USE_STATIC_DATA) {
      applyFallbackData();
      if (!offlineToastShownRef.current) {
        addToast('Mode Offline Aktif: Menampilkan data lokal (CSV).', 'info', 6000);
        offlineToastShownRef.current = true;
      }
      setLoading(false);
      return;
    }

    try {
      const [sppgRes, sasaranRes, relRes, pasarRes, kopRes, buruanRes, kelRes, kecRes] = await Promise.all([
        apiFetch('/sppg'),
        apiFetch('/sasaran'),
        apiFetch('/relations'),
        apiFetch('/pasar'),
        apiFetch('/koperasi'),
        apiFetch('/buruan-sae'),
        getKelurahan(),
        getKecamatan(),
      ]);
      setRawSPPG(Array.isArray(sppgRes) ? sppgRes : (sppgRes?.data ?? []));
      setRawSasaran(Array.isArray(sasaranRes) ? sasaranRes : (sasaranRes?.data ?? []));
      setRawRelations(Array.isArray(relRes) ? relRes : (relRes?.data ?? []));
      setRawPasar(Array.isArray(pasarRes) ? pasarRes : (pasarRes?.data ?? []));
      setRawKoperasi(Array.isArray(kopRes) ? kopRes : (kopRes?.data ?? []));
      setRawBuruanSae(Array.isArray(buruanRes) ? buruanRes : (buruanRes?.data ?? []));
      setKelurahanList(Array.isArray(kelRes) ? kelRes : (kelRes?.kelurahan || []));
      setKecamatanList(Array.isArray(kecRes) ? kecRes : (kecRes?.kecamatan || []));
      setIsOfflineMode(false);
      // Bump data version for reactive map re-rendering
      if (mutationEvent) {
        setDataVersion(v => v + 1);
        setLastMutationEvent({ ...mutationEvent, timestamp: Date.now() });
      }
    } catch (err) {
      console.warn('[DataWarehouse] Gagal fetch dari API / Database offline. Mengaktifkan fallback CSV lokal:', err.message);
      applyFallbackData();
      if (!offlineToastShownRef.current) {
        addToast('Mode Offline Aktif: Menampilkan data lokal (CSV) karena server database belum terhubung.', 'info', 6000);
        offlineToastShownRef.current = true;
      }
    } finally {
      setLoading(false);
    }
  }, [addToast, applyFallbackData]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // Helper: pencarian id_kelurahan secara fleksibel dari nama kelurahan & kecamatan
  const resolveKelurahanId = useCallback((kelName, kecName) => {
    if (!kelName || !kelurahanList || kelurahanList.length === 0) return null;
    const cleanKel = String(kelName).trim().toLowerCase();
    const cleanKec = kecName ? String(kecName).trim().toLowerCase() : null;

    // 1. Cari exact match kelurahan + kecamatan
    if (cleanKec) {
      const found = kelurahanList.find(k => {
        const kKel = (k.nama || k.kelurahan_nama || '').trim().toLowerCase();
        const kKec = (k.kecamatan_nama || '').trim().toLowerCase();
        return kKel === cleanKel && kKec === cleanKec;
      });
      if (found) return found.id_kelurahan;
    }

    // 2. Cari exact match kelurahan saja
    const foundKel = kelurahanList.find(k => {
      const kKel = (k.nama || k.kelurahan_nama || '').trim().toLowerCase();
      return kKel === cleanKel;
    });
    if (foundKel) return foundKel.id_kelurahan;

    // 3. Cari partial match (misal kelurahan ada prefix 'Kel. ')
    const foundPartial = kelurahanList.find(k => {
      const kKel = (k.nama || k.kelurahan_nama || '').trim().toLowerCase();
      return kKel.includes(cleanKel) || cleanKel.includes(kKel);
    });
    return foundPartial ? foundPartial.id_kelurahan : null;
  }, [kelurahanList]);

  // SPPG Data (dari PostgreSQL) — termasuk kolom yayasan & kelurahan
  const sppgData = useMemo(() =>
    (Array.isArray(rawSPPG) ? rawSPPG : []).map(s => ({
      id: s.id_sppg,
      nama: s.nama,
      namaKa: s.nama_kepala || '',
      namaYayasan: s.nama_yayasan || '',
      emailKa: s.email_kepala || '',
      nohpKa: s.nohp_kepala || '',
      kecamatan: s.kecamatan_nama || '',
      kelurahan: s.kelurahan_nama || '',
      id_kelurahan: s.id_kelurahan || null,
      alamat: s.alamat || '',
      lat: toFloat(s.latitude) || NaN,
      lng: toFloat(s.longitude) || NaN,
      isActive: s.isactive,
      kapasitas: null,  // akan di-join dengan metrikSPPG di bawah
      imageUrl: null,
      custom: false,
    })),
    [rawSPPG]);

  // Sasaran/Sekolah Data (dari PostgreSQL) — termasuk tanggal pemberian & kelurahan
  const sekolahData = useMemo(() =>
    (Array.isArray(rawSasaran) ? rawSasaran : []).map(s => ({
      id: s.id_sasaran,
      nama: s.nama,
      alamat: s.alamat || '',
      lat: toFloat(s.latitude) || NaN,
      lng: toFloat(s.longitude) || NaN,
      namaSPPG: s.sppg_nama || '',
      id_sppg: s.id_sppg || null,
      jumlahSiswa: parseInt(s.jumlahporsi) || 0,
      tanggalPemberian: s.tanggal_pemberian || null,
      isActive: s.isactive,
      isactive: s.isactive,
      kecamatan: s.kecamatan_nama || '',
      kelurahan: s.kelurahan_nama || '',
      id_kelurahan: s.id_kelurahan || null,
      imageUrl: null,
      custom: false,
    })),
    [rawSasaran]);

  // Relations Data (dari PostgreSQL)
  const relationsData = useMemo(() =>
    (Array.isArray(rawRelations) ? rawRelations : []).map((d, idx) => {
      const latSPPG = toFloat(d.latSPPG), lngSPPG = toFloat(d.lngSPPG);
      const latSek = toFloat(d.latSek), lngSek = toFloat(d.lngSek);
      if (isNaN(latSPPG) || isNaN(lngSPPG) || isNaN(latSek) || isNaN(lngSek)) return null;
      return {
        id: idx,
        namaSPPG: d.namaSPPG || '',
        namaKaSPPG: d.namaKaSPPG || '',
        kecamatan: d.kecamatan || '',
        alamatDapur: d.alamatDapur || '',
        latSPPG, lngSPPG,
        namaSekolah: d.namaSekolah || '',
        alamatSekolah: d.alamatSekolah || '',
        latSek, lngSek,
        jumlahSiswa: parseInt(d.jumlahSiswa) || 0,
        jamMakan: null,
        keterangan: '',
        jarakRuteKm: haversine(latSPPG, lngSPPG, latSek, lngSek),
        estimasiMenit: null,
        isActive: d.isActive !== false && d.isActive !== 'false',
      };
    }).filter(Boolean),
    [rawRelations]);

  // METRICS TABLE: metrikSPPG
  const metrikSPPG = useMemo(() => {
    const rawMetrics = parseCSV(metrikRaw);

    const normalizeName = (str) => {
      if (!str) return '';
      return str.toLowerCase()
        .replace(/_yayasan.*_/g, '')
        .replace(/kecamatan\s+/g, '')
        .replace(/kota bandung\s+/g, '')
        .replace(/sppg\s+/g, '')
        .replace(/[^a-z0-9]/g, '')
        .trim();
    };

    const csvLookupMap = new Map();
    rawMetrics.forEach(d => {
      const norm = normalizeName(d['SPPG']);
      if (norm) csvLookupMap.set(norm, d);
    });

    const sppgStatsMap = {};
    relationsData.filter(r => r.isActive).forEach(r => {
      if (!sppgStatsMap[r.namaSPPG]) {
        sppgStatsMap[r.namaSPPG] = { totalJarak: 0, count: 0, totalSiswa: 0 };
      }
      sppgStatsMap[r.namaSPPG].totalJarak += (r.jarakRuteKm || 0);
      sppgStatsMap[r.namaSPPG].count += 1;
      sppgStatsMap[r.namaSPPG].totalSiswa += (r.jumlahSiswa || 0);
    });

    return sppgData.map(s => {
      const nama = s.nama;
      const norm = normalizeName(nama);
      const csvMatch = csvLookupMap.get(norm);

      const stats = sppgStatsMap[nama] || { totalJarak: 0, count: 0, totalSiswa: 0 };
      const beban = stats.totalSiswa;
      const jumlahSekolah = stats.count;
      const avgJarak = stats.count > 0 ? stats.totalJarak / stats.count : 0;

      return {
        id: s.id,
        namaSPPG: nama,
        jarakOptimalKm: stats.count > 0 ? avgJarak : (toFloat(csvMatch?.['Total Jarak Optimal (KM)']) || 0),
        urutanRute: csvMatch?.['Urutan Rute'] || '',
        jumlahSekolah: jumlahSekolah || (parseInt(csvMatch?.['Jumlah Sekolah'] || 0, 10) || 0),
        estimasiWaktuMenit: toFloat(csvMatch?.['Estimasi Waktu Tempuh (Menit)']) || (avgJarak > 0 ? avgJarak * 3 : 0),
        jumlahSiswa: beban || (parseInt(csvMatch?.['Jumlah Siswa'] || 0, 10) || 0),
        beban: beban,
        efisiensiDistribusi: toFloat(csvMatch?.['Efisiensi Distribusi']) || 0.85,
        waktuBerhentiTotal: toFloat(csvMatch?.['Waktu Berhenti Total']) || 0,
        totalWaktuPengantaran: toFloat(csvMatch?.['Total Waktu Pengantaran']) || 0,
        produktivitas: toFloat(csvMatch?.['Produktivitas / Menit']) || 0,
        indeksMacet: toFloat(csvMatch?.['Indeks Kerawanan Macet']) || 2.5,
      };
    });
  }, [sppgData, relationsData]);

  // OUTLIER TABLE
  const outlierData = useMemo(() =>
    parseCSV(outlierRaw).map((d) => ({
      namaSPPG: d['Nama SPPG'] || '',
      namaSekolah: d['Sekolah'] || '',
      kecamatan: d['Kecamatan'] || '',
      jumlahSiswa: parseInt(d['Jumlah Siswa'] || 0, 10) || 0,
      jarakRuteKm: toFloat(d['Jarak_Rute_KM']) || 0,
      estimasiMenit: toFloat(d['Estimasi_Waktu_Menit (09.00 WIB)']) || 0,
      latSPPG: toFloat(d['Lat_SPPG']), lngSPPG: toFloat(d['Long_SPPG']),
      latSek: toFloat(d['Lat_Sekolah']), lngSek: toFloat(d['Long_Sekolah']),
    })).filter(d => d.namaSPPG),
    []);

  // Jarak Optimal TABLE
  const jarakOptimalData = useMemo(() =>
    parseCSV(jarakOptimalRaw).map((d) => ({
      namaSPPG: d['SPPG'] || '',
      jarakOptimalKm: toFloat(d['Total Jarak Optimal (KM)']) || 0,
      urutanRute: d['Urutan Rute'] || '',
      jumlahSekolah: parseInt(d['Jumlah Sekolah'] || 0, 10) || 0,
      estimasiWaktuMenit: toFloat(d['Estimasi Waktu Tempuh (Menit)']) || 0,
      jumlahSiswa: parseInt(d['Jumlah Siswa'] || 0, 10) || 0,
    })).filter(d => d.namaSPPG),
    []);

  // GIS Layers & Location Data
  const pasarData = useMemo(() =>
    (Array.isArray(rawPasar) ? rawPasar : []).map(p => ({
      id: p.id_pasar, nama: p.nama, alamat: p.alamat || '',
      lat: toFloat(p.latitude) || NaN, lng: toFloat(p.longitude) || NaN,
      kecamatan: p.kecamatan_nama || '', kelurahan: p.kelurahan_nama || '',
      id_kelurahan: p.id_kelurahan || null,
    })), [rawPasar]
  );

  const koperasiData = useMemo(() =>
    (Array.isArray(rawKoperasi) ? rawKoperasi : []).map(k => ({
      id: k.id_koperasi, nama: k.nama, alamat: k.alamat || '',
      lat: toFloat(k.latitude) || NaN, lng: toFloat(k.longitude) || NaN,
      kecamatan: k.kecamatan_nama || '', kelurahan: k.kelurahan_nama || '',
      id_kelurahan: k.id_kelurahan || null,
    })), [rawKoperasi]
  );

  // Buruan SAE 100% dari DB — tidak ada penggabungan dengan CSV statis
  // Kolom keterangan dihitung berdasarkan kelengkapan koordinat & komoditas
  const buruanSaeData = useMemo(() =>
    (Array.isArray(rawBuruanSae) ? rawBuruanSae : []).map(b => {
      const hasKoord = b.latitude != null && b.longitude != null &&
        !isNaN(parseFloat(b.latitude)) && !isNaN(parseFloat(b.longitude));
      const komoditi = Array.isArray(b.bahan_baku) ? b.bahan_baku : [];
      const hasKomoditi = komoditi.length > 0;

      let keterangan;
      if (hasKoord && hasKomoditi)       keterangan = 'LENGKAP';
      else if (!hasKoord && !hasKomoditi) keterangan = 'BELUM LENGKAP';
      else if (!hasKoord)                keterangan = 'TITIK KOORDINAT BELUM';
      else                               keterangan = 'KOMODITAS BELUM';

      const komoditas = komoditi.map(k => k.nama).filter(Boolean).join(', ');

      return {
        id: b.id_buruan,
        nama: b.nama,
        namaKelom: b.nama,
        alamat: b.alamat || '',
        lat: toFloat(b.latitude) || NaN,
        lng: toFloat(b.longitude) || NaN,
        kecamatan: b.kecamatan_nama || '',
        kelurahan: b.kelurahan_nama || '',
        id_kelurahan: b.id_kelurahan || null,
        isActive: b.isactive,
        komoditi,
        komoditas,
        keterangan,
        rw: b.rw || '-',
        tahun: b.tahun || '-',
        penyuluh: b.penyuluh || '-',
      };
    }),
    [rawBuruanSae]
  );

  const fsvaData = useMemo(() => parseCSV(fsvaRaw), []);

  // Kapasitas / beban per SPPG
  const sppgBebanMap = useMemo(() => {
    const map = {};
    relationsData.filter(r => r.isActive).forEach(r => {
      map[r.namaSPPG] = (map[r.namaSPPG] || 0) + r.jumlahSiswa;
    });
    return map;
  }, [relationsData]);

  const getSPPGSisaKapasitas = useCallback((namaSPPG, kapasitas) => {
    if (!kapasitas) return null;
    const beban = sppgBebanMap[namaSPPG] || 0;
    return kapasitas - beban;
  }, [sppgBebanMap]);

  // KPIs
  const kpis = useMemo(() => {
    const activeRels = relationsData.filter(r => r.isActive);
    const totalPorsi = activeRels.reduce((s, r) => s + r.jumlahSiswa, 0);
    const dists = activeRels.map(r => r.jarakRuteKm).filter(v => v > 0);
    const mean = dists.length ? dists.reduce((a, b) => a + b, 0) / dists.length : 0;
    const std = Math.sqrt(dists.reduce((s, d) => s + (d - mean) ** 2, 0) / (dists.length || 1));
    const macetVals = metrikSPPG.map(m => m.indeksMacet).filter(v => v > 0);
    const avgMacet = macetVals.length ? macetVals.reduce((a, b) => a + b, 0) / macetVals.length : 0;
    const sppgLoad = {};
    activeRels.forEach(r => { sppgLoad[r.namaSPPG] = (sppgLoad[r.namaSPPG] || 0) + r.jumlahSiswa; });
    return {
      totalSekolah: sekolahData.length, totalSPPG: sppgData.length,
      totalPorsi, totalRelasi: relationsData.length, activeRelasi: activeRels.length,
      avgJarakKm: mean, stdJarakKm: std, outlierThreshold: mean + 1.5 * std,
      totalOutlier: outlierData.length, sppgLoad, avgIndeksMacet: avgMacet,
    };
  }, [relationsData, sekolahData, sppgData, metrikSPPG, outlierData]);

  // Admin CRUD (via API → PostgreSQL)

  // Tambah SPPG baru ke DB, lalu refresh data
  const addSPPG = useCallback(async (entry) => {
    try {
      await apiFetch('/sppg', {
        method: 'POST',
        body: JSON.stringify({
          nama: entry.nama,
          nama_kepala: entry.namaKa || null,
          email_kepala: entry.emailKa || null,
          nohp_kepala: entry.nohpKa || null,
          nama_yayasan: entry.namaYayasan || null,
          alamat: entry.alamat || '',
          latitude: toFloat(entry.lat) || null,
          longitude: toFloat(entry.lng) || null,
          id_kelurahan: entry.id_kelurahan || resolveKelurahanId(entry.kelurahan, entry.kecamatan),
        }),
      });
      addToast(`✅ SPPG "${entry.nama}" berhasil ditambahkan`, 'success');
      await fetchAll({ type: 'ADD_SPPG', name: entry.nama });
      return { success: true };
    } catch (err) {
      if (err.status === 409) {
        addToast(`⚠️ Duplikat: ${err.message}${err.detail ? ' — ' + err.detail : ''}`, 'warning', 8000);
        return { success: false, error: err.message, duplicate: true };
      }
      if (err.status === 403) {
        addToast(`🔒 Akses ditolak: ${err.message}`, 'error');
        return { success: false, error: err.message, forbidden: true };
      }
      addToast(`❌ Gagal menambah SPPG: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast, resolveKelurahanId]);

  // Update SPPG yang sudah ada
  const updateSPPG = useCallback(async (id, patch) => {
    try {
      await apiFetch(`/sppg/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          nama: patch.nama,
          nama_kepala: patch.namaKa || patch.nama_kepala,
          email_kepala: patch.emailKa || patch.email_kepala,
          nohp_kepala: patch.nohpKa || patch.nohp_kepala,
          nama_yayasan: patch.namaYayasan || patch.nama_yayasan,
          alamat: patch.alamat,
          latitude: toFloat(patch.lat) || null,
          longitude: toFloat(patch.lng) || null,
          id_kelurahan: patch.id_kelurahan !== undefined ? patch.id_kelurahan : resolveKelurahanId(patch.kelurahan, patch.kecamatan),
          isactive: patch.isactive,
        }),
      });
      addToast(`✅ SPPG berhasil diperbarui`, 'success');
      await fetchAll({ type: 'UPDATE_SPPG', name: patch.nama });
      return { success: true };
    } catch (err) {
      if (err.status === 403) {
        addToast(`🔒 Akses ditolak: ${err.message}`, 'error');
        return { success: false, error: err.message, forbidden: true };
      }
      addToast(`❌ Gagal update SPPG: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast, resolveKelurahanId]);

  // Soft-delete SPPG
  const deleteSPPG = useCallback(async (id) => {
    try {
      await apiFetch(`/sppg/${id}`, { method: 'DELETE' });
      addToast(`✅ SPPG berhasil dihapus`, 'success');
      await fetchAll({ type: 'DELETE_SPPG' });
      return { success: true };
    } catch (err) {
      if (err.status === 403) {
        addToast(`🔒 Akses ditolak: ${err.message}`, 'error');
        return { success: false, error: err.message, forbidden: true };
      }
      addToast(`❌ Gagal menghapus SPPG: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast]);

  // Tambah Sasaran/Sekolah baru
  const addSekolah = useCallback(async (entry) => {
    try {
      // Cari id_sppg dari nama SPPG
      let id_sppg = null;
      if (entry.namaSPPG) {
        const found = rawSPPG.find(s =>
          s.nama.toLowerCase().trim() === entry.namaSPPG.toLowerCase().trim()
        );
        if (found) id_sppg = found.id_sppg;
      }
      await apiFetch('/sasaran', {
        method: 'POST',
        body: JSON.stringify({
          nama: entry.nama,
          alamat: entry.alamat || '',
          latitude: toFloat(entry.lat) || null,
          longitude: toFloat(entry.lng) || null,
          jumlahporsi: parseInt(entry.jumlahSiswa) || null,
          tanggal_pemberian: entry.tanggalPemberian || null,
          isactive: entry.isactive !== false,
          id_sppg,
          id_kelurahan: entry.id_kelurahan || resolveKelurahanId(entry.kelurahan, entry.kecamatan),
        }),
      });
      addToast(`✅ Sekolah "${entry.nama}" berhasil ditambahkan`, 'success');
      await fetchAll({ type: 'ADD_SEKOLAH', name: entry.nama });
      return { success: true };
    } catch (err) {
      if (err.status === 409) {
        addToast(`⚠️ Duplikat: ${err.message}${err.detail ? ' — ' + err.detail : ''}`, 'warning', 8000);
        return { success: false, error: err.message, duplicate: true };
      }
      if (err.status === 403) {
        addToast(`🔒 Akses ditolak: ${err.message}`, 'error');
        return { success: false, error: err.message, forbidden: true };
      }
      addToast(`❌ Gagal menambah Sekolah: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, rawSPPG, addToast, resolveKelurahanId]);

  // Update Sasaran/Sekolah
  const updateSekolah = useCallback(async (id, patch) => {
    try {
      let id_sppg = undefined;
      if (patch.namaSPPG !== undefined) {
        const found = rawSPPG.find(s =>
          s.nama.toLowerCase().trim() === (patch.namaSPPG || '').toLowerCase().trim()
        );
        id_sppg = found ? found.id_sppg : null;
      }
      await apiFetch(`/sasaran/${id}`, {
        method: 'PUT',
        body: JSON.stringify({
          nama: patch.nama,
          alamat: patch.alamat,
          latitude: toFloat(patch.lat) || null,
          longitude: toFloat(patch.lng) || null,
          jumlahporsi: parseInt(patch.jumlahSiswa) || null,
          tanggal_pemberian: patch.tanggalPemberian || patch.tanggal_pemberian || null,
          isactive: patch.isactive,
          id_sppg,
          id_kelurahan: patch.id_kelurahan !== undefined ? patch.id_kelurahan : resolveKelurahanId(patch.kelurahan, patch.kecamatan),
        }),
      });
      addToast(`✅ Sekolah berhasil diperbarui`, 'success');
      await fetchAll({ type: 'UPDATE_SEKOLAH', name: patch.nama });
      return { success: true };
    } catch (err) {
      if (err.status === 403) {
        addToast(`🔒 Akses ditolak: ${err.message}`, 'error');
        return { success: false, error: err.message, forbidden: true };
      }
      addToast(`❌ Gagal update Sekolah: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, rawSPPG, addToast, resolveKelurahanId]);

  // Soft-delete Sasaran/Sekolah
  const deleteSekolah = useCallback(async (id) => {
    try {
      await apiFetch(`/sasaran/${id}`, { method: 'DELETE' });
      addToast(`✅ Sekolah berhasil dihapus`, 'success');
      await fetchAll({ type: 'DELETE_SEKOLAH' });
      return { success: true };
    } catch (err) {
      if (err.status === 403) {
        addToast(`🔒 Akses ditolak: ${err.message}`, 'error');
        return { success: false, error: err.message, forbidden: true };
      }
      addToast(`❌ Gagal menghapus Sekolah: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast]);

  const addBuruanSae = useCallback(async (entry) => {
    try {
      const id_kelurahan = entry.id_kelurahan || resolveKelurahanId(entry.kelurahan, entry.kecamatan);

      await apiFetch('/buruan-sae', {
        method: 'POST',
        body: JSON.stringify({ ...entry, latitude: toFloat(entry.lat) || null, longitude: toFloat(entry.lng) || null, id_kelurahan }),
      });
      addToast(`✅ Buruan SAE "${entry.nama}" berhasil ditambahkan`, 'success');
      await fetchAll({ type: 'ADD_BURUAN_SAE' });
      return { success: true };
    } catch (err) {
      if (err.status === 409) return { success: false, error: err.message, duplicate: true };
      if (err.status === 403) return { success: false, error: err.message, forbidden: true };
      addToast(`❌ Gagal menambah Buruan SAE: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast, resolveKelurahanId]);

  const updateBuruanSae = useCallback(async (id, patch) => {
    try {
      const id_kelurahan = patch.id_kelurahan !== undefined ? patch.id_kelurahan : resolveKelurahanId(patch.kelurahan, patch.kecamatan);

      await apiFetch(`/buruan-sae/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ ...patch, latitude: toFloat(patch.lat) || null, longitude: toFloat(patch.lng) || null, id_kelurahan })
      });
      addToast(`✅ Buruan SAE berhasil diperbarui`, 'success');
      await fetchAll({ type: 'UPDATE_BURUAN_SAE' });
      return { success: true };
    } catch (err) {
      if (err.status === 403) return { success: false, error: err.message, forbidden: true };
      addToast(`❌ Gagal update Buruan SAE: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast, resolveKelurahanId]);

  const deleteBuruanSae = useCallback(async (id) => {
    try {
      await apiFetch(`/buruan-sae/${id}`, { method: 'DELETE' });
      addToast(`✅ Buruan SAE berhasil dihapus`, 'success');
      await fetchAll({ type: 'DELETE_BURUAN_SAE' });
      return { success: true };
    } catch (err) {
      if (err.status === 403) return { success: false, error: err.message, forbidden: true };
      addToast(`❌ Gagal menghapus Buruan SAE: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast]);

  const addPasar = useCallback(async (entry) => {
    try {
      const id_kelurahan = entry.id_kelurahan || resolveKelurahanId(entry.kelurahan, entry.kecamatan);

      await apiFetch('/pasar', { method: 'POST', body: JSON.stringify({ ...entry, latitude: toFloat(entry.lat) || null, longitude: toFloat(entry.lng) || null, id_kelurahan }) });
      addToast(`✅ Pasar "${entry.nama}" berhasil ditambahkan`, 'success');
      await fetchAll({ type: 'ADD_PASAR' });
      return { success: true };
    } catch (err) {
      if (err.status === 409) return { success: false, error: err.message, duplicate: true };
      if (err.status === 403) return { success: false, error: err.message, forbidden: true };
      addToast(`❌ Gagal menambah Pasar: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast, resolveKelurahanId]);

  const updatePasar = useCallback(async (id, patch) => {
    try {
      const id_kelurahan = patch.id_kelurahan !== undefined ? patch.id_kelurahan : resolveKelurahanId(patch.kelurahan, patch.kecamatan);

      await apiFetch(`/pasar/${id}`, { method: 'PUT', body: JSON.stringify({ ...patch, latitude: toFloat(patch.lat) || null, longitude: toFloat(patch.lng) || null, id_kelurahan }) });
      addToast(`✅ Pasar berhasil diperbarui`, 'success');
      await fetchAll({ type: 'UPDATE_PASAR' });
      return { success: true };
    } catch (err) {
      if (err.status === 403) return { success: false, error: err.message, forbidden: true };
      addToast(`❌ Gagal update Pasar: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast, resolveKelurahanId]);

  const deletePasar = useCallback(async (id) => {
    try {
      await apiFetch(`/pasar/${id}`, { method: 'DELETE' });
      addToast(`✅ Pasar berhasil dihapus`, 'success');
      await fetchAll({ type: 'DELETE_PASAR' });
      return { success: true };
    } catch (err) {
      if (err.status === 403) return { success: false, error: err.message, forbidden: true };
      addToast(`❌ Gagal menghapus Pasar: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast]);

  const addKoperasi = useCallback(async (entry) => {
    try {
      const id_kelurahan = entry.id_kelurahan || resolveKelurahanId(entry.kelurahan, entry.kecamatan);

      await apiFetch('/koperasi', { method: 'POST', body: JSON.stringify({ ...entry, latitude: toFloat(entry.lat) || null, longitude: toFloat(entry.lng) || null, id_kelurahan }) });
      addToast(`✅ Koperasi "${entry.nama}" berhasil ditambahkan`, 'success');
      await fetchAll({ type: 'ADD_KOPERASI' });
      return { success: true };
    } catch (err) {
      if (err.status === 409) return { success: false, error: err.message, duplicate: true };
      if (err.status === 403) return { success: false, error: err.message, forbidden: true };
      addToast(`❌ Gagal menambah Koperasi: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast, resolveKelurahanId]);

  const updateKoperasi = useCallback(async (id, patch) => {
    try {
      const id_kelurahan = patch.id_kelurahan !== undefined ? patch.id_kelurahan : resolveKelurahanId(patch.kelurahan, patch.kecamatan);

      await apiFetch(`/koperasi/${id}`, { method: 'PUT', body: JSON.stringify({ ...patch, latitude: toFloat(patch.lat) || null, longitude: toFloat(patch.lng) || null, id_kelurahan }) });
      addToast(`✅ Koperasi berhasil diperbarui`, 'success');
      await fetchAll({ type: 'UPDATE_KOPERASI' });
      return { success: true };
    } catch (err) {
      if (err.status === 403) return { success: false, error: err.message, forbidden: true };
      addToast(`❌ Gagal update Koperasi: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast, resolveKelurahanId]);

  const deleteKoperasi = useCallback(async (id) => {
    try {
      await apiFetch(`/koperasi/${id}`, { method: 'DELETE' });
      addToast(`✅ Koperasi berhasil dihapus`, 'success');
      await fetchAll({ type: 'DELETE_KOPERASI' });
      return { success: true };
    } catch (err) {
      if (err.status === 403) return { success: false, error: err.message, forbidden: true };
      addToast(`❌ Gagal menghapus Koperasi: ${err.message}`, 'error');
      return { success: false, error: err.message };
    }
  }, [fetchAll, addToast]);

  // Import Excel via API
  // Import via pipeline v2 (JSON payload)
  const importExcelToDb = useCallback(async (payload) => {
    try {
      const result = await importExcelV2Api(payload);
      const { results } = result;
      const totalIns = (
        (results?.distribusi?.sppg?.inserted || 0) +
        (results?.distribusi?.sasaran?.inserted || 0) +
        (results?.buruanSae?.inserted || 0) +
        (results?.pasar?.inserted || 0) +
        (results?.koperasi?.inserted || 0)
      );
      const totalUpd = (
        (results?.distribusi?.sppg?.updated || 0) +
        (results?.distribusi?.sasaran?.updated || 0) +
        (results?.buruanSae?.updated || 0) +
        (results?.pasar?.updated || 0) +
        (results?.koperasi?.updated || 0)
      );
      addToast(`✅ Import selesai! ${totalIns} data baru, ${totalUpd} diperbarui.`, 'success');
      await fetchAll({ type: 'IMPORT_EXCEL' });
      return result;
    } catch (err) {
      if (err.status === 403) {
        addToast(`🔒 Akses ditolak: ${err.message}`, 'error');
      } else {
        addToast(`❌ Import gagal: ${err.message}`, 'error');
      }
      throw err;
    }
  }, [fetchAll, addToast]);

  // Export - Server-side Professional XLSX (via ExcelJS)
  const [exporting, setExporting] = useState(false);

  const exportToExcel = useCallback(async () => {
    setExporting(true);
    try {
      const blob = await exportExcelApi();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `MBG_Bandung_${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      addToast('✅ File Excel berhasil diunduh', 'success');
    } catch (err) {
      addToast(`❌ Export gagal: ${err.message}`, 'error');
    } finally {
      setExporting(false);
    }
  }, [addToast]);

  // Legacy CSV export (fallback)
  const exportToCSV = useCallback(() => {
    const groups = {};
    relationsData.filter(r => r.isActive).forEach(r => {
      if (!groups[r.namaSPPG]) groups[r.namaSPPG] = {
        namaSPPG: r.namaSPPG, namaKa: r.namaKaSPPG,
        kecamatan: r.kecamatan, alamat: r.alamatDapur, rows: [],
      };
      groups[r.namaSPPG].rows.push(r);
    });

    const lines = ['No,Nama SPPG,Nama Ka SPPG,Kecamatan,Alamat Dapur,No Sekolah,Nama Sekolah,Alamat Sekolah,Jumlah Siswa,Jarak Rute (km),Jam Makan,Keterangan'];
    let sppgNo = 1;
    Object.values(groups).forEach(g => {
      g.rows.forEach((r, i) => {
        lines.push([
          sppgNo, i === 0 ? `"${g.namaSPPG}"` : '', i === 0 ? `"${g.namaKa}"` : '',
          i === 0 ? g.kecamatan : '', i === 0 ? `"${g.alamat}"` : '',
          i + 1, `"${r.namaSekolah}"`, `"${r.alamatSekolah || ''}"`,
          r.jumlahSiswa, r.jarakRuteKm?.toFixed(2) || 0,
          r.jamMakan || '-', r.keterangan || '-',
        ].join(','));
      });
      const total = g.rows.reduce((s, r) => s + (r.jumlahSiswa || 0), 0);
      lines.push(`,,,,,,[SUBTOTAL],,,${total},,,`);
      lines.push('');
      sppgNo++;
    });

    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `MBG_Bandung_Export_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click(); URL.revokeObjectURL(url);
  }, [relationsData]);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center" style={{ background: '#071E49', color: 'white' }}>
        <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mb-6"></div>
        <h2 className="text-xl font-bold">Sedang memuat data...</h2>
        <p className="text-sm opacity-70 mt-2">Harap tunggu, server mungkin memerlukan waktu puluhan detik untuk bangun dari idle.</p>
      </div>
    );
  }

  if (dbError) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center" style={{ background: '#071E49', color: 'white' }}>
        <div className="mb-6">
          <svg className="w-20 h-20 text-red-500 mx-auto" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z" />
          </svg>
        </div>
        <h2 className="text-3xl font-bold text-red-400 mb-2">Server sedang tidak tersedia.</h2>
        <p className="text-sm opacity-70 mt-2 max-w-md">Koneksi ke backend gagal. Pastikan backend sudah menyala.</p>
        <button onClick={() => fetchAll()} className="mt-8 px-6 py-3 bg-blue-600 rounded-xl font-bold hover:bg-blue-500 transition-colors">Coba Ulang</button>
      </div>
    );
  }

  return (
    <DataWarehouseContext.Provider value={{
      // Theme
      theme, toggleTheme,
      // UI state
      selectedEntity, setSelectedEntity, clearSelected,
      // Loading / Error / Offline state
      loading, dbError, isOfflineMode, refetch: fetchAll, exporting,
      // Reactive data versioning (for map auto-refresh)
      dataVersion, lastMutationEvent,
      // Toast notifications
      toasts, addToast, removeToast,
      // Core data (dari PostgreSQL)
      relationsData, sppgData, sekolahData,
      // Referensi wilayah untuk autocomplete dropdown
      kelurahanList, kecamatanList, resolveKelurahanId,
      // Analytics (dari CSV)
      metrikSPPG, outlierData, jarakOptimalData,
      // GIS layers & locations
      pasarData, koperasiData, buruanSaeData, fsvaData,
      // KPIs
      kpis, sppgBebanMap, getSPPGSisaKapasitas,
      // CRUD via API
      addSPPG, updateSPPG, deleteSPPG,
      addSekolah, updateSekolah, deleteSekolah,
      addBuruanSae, updateBuruanSae, deleteBuruanSae,
      addPasar, updatePasar, deletePasar,
      addKoperasi, updateKoperasi, deleteKoperasi,
      // Import Excel via API
      importExcelToDb,
      // Export (server-side XLSX + legacy CSV fallback)
      exportToExcel, exportToCSV,
      // Legacy compat
      customSPPG: [], customSekolah: [],
    }}>
      {children}
    </DataWarehouseContext.Provider>
  );
}

export function useDataWarehouse() {
  const ctx = useContext(DataWarehouseContext);
  if (!ctx) throw new Error('useDataWarehouse must be inside <DataWarehouseProvider>');
  return ctx;
}
