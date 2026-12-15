// MapSection.jsx — Komponen Peta Interaktif GIS (MapLibre GL) Program MBG Kota Bandung
// Menampilkan layer titik SPPG, Sekolah, Pasar, Buruan SAE, jalur rute distribusi, radius optimal, dan FSVA pangan

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Map, Source, Layer, Popup } from 'react-map-gl/maplibre';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

// Register bundled worker URL for MapLibre GL v6 + Vite
maplibregl.setWorkerUrl(workerUrl);
import { useDataWarehouse } from '../context/DataWarehouse';
import FloatingInfoPanel from './FloatingInfoPanel';
import { formatIndoDate } from '../utils/dateFormatter';
import Papa from 'papaparse';

// No longer importing CSV, data comes from API via DataWarehouse

// fitBounds helper
function computeBounds(sppgData, sekolahData) {
  const coords = [];
  sppgData.forEach(d => { if (!isNaN(d.lat) && !isNaN(d.lng)) coords.push([d.lng, d.lat]); });
  sekolahData.forEach(d => { if (!isNaN(d.lat) && !isNaN(d.lng)) coords.push([d.lng, d.lat]); });
  if (coords.length === 0) return null;
  let minLng = Infinity, maxLng = -Infinity, minLat = Infinity, maxLat = -Infinity;
  coords.forEach(([lng, lat]) => {
    if (lng < minLng) minLng = lng; if (lng > maxLng) maxLng = lng;
    if (lat < minLat) minLat = lat; if (lat > maxLat) maxLat = lat;
  });
  return [[minLng, minLat], [maxLng, maxLat]];
}

// Layer paint configs
const SPPG_PAINT_NORMAL = {
  'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 4, 14, 8],
  'circle-color': '#D4AF37',
  'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 9, 1.5, 14, 2.5],
  'circle-stroke-color': '#7A5F10',
  'circle-opacity': 0.95,
};
const SEKOLAH_PAINT_NORMAL = {
  'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 3, 14, 6.5],
  'circle-color': '#60A5FA',
  'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 14, 2],
  'circle-stroke-color': '#1E40AF',
  'circle-opacity': 0.9,
};
const POINT_PAINT_NORMAL = {
  'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 3, 14, 7],
  'circle-color': ['match', ['get', 'category'], 'SPPG', '#D4AF37', '#60A5FA'],
  'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 14, 2],
  'circle-stroke-color': ['match', ['get', 'category'], 'SPPG', '#7A5F10', '#1E40AF'],
  'circle-opacity': 0.9,
};
const POINT_PAINT_DIM = {
  ...POINT_PAINT_NORMAL,
  'circle-opacity': 0.1,
  'circle-stroke-width': 0,
};
const POINT_PAINT_RELATED = {
  ...POINT_PAINT_NORMAL,
  'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 3.5, 14, 8],
  'circle-opacity': 1,
};
const SELECTED_PAINT = {
  'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 4, 14, 9],
  'circle-color': ['match', ['get', 'category'], 'SPPG', '#FDE68A', '#BAE6FD'],
  'circle-stroke-width': 2.5,
  'circle-stroke-color': '#FFFFFF',
  'circle-opacity': 1,
};

// [POIN 1] LINE_PAINT: Garis distribusi SPPG → Sekolah.
// Warna gradasi biru-hijau, panah animasi via dasharray.
const LINE_PAINT = {
  'line-color': '#34D399',
  'line-width': 2.2,
  'line-opacity': 0.9,
  'line-dasharray': [4, 2],  // animasi simulated via dashoffset
};
const FSVA_PAINT = {
  'fill-color': ['match', ['get', 'komposit'],
    2, '#7f1d1d', 3, '#ef4444', 4, '#f97316', 5, '#84cc16', 6, '#22c55e', '#334155'],
  'fill-opacity': 0.28,
};
const CIRCLE_PAINT = {
  'fill-color': '#D4AF37', 'fill-opacity': 0.06,
  'fill-outline-color': 'rgba(212,175,55,0.35)',
};

// Buruan SAE — hijau toska/daun (full opacity)
const BURUAN_SAE_PAINT = {
  'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 4, 14, 8],
  'circle-color': '#10b981',
  'circle-stroke-width': 2,
  'circle-stroke-color': '#065f46',
  'circle-opacity': 0.9,
};

// [POIN 2] BURUAN_SAE_PAINT_DIM: dipakai saat ada entity lain yang dipilih di peta.
// Buruan SAE tidak ter-relate dengan SPPG/Sekolah, jadi selalu dim saat ada selection.
const BURUAN_SAE_PAINT_DIM = {
  ...BURUAN_SAE_PAINT,
  'circle-opacity': 0.1,
  'circle-stroke-width': 0,
};

const PASAR_PAINT = {
  'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 4, 14, 8],
  'circle-color': '#f97316',
  'circle-stroke-width': 2,
  'circle-stroke-color': '#7c2d12',
  'circle-opacity': 0.9,
};

const KOPERASI_PAINT = {
  'circle-radius': ['interpolate', ['linear'], ['zoom'], 9, 4, 14, 8],
  'circle-color': '#ef4444',
  'circle-stroke-width': 2,
  'circle-stroke-color': '#7f1d1d',
  'circle-opacity': 0.9,
};

const MAP_STYLES = {
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
  light: 'https://basemaps.cartocdn.com/gl/positron-gl-style/style.json',
};

// Fallback basemap inline styles (tidak membutuhkan fetch style.json eksternal, anti-blokir adblocker/network error)
const FALLBACK_STYLES = {
  dark: {
    version: 8,
    name: 'Carto Dark Raster Fallback',
    sources: {
      'carto-dark-tiles': {
        type: 'raster',
        tiles: [
          'https://a.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png',
          'https://b.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png',
          'https://c.basemaps.cartocdn.com/rastertiles/dark_all/{z}/{x}/{y}.png',
        ],
        tileSize: 256,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>, &copy; CARTO',
      },
    },
    layers: [
      {
        id: 'carto-dark-layer',
        type: 'raster',
        source: 'carto-dark-tiles',
        minzoom: 0,
        maxzoom: 19,
      },
    ],
  },
  light: {
    version: 8,
    name: 'OpenStreetMap Light Raster Fallback',
    sources: {
      'osm-tiles': {
        type: 'raster',
        tiles: [
          'https://a.tile.openstreetmap.org/{z}/{x}/{y}.png',
          'https://b.tile.openstreetmap.org/{z}/{x}/{y}.png',
          'https://c.tile.openstreetmap.org/{z}/{x}/{y}.png',
        ],
        tileSize: 256,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      },
    },
    layers: [
      {
        id: 'osm-layer',
        type: 'raster',
        source: 'osm-tiles',
        minzoom: 0,
        maxzoom: 19,
      },
    ],
  },
};

// Custom SVG Icons as Data URIs
// Basket/toko icon untuk Pasar (encoded in base64)
const PASAR_ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="#f97316" stroke="#7c2d12" stroke-width="1.5">
  <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
  <line x1="3" y1="6" x2="21" y2="6"/>
  <path d="M16 10a4 4 0 01-8 0"/>
</svg>`;

export default function MapSection({ isAdmin = false }) {
  const {
    sppgData, sekolahData, relationsData, fsvaData,
    pasarData, koperasiData, buruanSaeData,
    setSelectedEntity, clearSelected, theme,
    dataVersion, lastMutationEvent, sppgSummaryMap,
  } = useDataWarehouse();

  const mapRef = useRef(null);
  const searchEl = useRef(null);
  const wrapperRef = useRef(null);

  const [mapScrollLock, setMapScrollLock] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
  );
  const [showLayerMenu, setShowLayerMenu] = useState(false);

  // Sinkronkan mode cooperativeGestures MapLibre (1 jari scroll halaman di HP, 2 jari geser peta)
  useEffect(() => {
    const m = mapRef.current?.getMap ? mapRef.current.getMap() : mapRef.current;
    if (!m?.cooperativeGestures) return;
    if (mapScrollLock) m.cooperativeGestures.enable();
    else m.cooperativeGestures.disable();
  }, [mapScrollLock]);

  const [filters, setFilters] = useState({
    SPPG: true, Sekolah: true, FSVA: false, Pasar: true,
    BuruanSae: true, Koperasi: true,
  });
  const toggleFilter = (k) => setFilters(p => ({ ...p, [k]: !p[k] }));

  const [query, setQuery] = useState('');
  const [suggest, setSuggest] = useState([]);
  const [showSug, setShowSug] = useState(false);

  const handleQuery = useCallback((val) => {
    setQuery(val);
    if (!val.trim()) { setSuggest([]); return; }
    const lower = val.toLowerCase();
    const hits = [];
    sppgData.forEach(d => { if (d.nama.toLowerCase().includes(lower)) hits.push({ type: 'SPPG', label: d.nama, lat: d.lat, lng: d.lng }); });
    sekolahData.forEach(d => { if (d.nama.toLowerCase().includes(lower)) hits.push({ type: 'Sekolah', label: d.nama, lat: d.lat, lng: d.lng }); });
    buruanSaeData.forEach(d => { if (d.nama.toLowerCase().includes(lower)) hits.push({ type: 'Buruan SAE', label: d.nama, lat: d.lat, lng: d.lng }); });
    pasarData.forEach(d => { if (d.nama.toLowerCase().includes(lower)) hits.push({ type: 'Pasar', label: d.nama, lat: d.lat, lng: d.lng }); });
    koperasiData.forEach(d => { if (d.nama.toLowerCase().includes(lower)) hits.push({ type: 'Koperasi', label: d.nama, lat: d.lat, lng: d.lng }); });
    setSuggest(hits.slice(0, 8));
  }, [sppgData, sekolahData, buruanSaeData, pasarData, koperasiData]);

  const jumpTo = useCallback((lat, lng, label) => {
    const nLat = parseFloat(lat);
    const nLng = parseFloat(lng);
    if (!isNaN(nLat) && !isNaN(nLng)) {
      mapRef.current?.flyTo({ center: [nLng, nLat], zoom: 16, duration: 900 });
    }
    setQuery(label); setSuggest([]); setShowSug(false);
  }, []);

  const [selectedId, setSelectedId] = useState(null);
  const [relatedIds, setRelatedIds] = useState(new Set());
  const [distributionLines, setDistributionLines] = useState(null);
  const [hoverInfo, setHoverInfo] = useState(null);

  // State modal entitas tanpa jalur distribusi
  const [showUnroutedModal, setShowUnroutedModal] = useState(false);
  const [unroutedTab, setUnroutedTab] = useState('sppg'); // 'sppg' | 'sekolah'
  const [unroutedSearch, setUnroutedSearch] = useState('');

  // Hitung SPPG & Sekolah yang tidak memiliki jalur distribusi
  const sppgWithRoutes = useMemo(() => {
    const set = new Set();
    (relationsData || []).forEach(r => {
      if (r.namaSPPG && !isNaN(r.latSek) && !isNaN(r.lngSek)) {
        set.add(r.namaSPPG.trim().toLowerCase());
      }
    });
    return set;
  }, [relationsData]);

  const unroutedSPPG = useMemo(() => {
    return (sppgData || []).filter(s => {
      const norm = (s.nama || '').trim().toLowerCase();
      return !sppgWithRoutes.has(norm);
    });
  }, [sppgData, sppgWithRoutes]);

  const sekolahWithRoutes = useMemo(() => {
    const set = new Set();
    (relationsData || []).forEach(r => {
      if (r.namaSekolah && !isNaN(r.latSPPG) && !isNaN(r.lngSPPG)) {
        set.add(r.namaSekolah.trim().toLowerCase());
      }
    });
    return set;
  }, [relationsData]);

  const unroutedSekolah = useMemo(() => {
    return (sekolahData || []).filter(s => {
      const norm = (s.nama || '').trim().toLowerCase();
      return !sekolahWithRoutes.has(norm) || !s.namaSPPG;
    });
  }, [sekolahData, sekolahWithRoutes]);

  const totalUnrouted = unroutedSPPG.length + unroutedSekolah.length;

  const filteredUnroutedSPPG = useMemo(() => {
    if (!unroutedSearch.trim()) return unroutedSPPG;
    const q = unroutedSearch.toLowerCase();
    return unroutedSPPG.filter(s =>
      (s.nama || '').toLowerCase().includes(q) ||
      (s.kecamatan || '').toLowerCase().includes(q) ||
      (s.alamat || '').toLowerCase().includes(q)
    );
  }, [unroutedSPPG, unroutedSearch]);

  const filteredUnroutedSekolah = useMemo(() => {
    if (!unroutedSearch.trim()) return unroutedSekolah;
    const q = unroutedSearch.toLowerCase();
    return unroutedSekolah.filter(s =>
      (s.nama || '').toLowerCase().includes(q) ||
      (s.kecamatan || '').toLowerCase().includes(q) ||
      (s.kelurahan || '').toLowerCase().includes(q) ||
      (s.alamat || '').toLowerCase().includes(q)
    );
  }, [unroutedSekolah, unroutedSearch]);

  const handleSelectUnrouted = useCallback((item, type) => {
    const nLat = parseFloat(item.lat);
    const nLng = parseFloat(item.lng);
    if (!isNaN(nLat) && !isNaN(nLng)) {
      mapRef.current?.flyTo({ center: [nLng, nLat], zoom: 15, duration: 800 });
    }
    const key = `${type}:${item.id}`;
    setSelectedId(key);
    setRelatedIds(new Set());
    setDistributionLines(null);
    setSelectedEntity({
      type,
      data: item,
      lineCount: 0,
    });
    setShowUnroutedModal(false);
  }, [setSelectedEntity]);

  // Refresh Map handler — Apple §1: respond to action with immediate visual feedback
  const handleRefreshMap = useCallback(() => {
    if (!mapRef.current) return;
    mapRef.current.flyTo({
      center: [107.6191, -6.9175],
      zoom: 11.5,
      pitch: 25,
      duration: 800,
      essential: true,
    });
    setTimeout(() => mapRef.current?.resize(), 50);
  }, []);

  useEffect(() => {
    if (dataVersion === 0 || !mapRef.current) return;
    const bounds = computeBounds(sppgData, sekolahData);
    if (bounds) {
      mapRef.current.fitBounds(bounds, { padding: 60, duration: 1200, maxZoom: 14 });
    }
  }, [dataVersion, sppgData, sekolahData]);

  // GeoJSON SPPG (selalu unclustered sebagai hub pasokan utama)
  const sppgGeoJSON = useMemo(() => {
    if (!filters.SPPG) return { type: 'FeatureCollection', features: [] };
    const features = [];
    sppgData.forEach(d => {
      if (!d.lat || !d.lng || isNaN(d.lat) || isNaN(d.lng) || Math.abs(d.lat) < 0.001) return;
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [d.lng, d.lat] },
        properties: {
          id: d.id,
          name: d.nama,
          category: 'SPPG',
          sub: d.kecamatan || '',
          kelurahan: d.kelurahan || '',
          namaKa: d.namaKa || '',
          alamat: d.alamat || '',
          isActive: d.isActive ?? true,
          imageUrl: d.imageUrl || '',
        },
      });
    });
    return { type: 'FeatureCollection', features };
  }, [sppgData, filters.SPPG]);

  // GeoJSON Sekolah (dikelompokkan via MapLibre Clustering saat zoom jauh)
  const sekolahGeoJSON = useMemo(() => {
    if (!filters.Sekolah) return { type: 'FeatureCollection', features: [] };
    const features = [];
    sekolahData.forEach(d => {
      if (!d.lat || !d.lng || isNaN(d.lat) || isNaN(d.lng) || Math.abs(d.lat) < 0.001) return;
      features.push({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [d.lng, d.lat] },
        properties: {
          id: d.id,
          name: d.nama,
          category: 'Sekolah',
          sub: d.namaSPPG || '',
          kecamatan: d.kecamatan || '',
          kelurahan: d.kelurahan || '',
          jumlahSiswa: d.jumlahSiswa || 0,
          alamat: d.alamat || '',
          isActive: d.isActive ?? true,
          imageUrl: d.imageUrl || '',
        },
      });
    });
    return { type: 'FeatureCollection', features };
  }, [sekolahData, filters.Sekolah]);

  // Gabungan untuk seleksi & filter rute
  const pointGeoJSON = useMemo(() => {
    return {
      type: 'FeatureCollection',
      features: [...sppgGeoJSON.features, ...sekolahGeoJSON.features],
    };
  }, [sppgGeoJSON, sekolahGeoJSON]);

  // Buruan SAE GeoJSON
  // GeoJSON semua titik Buruan SAE (dipakai saat tidak ada selection aktif).
  // Hanya berisi data valid (koordinat tidak NaN).
  const allBuruanFeatures = useMemo(() => {
    if (!filters.BuruanSae) return [];
    return (Array.isArray(buruanSaeData) ? buruanSaeData : [])
      .filter(d => d.lat && d.lng && !isNaN(d.lat) && !isNaN(d.lng))
      .map(d => ({
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [d.lng, d.lat] },
        properties: {
          id: d.id,
          name: d.nama,
          category: 'Buruan SAE',
          kecamatan: d.kecamatan,
          kelurahan: d.kelurahan,
          rw: d.rw,
          komoditas: d.komoditas,
          tahun: d.tahun,
          pendamping: d.pendamping,
          penyuluh: d.penyuluh,
          keterangan: d.keterangan,
        },
      }));
  }, [filters.BuruanSae, buruanSaeData]);

  // [POIN 2 FIX] Split Buruan SAE menjadi DUA GeoJSON terpisah:
  //   buruanSaeBrightGeoJSON — marker yang tetap terang
  //   buruanSaeDimGeoJSON    — marker yang transparan
  // Aturan:
  //   - Tidak ada selection          → semua terang
  //   - SPPG/Sekolah dipilih         → semua Buruan SAE dim
  //   - Buruan SAE tertentu dipilih  → hanya itu yang terang, sisanya dim
  const { buruanSaeBrightGeoJSON, buruanSaeDimGeoJSON } = useMemo(() => {
    const empty = { type: 'FeatureCollection', features: [] };
    const all = { type: 'FeatureCollection', features: allBuruanFeatures };

    if (!selectedId) {
      // Tidak ada selection → tampilkan semua normal
      return { buruanSaeBrightGeoJSON: all, buruanSaeDimGeoJSON: empty };
    }

    if (selectedId.startsWith('BuruanSAE:')) {
      // Buruan SAE yang diklik → hanya marker itu terang, sisanya dim
      const selId = selectedId.replace('BuruanSAE:', '');
      const bright = allBuruanFeatures.filter(f => String(f.properties.id) === String(selId));
      const dim = allBuruanFeatures.filter(f => String(f.properties.id) !== String(selId));
      return {
        buruanSaeBrightGeoJSON: { type: 'FeatureCollection', features: bright },
        buruanSaeDimGeoJSON: { type: 'FeatureCollection', features: dim },
      };
    }

    // SPPG atau Sekolah dipilih → semua Buruan SAE jadi dim
    return { buruanSaeBrightGeoJSON: empty, buruanSaeDimGeoJSON: all };
  }, [selectedId, allBuruanFeatures]);

  // Selected / related / dimmed split
  const { selectedGeoJSON, relatedGeoJSON, dimmedGeoJSON } = useMemo(() => {
    if (!selectedId) return {
      selectedGeoJSON: { type: 'FeatureCollection', features: [] },
      relatedGeoJSON: { type: 'FeatureCollection', features: [] },
      dimmedGeoJSON: { type: 'FeatureCollection', features: [] },
    };
    const sel = [], rel = [], dim = [];
    pointGeoJSON.features.forEach(f => {
      const key = `${f.properties.category}:${f.properties.id}`;
      if (key === selectedId) sel.push(f);
      else if (relatedIds.has(key)) rel.push(f);
      else dim.push(f);
    });
    return {
      selectedGeoJSON: { type: 'FeatureCollection', features: sel },
      relatedGeoJSON: { type: 'FeatureCollection', features: rel },
      dimmedGeoJSON: { type: 'FeatureCollection', features: dim },
    };
  }, [selectedId, relatedIds, pointGeoJSON]);

  const fsvaGeoJSON = useMemo(() => {
    if (!filters.FSVA || !Array.isArray(fsvaData) || !fsvaData.length) return { type: 'FeatureCollection', features: [] };
    return {
      type: 'FeatureCollection', features: fsvaData.map(d => {
        if (!d._geojson) return null;
        try { const f = JSON.parse(d._geojson); return f?.type === 'Feature' ? { ...f, properties: { ...f.properties, komposit: parseInt(d.Komposit || 0, 10) } } : null; }
        catch { return null; }
      }).filter(Boolean)
    };
  }, [fsvaData, filters.FSVA]);

  const pasarGeoJSON = useMemo(() => {
    if (!filters.Pasar) return { type: 'FeatureCollection', features: [] };
    return {
      type: 'FeatureCollection',
      features: (Array.isArray(pasarData) ? pasarData : []).filter(d => d.lat && d.lng).map(d => ({
        type: 'Feature', geometry: { type: 'Point', coordinates: [d.lng, d.lat] },
        properties: {
          id: d.id,
          name: d.nama,
          category: 'Pasar',
          kecamatan: d.kecamatan,
          kelurahan: d.kelurahan,
          alamat: d.alamat,
          lat: d.lat,
          lng: d.lng,
        }
      }))
    };
  }, [pasarData, filters.Pasar]);

  const koperasiGeoJSON = useMemo(() => {
    if (!filters.Koperasi) return { type: 'FeatureCollection', features: [] };
    return {
      type: 'FeatureCollection',
      features: (Array.isArray(koperasiData) ? koperasiData : []).filter(d => d.lat && d.lng).map(d => ({
        type: 'Feature', geometry: { type: 'Point', coordinates: [d.lng, d.lat] },
        properties: {
          id: d.id,
          name: d.nama,
          category: 'Koperasi Merah Putih',
          kecamatan: d.kecamatan,
          kelurahan: d.kelurahan,
          alamat: d.alamat,
          lat: d.lat,
          lng: d.lng,
        }
      }))
    };
  }, [koperasiData, filters.Koperasi]);

  // [POIN 1] handleClick — Perbaikan logika routing garis distribusi & zoom cluster sekolah.
  // Garis selalu berarah SPPG (start) → Sekolah (end) agar panah/arah benar.
  // Validasi koordinat sebelum membuat LineString feature.
  const handleClick = useCallback((e) => {
    const features = e.features;
    if (!features?.length) {
      clearSelected();
      setSelectedId(null);
      setRelatedIds(new Set());
      setDistributionLines(null);
      return;
    }

    // Handle klik pada cluster sekolah -> zoom in otomatis ke wilayah kelurahan
    const clusterFeature = features.find(feat => feat.layer?.id === 'sekolah-clusters-layer');
    if (clusterFeature) {
      const clusterId = clusterFeature.properties?.cluster_id;
      const mapInstance = mapRef.current?.getMap ? mapRef.current.getMap() : mapRef.current;
      const source = mapInstance?.getSource('sekolah-src');
      if (source && typeof source.getClusterExpansionZoom === 'function') {
        source.getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (err) return;
          mapInstance.easeTo({
            center: clusterFeature.geometry.coordinates,
            zoom: Math.min(zoom + 0.5, 16),
            duration: 500,
          });
        });
      }
      return;
    }

    const f = features[0];
    const prop = f.properties;

    // Handle Buruan SAE click
    if (prop.category === 'Buruan SAE') {
      setSelectedId(`BuruanSAE:${prop.id}`);
      setRelatedIds(new Set());
      setDistributionLines(null);
      setSelectedEntity({
        type: 'BuruanSAE',
        data: {
          id: prop.id,
          nama: prop.name,
          kecamatan: prop.kecamatan,
          kelurahan: prop.kelurahan,
          rw: prop.rw,
          komoditas: prop.komoditas,
          tahun: prop.tahun,
          pendamping: prop.pendamping,
          penyuluh: prop.penyuluh,
          keterangan: prop.keterangan,
        },
        lineCount: 0,
      });
      return;
    }

    if (prop.category === 'Pasar') {
      const rawItem = (Array.isArray(pasarData) ? pasarData : []).find(p => String(p.id) === String(prop.id)) || {};
      setSelectedId(`Pasar:${prop.id}`);
      setRelatedIds(new Set());
      setDistributionLines(null);
      setSelectedEntity({
        type: 'Pasar',
        data: {
          id: prop.id,
          nama: prop.name || rawItem.nama,
          kecamatan: prop.kecamatan || rawItem.kecamatan,
          kelurahan: prop.kelurahan || rawItem.kelurahan,
          alamat: prop.alamat || rawItem.alamat,
          lat: prop.lat || rawItem.lat || f.geometry?.coordinates?.[1],
          lng: prop.lng || rawItem.lng || f.geometry?.coordinates?.[0],
        },
        lineCount: 0,
      });
      return;
    }

    if (prop.category === 'Koperasi Merah Putih' || prop.category === 'Koperasi') {
      const rawItem = (Array.isArray(koperasiData) ? koperasiData : []).find(k => String(k.id) === String(prop.id)) || {};
      setSelectedId(`Koperasi:${prop.id}`);
      setRelatedIds(new Set());
      setDistributionLines(null);
      setSelectedEntity({
        type: 'Koperasi',
        data: {
          id: prop.id,
          nama: prop.name || rawItem.nama,
          kecamatan: prop.kecamatan || rawItem.kecamatan,
          kelurahan: prop.kelurahan || rawItem.kelurahan,
          alamat: prop.alamat || rawItem.alamat,
          lat: prop.lat || rawItem.lat || f.geometry?.coordinates?.[1],
          lng: prop.lng || rawItem.lng || f.geometry?.coordinates?.[0],
        },
        lineCount: 0,
      });
      return;
    }

    const key = `${prop.category}:${prop.id}`;
    setSelectedId(key);

    const lines = [];
    const related = new Set();

    if (prop.category === 'Sekolah') {
      // Cari relasi berdasarkan nama sekolah
      const rels = relationsData.filter(
        r => r.namaSekolah === prop.name
          && !isNaN(r.latSPPG) && !isNaN(r.lngSPPG)
          && !isNaN(r.latSek) && !isNaN(r.lngSek)
      );
      rels.forEach(r => {
        // [POIN 1] Garis: SPPG (start) → Sekolah (end)
        lines.push({
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [
              [r.lngSPPG, r.latSPPG],   // ← titik awal: SPPG
              [r.lngSek, r.latSek],    // ← titik akhir: Sekolah
            ],
          },
          properties: { namaSPPG: r.namaSPPG },
        });
        const sppg = sppgData.find(s => s.nama === r.namaSPPG);
        if (sppg) related.add(`SPPG:${sppg.id}`);
      });

      const sekObj = sekolahData.find(s => s.id === prop.id)
        || { id: prop.id, nama: prop.name, alamat: prop.alamat, jumlahSiswa: prop.jumlahSiswa, imageUrl: prop.imageUrl, namaSPPG: prop.sub };
      setSelectedEntity({ type: 'Sekolah', data: sekObj, lineCount: lines.length });

    } else if (prop.category === 'SPPG') {
      const rels = relationsData.filter(
        r => r.namaSPPG === prop.name
          && !isNaN(r.latSek) && !isNaN(r.lngSek)
          && !isNaN(r.latSPPG) && !isNaN(r.lngSPPG)
      );
      rels.forEach(r => {
        // [POIN 1] Garis: SPPG (start) → Sekolah (end)
        lines.push({
          type: 'Feature',
          geometry: {
            type: 'LineString',
            coordinates: [
              [r.lngSPPG, r.latSPPG],   // ← titik awal: SPPG
              [r.lngSek, r.latSek],    // ← titik akhir: Sekolah
            ],
          },
          properties: { namaSekolah: r.namaSekolah },
        });
        const sek = sekolahData.find(s => s.nama === r.namaSekolah);
        if (sek) related.add(`Sekolah:${sek.id}`);
      });

      const sppgObj = sppgData.find(s => s.id === prop.id)
        || { id: prop.id, nama: prop.name, kecamatan: prop.sub, alamat: prop.alamat, namaKa: prop.namaKa, imageUrl: prop.imageUrl };
      setSelectedEntity({ type: 'SPPG', data: sppgObj, lineCount: lines.length });
    }

    setRelatedIds(related);
    setDistributionLines(lines.length > 0 ? { type: 'FeatureCollection', features: lines } : null);
  }, [relationsData, sppgData, sekolahData, setSelectedEntity, clearSelected]);

  const handleHover = useCallback((e) => {
    const f = e.features?.[0];
    if (!f) {
      setHoverInfo(null);
      return;
    }
    // Hover pada cluster sekolah
    if (f.layer?.id === 'sekolah-clusters-layer') {
      setHoverInfo({
        lng: e.lngLat.lng,
        lat: e.lngLat.lat,
        props: {
          name: `${f.properties.point_count} Sekolah`,
          category: 'Kelompok Sekolah',
          sub: 'Klik untuk memperbesar peta wilayah ini',
        },
      });
      return;
    }
    setHoverInfo({ lng: e.lngLat.lng, lat: e.lngLat.lat, props: f.properties });
  }, []);

  const [useFallbackStyle, setUseFallbackStyle] = useState(false);

  const handleMapError = useCallback((e) => {
    const err = e?.error || e;
    const msg = err?.message || String(err || '');
    // Tangani jika style.json Carto gagal dimuat (misal terblokir ekstensi adblock / network error)
    if (
      !useFallbackStyle &&
      (msg.includes('cartocdn') ||
       msg.includes('style.json') ||
       msg.includes('NetworkError') ||
       msg.includes('AJAXError') ||
       msg.includes('Failed to fetch'))
    ) {
      console.warn('[MapSection] Style basemap Carto terblokir/gagal dimuat. Mengalihkan ke basemap raster fallback:', msg);
      setUseFallbackStyle(true);
    }
  }, [useFallbackStyle]);

  const mapStyle = useFallbackStyle
    ? (FALLBACK_STYLES[theme] || FALLBACK_STYLES.dark)
    : (MAP_STYLES[theme] || MAP_STYLES.dark);

  // Layer toggle items
  const LAYER_ITEMS = [
    { key: 'SPPG', label: 'Titik SPPG', dot: '#B45309' },
    { key: 'Sekolah', label: 'Sekolah', dot: '#2563EB' },
    { key: 'BuruanSae', label: 'Buruan SAE', dot: '#15803D' },
    { key: 'Pasar', label: 'Pasar', dot: '#D97706' },
    { key: 'Koperasi', label: 'Koperasi', dot: '#B91C1C' },
    { key: 'FSVA', label: 'Pangan (FSVA)', dot: '#047857' },
  ];

  return (
    <div
      ref={wrapperRef}
      className="relative font-sans w-full h-full rounded-2xl md:rounded-[2rem] overflow-hidden"
    >
      <Map
        ref={mapRef}
        mapLib={maplibregl}
        initialViewState={{ longitude: 107.6191, latitude: -6.9175, zoom: 11.5, pitch: 25 }}
        mapStyle={mapStyle}
        style={{ width: '100%', height: '100%' }}
        onError={handleMapError}
        cooperativeGestures={true}
        locale={{
          'CooperativeGesturesHandler.MobileHelpText': 'Gunakan dua jari untuk menggeser peta',
          'CooperativeGesturesHandler.WindowsHelpText': 'Gunakan Ctrl + scroll untuk memperbesar peta',
          'CooperativeGesturesHandler.MacHelpText': 'Gunakan ⌘ + scroll untuk memperbesar peta',
        }}
        onLoad={(e) => {
          if (!mapScrollLock) e.target.cooperativeGestures?.disable();
        }}
        interactiveLayerIds={[
          'sppg-layer', 'sekolah-clusters-layer', 'sekolah-unclustered-layer',
          'pts-dimmed-layer', 'pts-related-layer', 'pts-selected-layer',
          'buruan-sae-layer', 'pasar-layer', 'koperasi-layer'
        ]}
        onMouseMove={handleHover}
        onClick={handleClick}
        cursor={hoverInfo ? 'pointer' : 'grab'}
      >
        {/* FSVA & zones ALWAYS rendered first */}
        <Source id="fsva-src" type="geojson" data={fsvaGeoJSON}>
          <Layer id="fsva-fill" type="fill" paint={FSVA_PAINT} />
        </Source>
        <Source id="pasar-src" type="geojson" data={pasarGeoJSON}>
          <Layer id="pasar-layer" type="circle" paint={{ ...PASAR_PAINT, 'circle-opacity': selectedId ? 0.1 : 0.9, 'circle-stroke-width': selectedId ? 0 : 2 }} />
        </Source>
        <Source id="koperasi-src" type="geojson" data={koperasiGeoJSON}>
          <Layer id="koperasi-layer" type="circle" paint={{ ...KOPERASI_PAINT, 'circle-opacity': selectedId ? 0.1 : 0.9, 'circle-stroke-width': selectedId ? 0 : 2 }} />
        </Source>

        {/* [POIN 2 FIX] Buruan SAE split menjadi 2 layer:
            - buruan-sae-bright: marker terang (idle atau dipilih)
            - buruan-sae-dim   : marker transparan (tidak dipilih saat ada selection) */}
        <Source id="buruan-sae-bright-src" type="geojson" data={buruanSaeBrightGeoJSON}>
          <Layer id="buruan-sae-layer" type="circle" paint={BURUAN_SAE_PAINT} />
        </Source>
        <Source id="buruan-sae-dim-src" type="geojson" data={buruanSaeDimGeoJSON}>
          <Layer id="buruan-sae-dim-layer" type="circle" paint={BURUAN_SAE_PAINT_DIM} />
        </Source>

        {/* Titik SPPG selalu mandiri (Unclustered hub) */}
        <Source id="sppg-src" type="geojson" data={selectedId ? { type: 'FeatureCollection', features: [] } : sppgGeoJSON}>
          <Layer id="sppg-layer" type="circle" paint={SPPG_PAINT_NORMAL} />
        </Source>

        {/* Titik Sekolah dengan Smart Clustering MapLibre (Mengelompok saat zoom kota, memecah saat zoom kelurahan) */}
        <Source
          id="sekolah-src"
          type="geojson"
          data={selectedId ? { type: 'FeatureCollection', features: [] } : sekolahGeoJSON}
          cluster={true}
          clusterMaxZoom={13}
          clusterRadius={45}
        >
          {/* Cluster circle pin */}
          <Layer
            id="sekolah-clusters-layer"
            type="circle"
            filter={['has', 'point_count']}
            paint={{
              'circle-color': [
                'step',
                ['get', 'point_count'],
                '#3B82F6',
                25,
                '#2563EB',
                75,
                '#1D4ED8',
              ],
              'circle-radius': [
                'step',
                ['get', 'point_count'],
                14,
                25,
                18,
                75,
                23,
              ],
              'circle-stroke-width': 2,
              'circle-stroke-color': '#FFFFFF',
              'circle-opacity': 0.92,
            }}
          />
          {/* Cluster count label */}
          <Layer
            id="sekolah-cluster-count-layer"
            type="symbol"
            filter={['has', 'point_count']}
            layout={{
              'text-field': '{point_count_abbreviated}',
              'text-size': 11,
              'text-allow-overlap': true,
              'text-ignore-placement': true,
            }}
            paint={{
              'text-color': '#FFFFFF',
            }}
          />
          {/* Unclustered individual school pin saat diperbesar */}
          <Layer
            id="sekolah-unclustered-layer"
            type="circle"
            filter={['!', ['has', 'point_count']]}
            paint={SEKOLAH_PAINT_NORMAL}
          />
        </Source>

        {/* Dimmed unrelated points */}
        <Source id="pts-dim-src" type="geojson" data={selectedId ? dimmedGeoJSON : { type: 'FeatureCollection', features: [] }}>
          <Layer id="pts-dimmed-layer" type="circle" paint={POINT_PAINT_DIM} />
        </Source>

        {/* Related points (full opacity) */}
        <Source id="pts-rel-src" type="geojson" data={selectedId ? relatedGeoJSON : { type: 'FeatureCollection', features: [] }}>
          <Layer id="pts-related-layer" type="circle" paint={POINT_PAINT_RELATED} />
        </Source>

        {/* Selected point — on top */}
        <Source id="pts-sel-src" type="geojson" data={selectedGeoJSON}>
          <Layer id="pts-selected-layer" type="circle" paint={SELECTED_PAINT} />
        </Source>

        {/* [POIN 1] Distribution lines — SPPG (source) → Sekolah (target) */}
        <Source id="lines-src" type="geojson" data={distributionLines ?? { type: 'FeatureCollection', features: [] }}>
          <Layer id="lines-layer" type="line" paint={LINE_PAINT} />
        </Source>

        {/* Hover tooltip */}
        {hoverInfo && (
          <Popup longitude={hoverInfo.lng} latitude={hoverInfo.lat} closeButton={false} anchor="bottom" offset={14} className="custom-popup">
            <div className="px-3 py-2 rounded-xl text-xs font-semibold shadow-xl"
              style={{ background: 'var(--popup-bg)', border: '1px solid var(--popup-border)', color: 'var(--text-primary)' }}>
              <p className="text-[10px] font-bold uppercase tracking-wider mb-0.5"
                style={{
                  color:
                    hoverInfo.props.category === 'SPPG' ? '#B45309' :
                      hoverInfo.props.category === 'Buruan SAE' ? '#15803D' : '#2563EB'
                }}>
                {hoverInfo.props.category}
              </p>
              <p className="max-w-[220px] leading-snug font-medium">{hoverInfo.props.name}</p>
              {hoverInfo.props.category === 'Buruan SAE' && hoverInfo.props.kecamatan && (
                <p className="text-[10px] mt-0.5 text-[var(--text-muted)]">{hoverInfo.props.kecamatan}</p>
              )}
              {hoverInfo.props.category === 'SPPG' && (() => {
                const rep = sppgSummaryMap
                  ? (sppgSummaryMap[hoverInfo.props.id] || sppgSummaryMap[hoverInfo.props.name])
                  : null;
                if (!rep?.latest_menu_name) return null;
                const updateDate = rep.latest_menu_date || rep.latest_menu_updated_at || rep.date;
                return (
                  <div className="mt-1.5 pt-1.5 border-t border-[var(--border-subtle)] text-[10px]">
                    <p className="font-semibold text-blue-700 dark:text-blue-400 truncate max-w-[220px]">
                      🍴 {rep.latest_menu_name}
                    </p>
                    {updateDate && (
                      <p className="text-[9px] text-[var(--text-muted)] mt-0.5">
                        Terakhir diperbarui: {formatIndoDate(updateDate)}
                      </p>
                    )}
                  </div>
                );
              })()}
            </div>
          </Popup>
        )}
      </Map>

      {/* Modal / Dialog Entitas Tanpa Rute (Khusus Tampilan Admin) */}
      {isAdmin && showUnroutedModal && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
          style={{ background: 'rgba(0, 0, 0, 0.55)', backdropFilter: 'blur(8px)' }}
          onClick={() => setShowUnroutedModal(false)}
        >
          <div
            className="modal-enter w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            style={{
              background: 'var(--bg-surface)',
              border: '1px solid var(--border-subtle)',
              maxHeight: '85dvh',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="p-5 border-b flex items-start justify-between flex-shrink-0" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/25">
                    Perlu Perhatian
                  </span>
                  <span className="text-[11px] font-medium tabular-nums" style={{ color: 'var(--text-muted)' }}>
                    {totalUnrouted} entitas terdeteksi
                  </span>
                </div>
                <h3 className="text-base font-bold mt-1.5" style={{ color: 'var(--text-primary)' }}>
                  Entitas Tanpa Jalur Distribusi
                </h3>
                <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  SPPG dan Sekolah sasaran yang belum terhubung atau belum memiliki garis distribusi rute MBG aktif.
                </p>
              </div>
              <button
                onClick={() => setShowUnroutedModal(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center transition-colors ml-2 flex-shrink-0"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}
              >
                ✕
              </button>
            </div>

            {/* Tabs */}
            <div className="p-3 border-b flex gap-2 flex-shrink-0" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)' }}>
              <button
                onClick={() => setUnroutedTab('sppg')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                  unroutedTab === 'sppg'
                    ? 'shadow-sm'
                    : 'opacity-70 hover:opacity-100'
                }`}
                style={
                  unroutedTab === 'sppg'
                    ? { background: 'var(--bg-surface)', color: 'var(--color-brand-accent)', border: '1px solid rgba(212,175,55,0.35)' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <span>SPPG</span>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold tabular-nums">
                  {unroutedSPPG.length}
                </span>
              </button>
              <button
                onClick={() => setUnroutedTab('sekolah')}
                className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-colors flex items-center justify-center gap-2 ${
                  unroutedTab === 'sekolah'
                    ? 'shadow-sm'
                    : 'opacity-70 hover:opacity-100'
                }`}
                style={
                  unroutedTab === 'sekolah'
                    ? { background: 'var(--bg-surface)', color: '#2563EB', border: '1px solid rgba(59,130,246,0.35)' }
                    : { color: 'var(--text-secondary)' }
                }
              >
                <span>Sekolah</span>
                <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-blue-500/15 text-blue-700 dark:text-blue-300 font-bold tabular-nums">
                  {unroutedSekolah.length}
                </span>
              </button>
            </div>

            {/* Filter inside modal */}
            <div className="px-5 py-3 border-b flex-shrink-0" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
              <div className="relative">
                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  value={unroutedSearch}
                  onChange={(e) => setUnroutedSearch(e.target.value)}
                  placeholder={unroutedTab === 'sppg' ? "Cari nama, kecamatan, atau alamat SPPG..." : "Cari nama, kecamatan, atau kelurahan Sekolah..."}
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-xl focus:outline-none"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                />
                {unroutedSearch && (
                  <button
                    onClick={() => setUnroutedSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* List */}
            <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3 space-y-2.5">
              {unroutedTab === 'sppg' ? (
                filteredUnroutedSPPG.length > 0 ? (
                  filteredUnroutedSPPG.map((s) => (
                    <div
                      key={s.id}
                      onClick={() => handleSelectUnrouted(s, 'SPPG')}
                      className="p-3.5 rounded-2xl border transition-colors cursor-pointer hover:border-amber-500/50 hover:bg-amber-500/5 group"
                      style={{
                        background: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-bold text-amber-700 dark:text-amber-400 group-hover:text-amber-600 dark:group-hover:text-amber-300 truncate" title={s.nama}>
                            {s.nama}
                          </h4>
                          {s.namaYayasan && (
                            <p className="text-[10px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }} title={s.namaYayasan}>
                              {s.namaYayasan}
                            </p>
                          )}
                          <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                            {s.kecamatan ? `Kec. ${s.kecamatan}` : 'Kecamatan belum diatur'}
                            {s.kelurahan ? ` — Kel. ${s.kelurahan}` : ''}
                          </p>
                          {s.alamat && (
                            <p className="text-[10px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }} title={s.alamat}>
                              {s.alamat}
                            </p>
                          )}
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/25 whitespace-nowrap">
                            Tanpa Rute
                          </span>
                          <span className="text-[10px] text-amber-700 dark:text-amber-400 font-semibold mt-1 whitespace-nowrap">
                            Fokus di Peta →
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                    {unroutedSearch ? `Tidak ada SPPG yang cocok dengan "${unroutedSearch}"` : 'Semua SPPG telah memiliki jalur distribusi aktif.'}
                  </div>
                )
              ) : (
                filteredUnroutedSekolah.length > 0 ? (
                  filteredUnroutedSekolah.map((sek) => (
                    <div
                      key={sek.id}
                      onClick={() => handleSelectUnrouted(sek, 'Sekolah')}
                      className="p-3.5 rounded-2xl border transition-colors cursor-pointer hover:border-blue-500/50 hover:bg-blue-500/5 group"
                      style={{
                        background: 'var(--bg-elevated)',
                        borderColor: 'var(--border-subtle)',
                      }}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-bold text-blue-700 dark:text-blue-400 group-hover:text-blue-600 dark:group-hover:text-blue-300 truncate" title={sek.nama}>
                            {sek.nama}
                          </h4>
                          <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                            {sek.kecamatan ? `Kec. ${sek.kecamatan}` : 'Kecamatan belum diatur'}
                            {sek.kelurahan ? ` — Kel. ${sek.kelurahan}` : ''}
                          </p>
                          {sek.alamat && (
                            <p className="text-[10px] mt-0.5 truncate" style={{ color: 'var(--text-muted)' }} title={sek.alamat}>
                              {sek.alamat}
                            </p>
                          )}
                          <p className="text-[10px] mt-1 font-medium" style={{ color: sek.namaSPPG ? 'var(--text-muted)' : 'var(--color-status-error)' }}>
                            {sek.namaSPPG ? `Disuplai: ${sek.namaSPPG}` : 'Belum memiliki SPPG pengirim'}
                          </p>
                        </div>
                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-red-500/10 text-red-700 dark:text-red-300 border border-red-500/25 whitespace-nowrap">
                            Tanpa Rute
                          </span>
                          {sek.jumlahSiswa > 0 && (
                            <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300 tabular-nums whitespace-nowrap">
                              {sek.jumlahSiswa.toLocaleString('id-ID')} siswa
                            </span>
                          )}
                          <span className="text-[10px] text-blue-700 dark:text-blue-400 font-semibold mt-1 whitespace-nowrap">
                            Fokus di Peta →
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="py-10 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                    {unroutedSearch ? `Tidak ada Sekolah yang cocok dengan "${unroutedSearch}"` : 'Semua Sekolah telah memiliki jalur distribusi aktif.'}
                  </div>
                )
              )}
            </div>

            {/* Footer */}
            <div className="p-3 border-t flex justify-end flex-shrink-0" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)' }}>
              <button
                onClick={() => setShowUnroutedModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold transition-colors"
                style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)' }}
              >
                Tutup
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Top Overlay Controls — Sejajar rapi di HP, tata letak klasik di desktop */}
      <div className="absolute top-3 md:top-4 inset-x-3 md:inset-x-4 z-20 flex items-start gap-2 pointer-events-none">
        {isAdmin && (
          <div className="pointer-events-auto flex-shrink-0 md:absolute md:top-0 md:left-0">
            <button onClick={() => setShowUnroutedModal(true)}
              className="flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl md:rounded-2xl text-xs font-bold transition-all shadow-lg"
              style={{ background: totalUnrouted > 0 ? 'rgba(239,68,68,0.18)' : 'var(--bg-glass)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', border: totalUnrouted > 0 ? '1px solid rgba(239,68,68,0.45)' : '1px solid var(--border-subtle)', color: totalUnrouted > 0 ? '#ef4444' : 'var(--text-secondary)' }}
              title="Lihat daftar SPPG dan Sekolah yang belum memiliki jalur distribusi">
              <span className="relative flex h-2.5 w-2.5">
                {totalUnrouted > 0 && <span className="hidden md:inline-flex animate-ping absolute h-full w-full rounded-full bg-red-400 opacity-75" />}
                <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${totalUnrouted > 0 ? 'bg-red-500' : 'bg-slate-400'}`} />
              </span>
              <span className="hidden sm:inline">Tanpa Rute</span>
              <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black"
                style={{ background: totalUnrouted > 0 ? 'rgba(239,68,68,0.25)' : 'var(--bg-elevated)', color: totalUnrouted > 0 ? '#ef4444' : 'var(--text-muted)' }}>
                {totalUnrouted}
              </span>
            </button>
          </div>
        )}
        {/* Search bar */}
        <div className="pointer-events-auto flex-1 min-w-0 md:flex-none md:w-[90%] md:max-w-lg md:mx-auto" ref={searchEl}>
          <div className="relative">
            <svg className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 w-4 h-4 sm:w-5 sm:h-5" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input type="text" value={query} onChange={e => handleQuery(e.target.value)}
              onFocus={() => setShowSug(true)} onBlur={() => setTimeout(() => setShowSug(false), 150)}
              placeholder="Cari SPPG, Sekolah, Buruan SAE…"
              className="w-full pl-9 sm:pl-12 pr-8 sm:pr-10 py-2.5 md:py-3.5 text-xs sm:text-sm rounded-xl md:rounded-2xl focus:outline-none shadow-lg"
              style={{ background: 'var(--bg-glass)', backdropFilter: 'blur(16px)', WebkitBackdropFilter: 'blur(16px)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
            {query && <button onClick={() => { setQuery(''); setSuggest([]); }} className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 text-xs sm:text-sm font-bold" style={{ color: 'var(--text-muted)' }}>✕</button>}
          </div>
          {showSug && suggest.length > 0 && (
            <ul className="mt-2 rounded-2xl overflow-hidden shadow-2xl max-h-[45vh] overflow-y-auto" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
              {suggest.map((r, i) => (
                <li key={i}>
                  <button onMouseDown={() => jumpTo(r.lat, r.lng, r.label)}
                    className="w-full flex items-center gap-2.5 sm:gap-3 px-3.5 sm:px-5 py-2.5 sm:py-3 text-left transition-colors hover:bg-[var(--bg-elevated)]">
                    <span className={`text-[9px] sm:text-[10px] font-black uppercase tracking-wider px-2 sm:px-2.5 py-0.5 rounded-full flex-shrink-0 ${r.type === 'SPPG' ? 'bg-amber-500/20 text-amber-400' :
                      r.type === 'Buruan SAE' ? 'bg-emerald-500/20 text-emerald-400' :
                        r.type === 'Pasar' ? 'bg-orange-500/20 text-orange-400' :
                          r.type === 'Koperasi' ? 'bg-red-500/20 text-red-400' : 'bg-blue-500/20 text-blue-400'}`}>{r.type}</span>
                    <span className="text-xs sm:text-sm truncate" style={{ color: 'var(--text-primary)' }}>{r.label}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Tombol kanan mobile (Layer + Refresh) & desktop Refresh */}
        <div className="pointer-events-auto flex items-center gap-1.5 flex-shrink-0 md:absolute md:top-0 md:right-0">
          <button type="button" onClick={() => setShowLayerMenu(p => !p)} aria-expanded={showLayerMenu} aria-label="Filter Layer Peta"
            className="md:hidden h-10 px-3 rounded-xl flex items-center gap-1.5 text-xs font-bold shadow-lg active:scale-95 transition-[background,transform] duration-150"
            style={{ background: showLayerMenu ? 'var(--color-brand-primary)' : 'var(--bg-surface)', border: '1px solid var(--border-subtle)', color: showLayerMenu ? '#FFFFFF' : 'var(--text-primary)' }}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 6l9-4 9 4-9 4-9-4zm0 6l9 4 9-4m-18 6l9 4 9-4" />
            </svg>
            <span>Layer</span>
          </button>
          <button onClick={handleRefreshMap} aria-label="Refresh dan reset tampilan peta" title="Refresh & Reset Tampilan Peta"
            className="w-10 h-10 md:w-9 md:h-9 rounded-xl flex items-center justify-center active:scale-95 transition-[background,box-shadow,transform] duration-150 ease-out"
            style={{ background: 'var(--bg-glass)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', border: '1px solid var(--border-subtle)', borderTop: '1px solid rgba(255,255,255,0.22)', color: 'var(--text-secondary)', boxShadow: '0 2px 8px rgba(0,0,0,0.08)' }}>
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>

      {/* Layer filters — popover di HP saat toggle aktif, card tetap di desktop */}
      <div className={`${showLayerMenu ? 'block' : 'hidden'} md:block absolute top-14 right-3 md:top-4 md:right-14 z-20`}>
        <div className="rounded-2xl p-3 space-y-1.5 min-w-[165px] md:min-w-[150px] shadow-2xl md:shadow-none"
          style={{ background: showLayerMenu ? 'var(--bg-surface)' : 'var(--bg-glass)', backdropFilter: 'blur(14px)', WebkitBackdropFilter: 'blur(14px)', border: '1px solid var(--border-subtle)' }}>
          <div className="flex items-center justify-between px-1 mb-1.5">
            <p className="text-[11px] md:text-[8px] font-bold md:font-black uppercase tracking-wider md:tracking-[0.25em]" style={{ color: 'var(--text-muted)' }}>Layer Peta</p>
            <button
              type="button"
              onClick={() => setShowLayerMenu(false)}
              className="md:hidden w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold active:scale-95"
              style={{ color: 'var(--text-muted)' }}
              aria-label="Tutup Layer"
            >
              ✕
            </button>
          </div>
          {LAYER_ITEMS.map(({ key, label, dot, emoji }) => (
            <button key={key} onClick={() => toggleFilter(key)}
              className="w-full flex items-center justify-between px-3 py-2 md:px-2.5 md:py-1.5 rounded-xl text-xs md:text-[10px] font-bold transition-colors"
              style={{
                background: filters[key] ? 'var(--bg-elevated)' : 'transparent',
                border: `1px solid ${filters[key] ? dot + '60' : 'transparent'}`,
                color: filters[key] ? 'var(--text-primary)' : 'var(--text-muted)',
              }}>
              <span className="flex items-center gap-1.5">
                {emoji && <span className="hidden md:inline">{emoji}</span>}
                {label}
              </span>
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: filters[key] ? dot : 'var(--border-subtle)' }} />
            </button>
          ))}

          {/* Legend */}
          <div className="mt-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="text-[11px] md:text-[8px] font-semibold uppercase tracking-wider mb-1.5 px-1" style={{ color: 'var(--text-muted)' }}>Keterangan</p>
            {[
              { dot: '#B45309', label: 'SPPG' },
              { dot: '#2563EB', label: 'Sekolah' },
              { dot: '#15803D', label: 'Buruan SAE' },
              { dot: '#D97706', label: 'Pasar Tradisional' },
              { dot: '#B91C1C', label: 'Koperasi' },
            ].map(({ dot, label }) => (
              <div key={label} className="flex items-center gap-1.5 px-1 py-0.5">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: dot }} />
                <span className="text-[10px] text-[var(--text-secondary)]">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tombol mode gestur peta khusus HP agar scroll halaman tidak terjebak di peta */}
      {!selectedId && (
        <button
          type="button"
          onClick={() => setMapScrollLock(prev => !prev)}
          className="md:hidden absolute bottom-3 left-3 z-20 min-h-[40px] px-3.5 py-2 rounded-full text-xs font-semibold flex items-center gap-2 shadow-lg active:scale-95 transition-[background,transform] duration-150"
          style={{
            background: mapScrollLock ? 'var(--bg-surface)' : 'var(--color-brand-primary)',
            color: mapScrollLock ? 'var(--text-primary)' : '#FFFFFF',
            border: '1px solid var(--border-subtle)',
          }}
          title={mapScrollLock ? 'Ketuk untuk geser peta dengan 1 jari' : 'Ketuk untuk kunci peta agar scroll halaman lebih mudah'}
        >
          {mapScrollLock ? (
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0110 0v4" />
            </svg>
          ) : (
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M7 11.5V14m0-2.5v-6a1.5 1.5 0 113 0m-3 6a1.5 1.5 0 00-3 0v2a7.5 7.5 0 0015 0v-5a1.5 1.5 0 00-3 0m-6-3V11m0-5.5v-1a1.5 1.5 0 013 0v1m0 0V11m0-5.5a1.5 1.5 0 013 0v3m0 0V11" />
            </svg>
          )}
          <span>{mapScrollLock ? '2 Jari Geser Peta' : '1 Jari Geser Peta'}</span>
        </button>
      )}

      {/**
       * [POIN 2] RESET VIEW BUTTON — Tombol "Reset Isolasi" yang muncul saat ada selection.
       * Di HP diposisikan di bawah search bar agar tidak tertimpa bottom sheet FloatingInfoPanel.
       */}
      {selectedId && (
        <div className="absolute top-[56px] md:top-auto md:bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-wrap items-center justify-center gap-2 max-w-[calc(100%-24px)]">
          {/* Distribusi badge */}
          {distributionLines && (
            <div
              className="px-3 md:px-4 py-1.5 md:py-2 rounded-full flex items-center gap-1.5 md:gap-2 text-[11px] md:text-xs font-bold whitespace-nowrap"
              style={{ background: 'rgba(52,211,153,0.18)', border: '1px solid rgba(52,211,153,0.45)', color: '#34D399', backdropFilter: 'blur(12px)' }}
            >
              <span className="w-2 h-2 rounded-full bg-[#34D399] flex-shrink-0" />
              {distributionLines.features.length} jalur SPPG → Sekolah
            </div>
          )}

          {/* Reset button */}
          <button
            onClick={() => {
              clearSelected();
              setSelectedId(null);
              setRelatedIds(new Set());
              setDistributionLines(null);
            }}
            className="px-3 md:px-4 py-1.5 md:py-2 rounded-full flex items-center gap-1.5 md:gap-2 text-[11px] md:text-xs font-bold transition-all whitespace-nowrap"
            style={{ background: 'rgba(15,23,42,0.75)', border: '1px solid rgba(255,255,255,0.25)', color: '#fff', backdropFilter: 'blur(12px)' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(15,23,42,0.9)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(15,23,42,0.75)'; }}
            title="Kembali ke tampilan normal peta"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Reset Isolasi
          </button>
        </div>
      )}


      {/* Floating info panel */}

      <FloatingInfoPanel
        onDismiss={() => { setDistributionLines(null); setSelectedId(null); setRelatedIds(new Set()); }}
        isAdmin={isAdmin}
      />
    </div>
  );
}