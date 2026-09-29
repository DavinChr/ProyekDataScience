// MapSection.jsx — Komponen Peta Interaktif GIS (MapLibre GL) Program MBG Kota Bandung
// Menampilkan layer titik SPPG, Sekolah, Pasar, Buruan SAE, jalur rute distribusi, radius optimal, dan FSVA pangan

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import { Map, Source, Layer, Popup } from 'react-map-gl';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useDataWarehouse } from '../context/DataWarehouse';
import FloatingInfoPanel from './FloatingInfoPanel';
import MapChatWidget from './MapChatWidget';
import Papa from 'papaparse';
import leven from 'fast-levenshtein';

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

// IMPLEMENTASI REKOMENDASI LAMA
// Memberi nilai pada lokasi berdasarkan kemiripannya dengan keyword yang diberi user ketika search dengan AI chat
// Score: Base score + Bonus score
// Base score: Persentase keyword yang match dengan nama suatu lokasi 
// Bonus score: Diberikan jika keyword sama persis dengan nama pada bagian depan, tengah, atau secara keseluruhan
// function rankLocationMatches(query, datasets, entity) {
//   const normalizedQuery = query.toLowerCase().trim();
//   const queryTokens = normalizedQuery.split(/\s+/).filter(Boolean);
//   const normalizedEntity = entity; //cek lagi
//   const matches = [];

//   datasets.forEach(({ type, data }) => {
//     if (normalizedEntity && type !== normalizedEntity) return;
//     data.forEach(item => {
//       const label = String(item.nama || '').trim();
//       const normalizedLabel = label.toLowerCase();
//       if (!label || !normalizedLabel) return;

//       const tokenMatches = queryTokens.filter(token => normalizedLabel.includes(token)).length;
//       let score = tokenMatches / queryTokens.length;
//       if (normalizedLabel === normalizedQuery) score += 4;
//       else if (normalizedLabel.startsWith(normalizedQuery)) score += 3;
//       else if (normalizedLabel.includes(normalizedQuery)) score += 2;
//       if (score === 0) return;

//       matches.push({
//         type,
//         label,
//         lat: item.lat,
//         lng: item.lng,
//         item,
//         score,
//       });
//     });
//   });

//   return matches
//     .filter(match => !isNaN(match.lat) && !isNaN(match.lng))
//     .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label))
//     .slice(0, 6)
//     .map(match => ({
//       type: match.type,
//       label: match.label,
//       lat: match.lat,
//       lng: match.lng,
//       item: match.item,
//     }));
// }

function rankLocationMatches(query, datasets, entity) {
  const normalizedQuery = query.toLowerCase().toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();;
  const normalizedEntity = entity;
  const matches = []

  datasets.forEach(({ type, data }) => {
    if (normalizedEntity && type !== normalizedEntity) return;

    data.forEach(item => {
      const label = String(item.nama || '').trim();
      const normalizedLabel = label.toLowerCase();
      
      if (!normalizedQuery || !normalizedLabel) return;
      const distance = leven.get(normalizedQuery, normalizedLabel)
      const maxLength = Math.max(normalizedQuery.length, normalizedLabel.length);
      let score = 1 - distance / maxLength;

      // bonus points
      if (normalizedLabel === normalizedQuery) score += 4;
      else if (normalizedLabel.startsWith(normalizedQuery)) score += 3;
      else if (normalizedLabel.includes(normalizedQuery)) score += 2;
      if (score === 0) return;

      matches.push({
        type,
        label,
        lat: item.lat,
        lng: item.lng,
        item,
        score,
      });
    });
  });

  return matches
    .filter(match => !isNaN(match.lat) && !isNaN(match.lng))
    .sort((a, b) => b.score - a.score || a.label.localeCompare(b.label))
    .slice(0, 6)
    .map(match => ({
      type: match.type,
      label: match.label,
      lat: match.lat,
      lng: match.lng,
      item: match.item,
    }));
}

// Layer paint configs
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
    selectedEntity, setSelectedEntity, clearSelected, theme,
    dataVersion, lastMutationEvent,
  } = useDataWarehouse();

  const mapRef = useRef(null);
  const searchEl = useRef(null);
  const wrapperRef = useRef(null);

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

  // Handler untuk MapChatWidget
  // START HERE
  const handleLayerVisibility = useCallback((layerKey, visible, exclude = false) => {
    if (exclude) {
      setFilters({
        SPPG: layerKey === 'SPPG' ? Boolean(visible) : !Boolean(visible),
        Sekolah: layerKey === 'Sekolah' ? Boolean(visible) : !Boolean(visible),
        BuruanSae: layerKey === 'BuruanSae' ? Boolean(visible) : !Boolean(visible),
        Pasar: layerKey === 'Pasar' ? Boolean(visible) : !Boolean(visible),
        Koperasi: layerKey === 'Koperasi' ? Boolean(visible) : !Boolean(visible),
        FSVA: layerKey === 'FSVA' ? Boolean(visible) : !Boolean(visible),
      });
      return;
    }

    setFilters(previous => ({ ...previous, [layerKey]: Boolean(visible) }));
  }, []);

  // Menerima keyword lalu mencari lokasi dengan nama termirip dan berdasarkan tipe entitas (SPPG, Sekolah, etc). 
  const handleSearchByName = useCallback((queryStr, entity) => {
    if (!queryStr) return { found: false };
    const lower = queryStr.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\s+/g, ' ').trim();
    const candidates = rankLocationMatches(lower, [
      { type: 'SPPG', data: sppgData },
      { type: 'Sekolah', data: sekolahData },
      { type: 'Buruan SAE', data: buruanSaeData },
      { type: 'Pasar', data: pasarData },
      { type: 'Koperasi', data: koperasiData },
    ], entity);

    return candidates.length > 0 ? { found: true, candidates } : { found: false };
  }, [sppgData, sekolahData, buruanSaeData, pasarData, koperasiData]);

  // Melompat ke lokasi yang dipilih user melalui AI chat
  const handleSelectSearchLocation = useCallback((candidate) => {
    if (!candidate) return;
    jumpTo(candidate.lat, candidate.lng, candidate.label);
  }, [jumpTo]);

  const handleDisplayByName = useCallback((queryStr) => {
    if (!queryStr) return { success: false };
    const lower = queryStr.toLowerCase().trim();

    // 1. SPPG
    const sppg = sppgData.find(d => d.nama?.toLowerCase().includes(lower));
    if (sppg) {
      const rels = relationsData.filter(
        r => r.namaSPPG === sppg.nama && !isNaN(r.latSek) && !isNaN(r.lngSek) && !isNaN(r.latSPPG) && !isNaN(r.lngSPPG)
      );
      const lines = [];
      const related = new Set();
      rels.forEach(r => {
        lines.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [[r.lngSPPG, r.latSPPG], [r.lngSek, r.latSek]] },
          properties: { namaSekolah: r.namaSekolah },
        });
        const sek = sekolahData.find(s => s.nama === r.namaSekolah);
        if (sek) related.add(`Sekolah:${sek.id}`);
      });
      setSelectedId(`SPPG:${sppg.id}`);
      setRelatedIds(related);
      setDistributionLines(lines.length > 0 ? { type: 'FeatureCollection', features: lines } : null);
      setSelectedEntity({ type: 'SPPG', data: sppg, lineCount: lines.length });
      if (!isNaN(sppg.lat) && !isNaN(sppg.lng)) {
        jumpTo(sppg.lat, sppg.lng, sppg.nama);
      }
      return { success: true, item: sppg, type: 'SPPG' };
    }

    // 2. Sekolah
    const sek = sekolahData.find(d => d.nama?.toLowerCase().includes(lower));
    if (sek) {
      const rels = relationsData.filter(
        r => r.namaSekolah === sek.nama && !isNaN(r.latSPPG) && !isNaN(r.lngSPPG) && !isNaN(r.latSek) && !isNaN(r.lngSek)
      );
      const lines = [];
      const related = new Set();
      rels.forEach(r => {
        lines.push({
          type: 'Feature',
          geometry: { type: 'LineString', coordinates: [[r.lngSPPG, r.latSPPG], [r.lngSek, r.latSek]] },
          properties: { namaSPPG: r.namaSPPG },
        });
        const sp = sppgData.find(s => s.nama === r.namaSPPG);
        if (sp) related.add(`SPPG:${sp.id}`);
      });
      setSelectedId(`Sekolah:${sek.id}`);
      setRelatedIds(related);
      setDistributionLines(lines.length > 0 ? { type: 'FeatureCollection', features: lines } : null);
      setSelectedEntity({ type: 'Sekolah', data: sek, lineCount: lines.length });
      if (!isNaN(sek.lat) && !isNaN(sek.lng)) {
        jumpTo(sek.lat, sek.lng, sek.nama);
      }
      return { success: true, item: sek, type: 'Sekolah' };
    }

    // 3. Buruan SAE
    const bsae = buruanSaeData.find(d => d.nama?.toLowerCase().includes(lower));
    if (bsae) {
      setSelectedId(`BuruanSAE:${bsae.id}`);
      setRelatedIds(new Set());
      setDistributionLines(null);
      setSelectedEntity({ type: 'BuruanSAE', data: bsae, lineCount: 0 });
      if (!isNaN(bsae.lat) && !isNaN(bsae.lng)) {
        jumpTo(bsae.lat, bsae.lng, bsae.nama);
      }
      return { success: true, item: bsae, type: 'BuruanSAE' };
    }

    // 4. Pasar
    const pasar = pasarData.find(d => d.nama?.toLowerCase().includes(lower));
    if (pasar) {
      setSelectedId(`Pasar:${pasar.id}`);
      setRelatedIds(new Set());
      setDistributionLines(null);
      setSelectedEntity({ type: 'Pasar', data: pasar, lineCount: 0 });
      if (!isNaN(pasar.lat) && !isNaN(pasar.lng)) {
        jumpTo(pasar.lat, pasar.lng, pasar.nama);
      }
      return { success: true, item: pasar, type: 'Pasar' };
    }

    // 5. Koperasi
    const kop = koperasiData.find(d => d.nama?.toLowerCase().includes(lower));
    if (kop) {
      setSelectedId(`Koperasi:${kop.id}`);
      setRelatedIds(new Set());
      setDistributionLines(null);
      setSelectedEntity({ type: 'Koperasi', data: kop, lineCount: 0 });
      if (!isNaN(kop.lat) && !isNaN(kop.lng)) {
        jumpTo(kop.lat, kop.lng, kop.nama);
      }
      return { success: true, item: kop, type: 'Koperasi' };
    }

    return { success: false };
  }, [sppgData, sekolahData, buruanSaeData, pasarData, koperasiData, relationsData, setSelectedEntity, jumpTo]);

  const handleChatRefresh = useCallback(() => {
    handleRefreshMap();

  }, [selectedEntity, selectedId, clearSelected, handleRefreshMap]);
// END HERE

  useEffect(() => {
    if (dataVersion === 0 || !mapRef.current) return;
    const bounds = computeBounds(sppgData, sekolahData);
    if (bounds) {
      mapRef.current.fitBounds(bounds, { padding: 60, duration: 1200, maxZoom: 14 });
    }
  }, [dataVersion, sppgData, sekolahData]);

  // GeoJSON utama SPPG & Sekolah.
  // Properti lengkap agar FloatingInfoPanel & hover tooltip mendapat data cukup.
  // Guard: skip row dengan koordinat NaN/zero.
  const pointGeoJSON = useMemo(() => {
    const features = [];
    if (filters.SPPG) sppgData.forEach(d => {
      // Guard koordinat invalid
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
    if (filters.Sekolah) sekolahData.forEach(d => {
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
  }, [sppgData, sekolahData, filters.SPPG, filters.Sekolah]);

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
        properties: { id: d.id, name: d.nama, category: 'Pasar', kecamatan: d.kecamatan }
      }))
    };
  }, [pasarData, filters.Pasar]);

  const koperasiGeoJSON = useMemo(() => {
    if (!filters.Koperasi) return { type: 'FeatureCollection', features: [] };
    return {
      type: 'FeatureCollection',
      features: (Array.isArray(koperasiData) ? koperasiData : []).filter(d => d.lat && d.lng).map(d => ({
        type: 'Feature', geometry: { type: 'Point', coordinates: [d.lng, d.lat] },
        properties: { id: d.id, name: d.nama, category: 'Koperasi Merah Putih', kecamatan: d.kecamatan }
      }))
    };
  }, [koperasiData, filters.Koperasi]);

  // [POIN 1] handleClick — Perbaikan logika routing garis distribusi.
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
      setSelectedId(`Pasar:${prop.id}`);
      setRelatedIds(new Set());
      setDistributionLines(null);
      setSelectedEntity({
        type: 'Pasar',
        data: { id: prop.id, nama: prop.name, kecamatan: prop.kecamatan, alamat: prop.alamat },
        lineCount: 0,
      });
      return;
    }

    if (prop.category === 'Koperasi Merah Putih') {
      setSelectedId(`Koperasi:${prop.id}`);
      setRelatedIds(new Set());
      setDistributionLines(null);
      setSelectedEntity({
        type: 'Koperasi',
        data: { id: prop.id, nama: prop.name, kecamatan: prop.kecamatan, alamat: prop.alamat },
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
    setHoverInfo(f ? { lng: e.lngLat.lng, lat: e.lngLat.lat, props: f.properties } : null);
  }, []);

  const mapStyle = MAP_STYLES[theme] || MAP_STYLES.dark;

  // Layer toggle items
  const LAYER_ITEMS = [
    { key: 'SPPG', label: 'Titik SPPG', dot: '#D4AF37', emoji: '🏭' },
    { key: 'Sekolah', label: 'Sekolah', dot: '#60A5FA', emoji: '🏫' },
    { key: 'BuruanSae', label: 'Buruan SAE', dot: '#10b981', emoji: '🌿' },
    { key: 'Pasar', label: 'Pasar', dot: '#f97316', emoji: '🧺' },
    { key: 'Koperasi', label: 'Koperasi', dot: '#ef4444', emoji: '🏢' },
    { key: 'FSVA', label: 'Pangan (FSVA)', dot: '#22c55e', emoji: '🗺️' },
  ];

  return (
    <div
      ref={wrapperRef}
      className="relative font-sans w-full h-full rounded-[2rem] overflow-hidden"
    >
      <Map
        ref={mapRef}
        mapLib={maplibregl}
        initialViewState={{ longitude: 107.6191, latitude: -6.9175, zoom: 11.5, pitch: 25 }}
        mapStyle={mapStyle}
        style={{ width: '100%', height: '100%' }}
        interactiveLayerIds={[
          'pts-all-layer', 'pts-dimmed-layer', 'pts-related-layer', 'pts-selected-layer',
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

        {/* All points when nothing selected */}
        <Source id="pts-all-src" type="geojson" data={selectedId ? { type: 'FeatureCollection', features: [] } : pointGeoJSON}>
          <Layer id="pts-all-layer" type="circle" paint={POINT_PAINT_NORMAL} />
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
              <p className="text-[9px] font-black uppercase tracking-wider mb-0.5"
                style={{
                  color:
                    hoverInfo.props.category === 'SPPG' ? '#D4AF37' :
                      hoverInfo.props.category === 'Buruan SAE' ? '#10b981' : '#60A5FA'
                }}>
                {hoverInfo.props.category === 'Buruan SAE' ? '🌿 Buruan SAE' : hoverInfo.props.category}
              </p>
              <p className="max-w-[200px] leading-snug">{hoverInfo.props.name}</p>
              {hoverInfo.props.category === 'Buruan SAE' && hoverInfo.props.kecamatan && (
                <p className="text-[9px] mt-0.5 opacity-70">{hoverInfo.props.kecamatan}</p>
              )}
            </div>
          </Popup>
        )}
      </Map>

      {/* Search bar */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 w-[90%] max-w-lg" ref={searchEl}>
        <div className="relative">
          <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input type="text" value={query} onChange={e => handleQuery(e.target.value)}
            onFocus={() => setShowSug(true)} onBlur={() => setTimeout(() => setShowSug(false), 150)}
            placeholder="Cari SPPG, Sekolah, atau Buruan SAE…"
            className="w-full pl-12 pr-10 py-3.5 text-sm rounded-2xl focus:outline-none shadow-lg"
            style={{ background: 'var(--bg-glass)', backdropFilter: 'blur(16px)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
          {query && <button onClick={() => { setQuery(''); setSuggest([]); }} className="absolute right-4 top-1/2 -translate-y-1/2 text-sm font-bold" style={{ color: 'var(--text-muted)' }}>✕</button>}
        </div>
        {showSug && suggest.length > 0 && (
          <ul className="mt-2 rounded-2xl overflow-hidden shadow-2xl" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
            {suggest.map((r, i) => (
              <li key={i}>
                <button onMouseDown={() => jumpTo(r.lat, r.lng, r.label)}
                  className="w-full flex items-center gap-3 px-5 py-3 text-left transition-colors"
                  onMouseEnter={e => e.currentTarget.style.background = 'var(--bg-elevated)'}
                  onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>
                  <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full ${r.type === 'SPPG' ? 'bg-amber-500/20 text-amber-400' :
                    r.type === 'Buruan SAE' ? 'bg-emerald-500/20 text-emerald-400' :
                      r.type === 'Pasar' ? 'bg-orange-500/20 text-orange-400' :
                        r.type === 'Koperasi' ? 'bg-red-500/20 text-red-400' :
                          'bg-blue-500/20 text-blue-400'}`}>{r.type}</span>
                  <span className="text-sm truncate" style={{ color: 'var(--text-primary)' }}>{r.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Layer filters — ENHANCED with Buruan SAE & Pasar */}
      <div className="absolute top-4 right-14 z-20">
        <div className="rounded-2xl p-3 space-y-1.5 min-w-[150px]"
          style={{ background: 'var(--bg-glass)', backdropFilter: 'blur(14px)', border: '1px solid var(--border-subtle)' }}>
          <p className="text-[8px] font-black uppercase tracking-[0.25em] mb-2 px-1" style={{ color: 'var(--text-muted)' }}>Layer Peta</p>
          {LAYER_ITEMS.map(({ key, label, dot, emoji }) => (
            <button key={key} onClick={() => toggleFilter(key)}
              className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-xl text-[10px] font-bold transition-all"
              style={{
                background: filters[key] ? 'var(--bg-elevated)' : 'transparent',
                border: `1px solid ${filters[key] ? dot + '60' : 'transparent'}`,
                color: filters[key] ? 'var(--text-primary)' : 'var(--text-muted)',
              }}>
              <span className="flex items-center gap-1.5">
                <span>{emoji}</span>
                {label}
              </span>
              <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: filters[key] ? dot : 'var(--border-subtle)' }} />
            </button>
          ))}

          {/* Legend */}
          <div className="mt-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="text-[7px] font-black uppercase tracking-widest mb-1.5 px-1" style={{ color: 'var(--text-muted)' }}>Keterangan</p>
            {[
              { dot: '#D4AF37', label: 'SPPG (Emas)' },
              { dot: '#60A5FA', label: 'Sekolah (Biru)' },
              { dot: '#10b981', label: 'Buruan SAE (Hijau)' },
              { dot: '#f97316', label: 'Pasar (Oranye)' },
              { dot: '#ef4444', label: 'Koperasi (Merah)' },
            ].map(({ dot, label }) => (
              <div key={label} className="flex items-center gap-1.5 px-1 py-0.5">
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: dot }} />
                <span className="text-[9px]" style={{ color: 'var(--text-muted)' }}>{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Refresh Map button — menggantikan fullscreen buggy (blank putih).
           Apple §7: spatial consistency — tetap di top-right, origin sama.
           Apple §1: respond segera pada click (flyTo immediate feedback).
           Apple §12: glass material dengan bright top-edge. */}
      <button
        onClick={handleRefreshMap}
        className="absolute top-4 right-4 z-20 w-9 h-9 rounded-xl flex items-center justify-center transition-[background,box-shadow] duration-200 ease-out"
        style={{
          background: 'var(--bg-glass)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          border: '1px solid var(--border-subtle)',
          borderTop: '1px solid rgba(255,255,255,0.22)',
          color: 'var(--text-secondary)',
          boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
        }}
        title="Refresh & Reset Tampilan Peta"
        onMouseEnter={e => {
          e.currentTarget.style.background = 'var(--bg-glass-hover)';
          e.currentTarget.style.boxShadow = '0 4px 16px rgba(0,0,0,0.12)';
        }}
        onMouseLeave={e => {
          e.currentTarget.style.background = 'var(--bg-glass)';
          e.currentTarget.style.boxShadow = '0 2px 8px rgba(0,0,0,0.08)';
        }}
      >
        {/* Refresh icon */}
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
          <path strokeLinecap="round" strokeLinejoin="round"
            d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        </svg>
      </button>

      {/**
       * [POIN 2] RESET VIEW BUTTON — Tombol "Reset Isolasi" yang muncul saat ada selection.
       * Mengembalikan semua layer ke opacity normal dengan satu klik.
       */}
      {selectedId && (
        <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3">
          {/* Distribusi badge */}
          {distributionLines && (
            <div
              className="px-4 py-2 rounded-full flex items-center gap-2 text-xs font-bold"
              style={{ background: 'rgba(52,211,153,0.18)', border: '1px solid rgba(52,211,153,0.45)', color: '#34D399', backdropFilter: 'blur(12px)' }}
            >
              <span className="w-2 h-2 rounded-full bg-[#34D399] animate-pulse flex-shrink-0" />
              {distributionLines.features.length} jalur distribusi SPPG → Sekolah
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
            className="px-4 py-2 rounded-full flex items-center gap-2 text-xs font-bold transition-all"
            style={{ background: 'rgba(255,255,255,0.12)', border: '1px solid rgba(255,255,255,0.25)', color: '#fff', backdropFilter: 'blur(12px)' }}
            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.22)'; }}
            onMouseLeave={e => { e.currentTarget.style.background = 'rgba(255,255,255,0.12)'; }}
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

      {/* Buruan SAE count badge (shifted to bottom-10 right-4 to clear MapLibre attribution) */}
      {filters.BuruanSae && (
        <div className="absolute bottom-10 right-4 z-20 px-4 py-2 rounded-full flex items-center gap-2 text-xs font-bold"
          style={{ background: 'rgba(16,185,129,0.15)', border: '1px solid rgba(16,185,129,0.4)', color: '#10b981', backdropFilter: 'blur(12px)' }}>
          🌿 {buruanSaeData.length} Buruan SAE
        </div>
      )}

      {/* Floating Collapsible Map Navigation Chat Assistant (hidden in AdminDashboard) */}
      {!isAdmin && (
        <MapChatWidget
          onSetLayerVisibility={handleLayerVisibility}
          onSearchLocation={handleSearchByName}
          onSelectSearchLocation={handleSelectSearchLocation}
          onDisplayLocationInfo={handleDisplayByName}
          onRefreshMap={handleChatRefresh}
        />
      )}

      {/* Floating info panel */}

      <FloatingInfoPanel onDismiss={() => { setDistributionLines(null); setSelectedId(null); setRelatedIds(new Set()); }} />
    </div>
  );
}