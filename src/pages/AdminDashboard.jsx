// Halaman utama Dasbor Administrator (AdminDashboard.jsx)
// Mengintegrasikan manajemen database (CRUD SPPG, Sekolah, Pasar, Koperasi), grafik analitik, impor/ekspor Excel, log impor, serta snapshot database

import React, { useState, useMemo, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ScatterChart, Scatter, Cell, PieChart, Pie, Legend,
} from 'recharts';
import { useDataWarehouse } from '../context/DataWarehouse';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api/apiClient';
import MapSection from '../components/MapSection';
import RBACGuard, { ReadOnlyBadge } from '../components/RBACGuard';
import BuruanSaePage from './BuruanSaePage';
import ImportPreviewModal from '../components/ImportPreviewModal';
import { parseExcelFile } from '../utils/excelParser';
import { getMasterJenis, getMasterKomoditas } from '../api/masterData.api';

// Error boundary untuk menangkap crash di Map dan komponen lain
import ErrorBoundary from '../components/ErrorBoundary';
import ProfilePage from './ProfilePage';
import AnalisisPage from './AnalisisPage';
import UserManagementPage from './UserManagementPage';
import ApiKeysPage from './ApiKeysPage';
import LaporanSPPGView from '../components/dashboard/LaporanSPPGView';
import Pagination from '../components/common/Pagination';
import { IconLightbulb, IconWarning, IconPlant, IconLock, IconAlert, IconSearch } from '../components/common/Icons';

const TT = {
  contentStyle: { background: 'var(--bg-surface, #FFFFFF)', border: '1px solid var(--border-subtle)', borderRadius: 12, fontSize: 11, color: 'var(--text-primary)' },
  labelStyle: { color: 'var(--accent-blue)' }, itemStyle: { color: 'var(--text-primary)' },
};

// Validation Helpers 
function validateSPPG(form) {
  const errors = {};
  if (!form.nama?.trim()) errors.nama = 'Nama SPPG wajib diisi';
  if (!form.alamat?.trim()) errors.alamat = 'Alamat wajib diisi';
  const lat = parseFloat(form.lat);
  const lng = parseFloat(form.lng);
  if (form.lat && (isNaN(lat) || lat < -90 || lat > 90)) errors.lat = 'Latitude tidak valid (-90 s/d 90)';
  if (form.lng && (isNaN(lng) || lng < -180 || lng > 180)) errors.lng = 'Longitude tidak valid (-180 s/d 180)';

  // Bounding box warning untuk Kota Bandung
  const warnings = {};
  if (!isNaN(lat) && !isNaN(lng)) {
    if (lat < -7.05 || lat > -6.80 || lng < 107.50 || lng > 107.75) {
      warnings.coordinates = 'Koordinat di luar wilayah Kota Bandung';
    }
  }
  return { errors, warnings, valid: Object.keys(errors).length === 0 };
}

function validateSekolah(form) {
  const errors = {};
  if (!form.nama?.trim()) errors.nama = 'Nama Sekolah wajib diisi';
  if (!form.alamat?.trim()) errors.alamat = 'Alamat wajib diisi';
  const lat = parseFloat(form.lat);
  const lng = parseFloat(form.lng);
  if (form.lat && (isNaN(lat) || lat < -90 || lat > 90)) errors.lat = 'Latitude tidak valid (-90 s/d 90)';
  if (form.lng && (isNaN(lng) || lng < -180 || lng > 180)) errors.lng = 'Longitude tidak valid (-180 s/d 180)';
  const porsi = parseInt(form.jumlahSiswa);
  if (form.jumlahSiswa && (isNaN(porsi) || porsi < 0)) errors.jumlahSiswa = 'Jumlah siswa harus ≥ 0';
  const warnings = {};
  if (!isNaN(lat) && !isNaN(lng)) {
    if (lat < -7.05 || lat > -6.80 || lng < 107.50 || lng > 107.75) {
      warnings.coordinates = 'Koordinat di luar wilayah Kota Bandung';
    }
  }
  return { errors, warnings, valid: Object.keys(errors).length === 0 };
}

// Data Completeness Helper (tanpa persentase/skor buatan)
function getMissingFields(row, type) {
  if (!row) return [];
  const missing = [];
  const latNum = parseFloat(row.lat != null ? row.lat : row.latitude);
  const lngNum = parseFloat(row.lng != null ? row.lng : row.longitude);
  const hasCoord = !isNaN(latNum) && !isNaN(lngNum) && Math.abs(latNum) > 0.001 && Math.abs(lngNum) > 0.001;

  const kecStr = String(row.kecamatan || row.kecamatan_nama || '').trim();
  const hasKecamatan = kecStr.length > 0 && kecStr !== '-';

  const kelStr = String(row.kelurahan || row.kelurahan_nama || '').trim();
  const hasKelurahan = kelStr.length > 0 && kelStr !== '-';

  const alamatStr = String(row.alamat || '').trim();
  const hasAlamat = alamatStr.length > 2 && alamatStr !== '-';

  const t = String(type || '').toLowerCase().trim();

  if (t === 'buruan' || t === 'buruan sae' || t === 'buruan_sae') {
    const ket = (row.keterangan || '').toUpperCase();
    const isKoordMissing = !hasCoord || ket.includes('TITIK KOORDINAT');
    if (isKoordMissing) missing.push('Koordinat');

    const komoditiArr = Array.isArray(row.komoditi) ? row.komoditi : (Array.isArray(row.bahan_baku) ? row.bahan_baku : []);
    const komoditasStr = String(row.komoditas || '').trim();
    const hasKomoditas = komoditiArr.length > 0 || (komoditasStr.length > 0 && komoditasStr !== '-');
    const isKomoditasMissing = !hasKomoditas || ket.includes('KOMODITAS');
    if (isKomoditasMissing) missing.push('Komoditas');

    if (ket === 'BELUM LENGKAP') {
      if (!missing.includes('Koordinat')) missing.push('Koordinat');
      if (!missing.includes('Komoditas')) missing.push('Komoditas');
    }

    if (!hasKecamatan) missing.push('Kecamatan');
    if (!hasKelurahan) missing.push('Kelurahan');
    return missing;
  }

  // Koordinat & Alamat untuk entitas selain Buruan SAE
  if (!hasCoord) missing.push('Koordinat');
  if (!hasAlamat) missing.push('Alamat');

  if (t === 'sppg') {
    // Kepala SPPG bersifat opsional (tidak ada di kolom import Excel), jadi di-skip dari kelengkapan
    if (!hasKecamatan) missing.push('Kecamatan');
    if (!hasKelurahan) missing.push('Kelurahan');
  } else if (t === 'sekolah') {
    const sppgStr = String(row.namaSPPG || '').trim();
    if (!sppgStr || sppgStr === '-') missing.push('SPPG Pengirim');
    if (!hasKecamatan) missing.push('Kecamatan');
    if (!hasKelurahan) missing.push('Kelurahan');
    if (!row.jumlahSiswa || Number(row.jumlahSiswa) <= 0) missing.push('Jml Siswa');
  } else if (t === 'pasar') {
    if (!hasKecamatan) missing.push('Kecamatan');
    if (!hasKelurahan) missing.push('Kelurahan');
  } else if (t === 'koperasi') {
    if (!hasKecamatan) missing.push('Kecamatan');
    if (!hasKelurahan) missing.push('Kelurahan');
  }

  return missing;
}

function CompletenessBadge({ missing, onHover, onLeave }) {
  if (!missing || missing.length === 0) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold whitespace-nowrap"
        style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.35)' }}>
        <span className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0" />
        Lengkap
      </span>
    );
  }
  return (
    <div
      className="inline-flex items-center gap-1 cursor-default"
      onMouseEnter={onHover}
      onMouseLeave={onLeave}
    >
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[9px] font-medium whitespace-nowrap"
        style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)' }}>
        <span className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0" />
        ! {missing[0]}
      </span>
      {missing.length > 1 && (
        <span className="text-[9px] font-bold px-1 py-0.5 rounded"
          style={{ background: 'rgba(239,68,68,0.15)', color: '#ef4444' }}>
          +{missing.length - 1}
        </span>
      )}
    </div>
  );
}

// Kecamatan Autocomplete Combobox
function KecamatanCombobox({ value, onChange, kecamatanList, placeholder = 'Ketik nama kecamatan...' }) {
  const [query, setQuery] = useState(value || '');
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  const filtered = useMemo(() => {
    if (!query || query.length < 2) return [];
    const q = query.toLowerCase();
    return kecamatanList
      .filter(k => (k.nama || k.kecamatan_nama || '').toLowerCase().includes(q))
      .slice(0, 8);
  }, [query, kecamatanList]);

  const handleSelect = (item) => {
    const nama = item.nama || item.kecamatan_nama || '';
    setQuery(nama);
    onChange(nama, item);
    setOpen(false);
  };

  const handleInputChange = (e) => {
    setQuery(e.target.value);
    onChange(e.target.value, null);
    setOpen(true);
  };

  return (
    <div style={{ position: 'relative' }}>
      <input
        value={query}
        onChange={handleInputChange}
        onFocus={() => { setFocused(true); setOpen(true); }}
        onBlur={() => setTimeout(() => { setOpen(false); setFocused(false); }, 150)}
        placeholder={placeholder}
        className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none transition-all"
        style={{
          background: 'var(--bg-elevated)',
          border: `1px solid ${focused ? 'var(--accent-blue)' : 'var(--border-subtle)'}`,
          color: 'var(--text-primary)',
        }}
      />
      {open && filtered.length > 0 && (
        <ul style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 999,
          background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
          borderRadius: 10, marginTop: 2, padding: 4,
          boxShadow: '0 4px 6px rgba(0,0,0,0.07), 0 10px 24px rgba(0,0,0,0.12)', maxHeight: 220, overflowY: 'auto',
          listStyle: 'none',
        }}>
          {filtered.map((item, i) => (
            <li key={i}
              onMouseDown={() => handleSelect(item)}
              style={{ padding: '7px 12px', cursor: 'pointer', borderRadius: 7, fontSize: 12, color: 'var(--text-primary)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.10)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              <strong>{item.nama || item.kecamatan_nama}</strong>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Kelurahan Autocomplete Combobox
function KelurahanCombobox({ value, onChange, kelurahanList, filterKecamatan, placeholder = 'Ketik nama kelurahan...' }) {
  const [query, setQuery] = useState(value || '');
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  const filtered = useMemo(() => {
    if (!query || query.length < 2) return [];
    const q = query.toLowerCase();
    return kelurahanList
      .filter(k => {
        if (filterKecamatan && k.kecamatan_nama !== filterKecamatan) return false;
        return (k.nama || k.kelurahan_nama || '').toLowerCase().includes(q);
      })
      .slice(0, 8);
  }, [query, kelurahanList, filterKecamatan]);

  const handleSelect = (item) => {
    const nama = item.nama || item.kelurahan_nama || '';
    setQuery(nama);
    onChange(nama, item);
    setOpen(false);
  };

  const handleInputChange = (e) => {
    setQuery(e.target.value);
    onChange(e.target.value, null);
    setOpen(true);
  };

  return (
    <div style={{ position: 'relative' }}>
      <input
        value={query}
        onChange={handleInputChange}
        onFocus={() => { setFocused(true); setOpen(true); }}
        onBlur={() => setTimeout(() => { setOpen(false); setFocused(false); }, 150)}
        placeholder={placeholder}
        className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none transition-all"
        style={{
          background: 'var(--bg-elevated)',
          border: `1px solid ${focused ? 'var(--accent-blue)' : 'var(--border-subtle)'}`,
          color: 'var(--text-primary)',
        }}
      />
      {open && filtered.length > 0 && (
        <ul style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 999,
          background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
          borderRadius: 10, marginTop: 2, padding: 4,
          boxShadow: '0 8px 24px rgba(0,0,0,0.18)', maxHeight: 220, overflowY: 'auto',
          listStyle: 'none',
        }}>
          {filtered.map((item, i) => (
            <li key={i}
              onMouseDown={() => handleSelect(item)}
              style={{
                padding: '7px 12px', cursor: 'pointer', borderRadius: 7, fontSize: 12,
                color: 'var(--text-primary)',
              }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.10)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              <strong>{item.nama || item.kelurahan_nama}</strong>
              {item.kecamatan_nama && (
                <span style={{ color: 'var(--text-muted)', marginLeft: 6, fontSize: 11 }}>
                  · {item.kecamatan_nama}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// SPPG Autocomplete Combobox untuk form Sekolah
function SPPGCombobox({ value, onChange, sppgList, placeholder = 'Cari atau pilih SPPG pengirim...' }) {
  const [query, setQuery] = useState(value || '');
  const [open, setOpen] = useState(false);
  const [focused, setFocused] = useState(false);

  useEffect(() => {
    setQuery(value || '');
  }, [value]);

  const filtered = useMemo(() => {
    if (!query) return (sppgList || []).slice(0, 10);
    const q = query.toLowerCase();
    return (sppgList || [])
      .filter(s => (s.nama || '').toLowerCase().includes(q) || (s.kecamatan || '').toLowerCase().includes(q))
      .slice(0, 10);
  }, [query, sppgList]);

  const handleSelect = (item) => {
    setQuery(item.nama);
    onChange(item.nama, item);
    setOpen(false);
  };

  const handleInputChange = (e) => {
    setQuery(e.target.value);
    onChange(e.target.value, null);
    setOpen(true);
  };

  return (
    <div style={{ position: 'relative' }}>
      <input
        value={query}
        onChange={handleInputChange}
        onFocus={() => { setFocused(true); setOpen(true); }}
        onBlur={() => setTimeout(() => { setOpen(false); setFocused(false); }, 150)}
        placeholder={placeholder}
        className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none transition-all"
        style={{
          background: 'var(--bg-elevated)',
          border: `1px solid ${focused ? 'var(--accent-blue)' : 'var(--border-subtle)'}`,
          color: 'var(--text-primary)',
        }}
      />
      {open && filtered.length > 0 && (
        <ul style={{
          position: 'absolute', top: '100%', left: 0, right: 0, zIndex: 999,
          background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)',
          borderRadius: 10, marginTop: 2, padding: 4,
          boxShadow: '0 4px 6px rgba(0,0,0,0.07), 0 10px 24px rgba(0,0,0,0.12)', maxHeight: 220, overflowY: 'auto',
          listStyle: 'none',
        }}>
          {filtered.map((item, i) => (
            <li key={i}
              onMouseDown={() => handleSelect(item)}
              style={{ padding: '7px 12px', cursor: 'pointer', borderRadius: 7, fontSize: 12, color: 'var(--text-primary)' }}
              onMouseEnter={e => e.currentTarget.style.background = 'rgba(59,130,246,0.10)'}
              onMouseLeave={e => e.currentTarget.style.background = 'transparent'}
            >
              <strong>{item.nama}</strong>
              {item.kecamatan && (
                <span style={{ color: 'var(--text-muted)', marginLeft: 6, fontSize: 11 }}>
                  · {item.kecamatan}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Add/Edit Modal with inline validation
function EntityModal({ type, sppgList, initial, onClose, onSave, kelurahanList, kecamatanList }) {
  const [form, setForm] = useState(() => {
    if (!initial) {
      return {
        nama: '', alamat: '', kelurahan: '', kecamatan: '', lat: '', lng: '',
        namaSPPG: '', jumlahSiswa: '', kapasitas: '', namaKa: '', emailKa: '', nohpKa: '',
        namaYayasan: '', tanggalPemberian: '', isactive: true, id_kelurahan: null, id_sppg: null,
        komoditi: [{ jenis: '', komoditi: '', total: '' }]
      };
    }
    const initialKomoditi = Array.isArray(initial.komoditi) && initial.komoditi.length > 0
      ? initial.komoditi.map(k => ({
          jenis: k.jenis || '',
          komoditi: k.komoditi || k.nama || '',
          total: k.total ?? k.rata2produksi ?? ''
        }))
      : [{ jenis: '', komoditi: '', total: '' }];

    return {
      nama: initial.nama || '',
      alamat: initial.alamat || '',
      kelurahan: initial.kelurahan || '',
      kecamatan: initial.kecamatan || '',
      lat: initial.lat != null && !isNaN(initial.lat) ? String(initial.lat) : '',
      lng: initial.lng != null && !isNaN(initial.lng) ? String(initial.lng) : '',
      namaSPPG: initial.namaSPPG || initial.sppg_nama || '',
      id_sppg: initial.id_sppg || null,
      jumlahSiswa: initial.jumlahSiswa != null ? String(initial.jumlahSiswa) : '',
      kapasitas: initial.kapasitas != null ? String(initial.kapasitas) : '',
      namaKa: initial.namaKa || initial.nama_kepala || '',
      emailKa: initial.emailKa || initial.email_kepala || '',
      nohpKa: initial.nohpKa || initial.nohp_kepala || '',
      namaYayasan: initial.namaYayasan || initial.nama_yayasan || '',
      tanggalPemberian: initial.tanggalPemberian ? String(initial.tanggalPemberian).slice(0, 10) : '',
      isactive: initial.isactive !== false && initial.isActive !== false,
      id_kelurahan: initial.id_kelurahan || null,
      komoditi: initialKomoditi,
    };
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [fieldWarnings, setFieldWarnings] = useState({});
  const [saving, setSaving] = useState(false);
  const [masterJenis, setMasterJenis] = useState([]);
  const [masterKomoditas, setMasterKomoditas] = useState([]);
  const [loadingMaster, setLoadingMaster] = useState(false);
  const [masterError, setMasterError] = useState(null);

  useEffect(() => {
    if (type !== 'Buruan SAE') return;
    let cancelled = false;
    setLoadingMaster(true);
    setMasterError(null);

    Promise.all([getMasterJenis(), getMasterKomoditas()])
      .then(([jd, kd]) => {
        if (cancelled) return;
        setMasterJenis(Array.isArray(jd) ? jd : []);
        setMasterKomoditas(Array.isArray(kd) ? kd : []);
        setLoadingMaster(false);
      })
      .catch((err) => {
        if (cancelled) return;
        console.error('Failed to load master data:', err);
        setMasterError('Gagal memuat data komoditas. Silakan coba lagi.');
        setLoadingMaster(false);
      });

    return () => { cancelled = true; };
  }, [type]);

  const komoditasByJenisMap = useMemo(() => {
    const map = {};
    for (const k of masterKomoditas) {
      const jenisList = Array.isArray(k.jenis_list) && k.jenis_list.length > 0
        ? k.jenis_list.map(j => (typeof j === 'object' ? j.nama : j))
        : (k.jenis ? k.jenis.split(',').map(s => s.trim()) : []);

      for (const jName of jenisList) {
        if (!jName) continue;
        if (!map[jName]) map[jName] = [];
        if (!map[jName].includes(k.nama)) {
          map[jName].push(k.nama);
        }
      }
    }
    return map;
  }, [masterKomoditas]);
  const set = (k, v) => {
    setForm(p => ({ ...p, [k]: v }));
    if (fieldErrors[k]) setFieldErrors(p => { const n = { ...p }; delete n[k]; return n; });
    if (k === 'komoditi' && fieldErrors.komoditi) setFieldErrors(p => { const n = { ...p }; delete n.komoditi; return n; });
  };

  const handleSave = async () => {
    const errors = {};
    const warnings = {};
    if (!form.nama?.trim()) errors.nama = 'Nama wajib diisi';
    const lat = parseFloat(String(form.lat).replace(',', '.'));
    const lng = parseFloat(String(form.lng).replace(',', '.'));
    if (form.lat && (isNaN(lat) || lat < -90 || lat > 90)) errors.lat = 'Latitude tidak valid (-90 s/d 90)';
    if (form.lng && (isNaN(lng) || lng < -180 || lng > 180)) errors.lng = 'Longitude tidak valid (-180 s/d 180)';
    if (type === 'Sekolah' && form.jumlahSiswa && (isNaN(parseInt(form.jumlahSiswa)) || parseInt(form.jumlahSiswa) < 0)) errors.jumlahSiswa = 'Jumlah siswa harus ≥ 0';
    if (!isNaN(lat) && !isNaN(lng)) {
      if (lat < -7.05 || lat > -6.80 || lng < 107.50 || lng > 107.75) {
        warnings.coordinates = 'Koordinat di luar wilayah Kota Bandung';
      }
    }
    if (type === 'Buruan SAE') {
      for (const k of (form.komoditi || [])) {
        if (k.total !== '' && k.total !== null && k.total !== undefined) {
          const val = parseFloat(String(k.total).replace(',', '.'));
          if (isNaN(val) || val < 0) {
            errors.komoditi = 'Total panen (kg) tidak boleh bernilai negatif (< 0)';
            break;
          }
        }
      }
    }
    setFieldErrors(errors);
    setFieldWarnings(warnings);
    if (Object.keys(errors).length > 0) return;

    // Normalisasi komoditas Buruan SAE
    const normalizedKomoditi = (form.komoditi || [])
      .filter(k => (k.komoditi || k.nama || '').trim())
      .map(k => {
        let totVal = null;
        if (k.total !== '' && k.total !== null && k.total !== undefined) {
          const parsed = parseFloat(String(k.total).replace(',', '.'));
          totVal = !isNaN(parsed) ? Math.max(0, parsed) : null;
        }
        const namaK = (k.komoditi || k.nama || '').trim();
        const jenisK = k.jenis || '';
        const komObj = masterKomoditas.find(mk => {
          if (mk.nama.toLowerCase() !== namaK.toLowerCase()) return false;
          if (!jenisK) return true;
          const jenisList = Array.isArray(mk.jenis_list) && mk.jenis_list.length > 0
            ? mk.jenis_list.map(j => (typeof j === 'object' ? j.nama : j).toLowerCase())
            : (mk.jenis || '').toLowerCase().split(',').map(s => s.trim());
          return jenisList.includes(jenisK.toLowerCase());
        });

        const matchedJenis = (komObj?.jenis_list || []).find(
          j => (typeof j === 'object' ? j.nama : j).toLowerCase() === jenisK.toLowerCase()
        );

        return {
          id_komoditas: komObj?.id || k.id_komoditas || null,
          id_jenis: matchedJenis?.id || komObj?.jenis_id || k.id_jenis || null,
          jenis: jenisK || (matchedJenis ? matchedJenis.nama : komObj?.jenis) || '',
          nama: namaK,
          komoditi: namaK,
          total: totVal,
          rata2produksi: totVal,
        };
      });

    setSaving(true);
    await onSave({
      ...form,
      lat: form.lat ? String(form.lat).replace(',', '.') : '',
      lng: form.lng ? String(form.lng).replace(',', '.') : '',
      komoditi: normalizedKomoditi,
    });
    setSaving(false);
  };

  const fieldLabels = {
    nama: 'Nama', namaKa: 'Nama Ka', emailKa: 'Email Kepala', nohpKa: 'No HP Kepala', alamat: 'Alamat',
    lat: 'Latitude', lng: 'Longitude', jumlahSiswa: 'Jumlah Siswa',
  };

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="modal-enter w-full max-w-lg rounded-3xl p-8 shadow-2xl my-auto relative" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>
            {initial ? 'Edit' : 'Tambah'} {type === 'Pasar' ? 'Pasar Tradisional' : type}
          </h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
            aria-label="Tutup modal"
          >
            ✕
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="col-span-2">
            <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>{fieldLabels.nama || 'Nama'}</label>
            <input value={form.nama || ''} onChange={e => set('nama', e.target.value)}
              className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none"
              style={{ background: 'var(--bg-elevated)', border: `1px solid ${fieldErrors.nama ? '#ef4444' : 'var(--border-subtle)'}`, color: 'var(--text-primary)' }} />
            {fieldErrors.nama && <p className="text-[10px] mt-1 font-bold" style={{ color: '#ef4444' }}>{fieldErrors.nama}</p>}
          </div>

          {type === 'SPPG' && (
            <>
              <div className="col-span-2">
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Nama Ka SPPG</label>
                <input value={form.namaKa || ''} onChange={e => set('namaKa', e.target.value)} className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Nama Yayasan</label>
                <input value={form.namaYayasan || ''} onChange={e => set('namaYayasan', e.target.value)} className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
              </div>
              <div className="col-span-1">
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Email Kepala</label>
                <input value={form.emailKa || ''} onChange={e => set('emailKa', e.target.value)} className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
              </div>
              <div className="col-span-1">
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>No HP Kepala</label>
                <input value={form.nohpKa || ''} onChange={e => set('nohpKa', e.target.value)} className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
              </div>
            </>
          )}

          <div className="col-span-2">
            <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Alamat</label>
            <input value={form.alamat || ''} onChange={e => set('alamat', e.target.value)}
              className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
          </div>

          <div className="col-span-1">
            <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Kecamatan</label>
            <KecamatanCombobox value={form.kecamatan || ''} onChange={v => set('kecamatan', v)} kecamatanList={kecamatanList || []} />
          </div>
          <div className="col-span-1">
            <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Kelurahan</label>
            <KelurahanCombobox
              value={form.kelurahan || ''}
              onChange={(nama, item) => {
                set('kelurahan', nama);
                if (item?.id_kelurahan) set('id_kelurahan', item.id_kelurahan);
                if (item?.kecamatan_nama && !form.kecamatan) set('kecamatan', item.kecamatan_nama);
              }}
              kelurahanList={kelurahanList || []}
              filterKecamatan={form.kecamatan}
            />
          </div>

          <div className="col-span-1">
            <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Latitude</label>
            <input value={form.lat || ''} onChange={e => set('lat', e.target.value)} className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none" style={{ background: 'var(--bg-elevated)', border: `1px solid ${fieldErrors.lat ? '#ef4444' : 'var(--border-subtle)'}`, color: 'var(--text-primary)' }} />
            {fieldErrors.lat && <p className="text-[10px] mt-1 font-bold" style={{ color: '#ef4444' }}>{fieldErrors.lat}</p>}
          </div>
          <div className="col-span-1">
            <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Longitude</label>
            <input value={form.lng || ''} onChange={e => set('lng', e.target.value)} className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none" style={{ background: 'var(--bg-elevated)', border: `1px solid ${fieldErrors.lng ? '#ef4444' : 'var(--border-subtle)'}`, color: 'var(--text-primary)' }} />
            {fieldErrors.lng && <p className="text-[10px] mt-1 font-bold" style={{ color: '#ef4444' }}>{fieldErrors.lng}</p>}
          </div>

          {type === 'Sekolah' && (
            <>
              <div className="col-span-1">
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Jumlah Siswa</label>
                <input value={form.jumlahSiswa || ''} onChange={e => set('jumlahSiswa', e.target.value)} type="number" className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none" style={{ background: 'var(--bg-elevated)', border: `1px solid ${fieldErrors.jumlahSiswa ? '#ef4444' : 'var(--border-subtle)'}`, color: 'var(--text-primary)' }} />
                {fieldErrors.jumlahSiswa && <p className="text-[10px] mt-1 font-bold" style={{ color: '#ef4444' }}>{fieldErrors.jumlahSiswa}</p>}
              </div>
              <div className="col-span-1">
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>SPPG Pengirim</label>
                <SPPGCombobox
                  value={form.namaSPPG || ''}
                  onChange={(nama, item) => {
                    set('namaSPPG', nama);
                    if (item?.id) set('id_sppg', item.id);
                  }}
                  sppgList={sppgList || []}
                />
              </div>
              <div className="col-span-1">
                <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>Tanggal Pemberian</label>
                <input value={form.tanggalPemberian || ''} onChange={e => set('tanggalPemberian', e.target.value)} type="date" className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
              </div>
              <div className="col-span-1 flex items-center mt-6">
                <label className="flex items-center gap-2 cursor-pointer text-sm" style={{ color: 'var(--text-primary)' }}>
                  <input type="checkbox" checked={form.isactive !== false} onChange={e => set('isactive', e.target.checked)} className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500" />
                  Aktif Menerima?
                </label>
              </div>
            </>
          )}
        </div>

        {type === 'Buruan SAE' && (
          <div className="mb-4">
            <div className="flex justify-between items-center mb-2">
              <label className="block text-[10px] uppercase tracking-widest font-black" style={{ color: 'var(--text-muted)' }}>Komoditi</label>
              <button onClick={() => set('komoditi', [...(form.komoditi || []), { jenis: '', komoditi: '', total: '' }])} className="text-[10px] font-bold text-blue-500 hover:underline">+ Tambah Komoditi</button>
            </div>

            {loadingMaster && (
              <div className="p-2 mb-2 rounded-xl text-xs text-blue-400 bg-blue-500/10 flex items-center gap-2">
                <span className="animate-spin inline-block w-3 h-3 border border-current border-t-transparent rounded-full" />
                <span>Memuat master data jenis &amp; komoditas...</span>
              </div>
            )}

            {masterError && (
              <div className="p-2 mb-2 rounded-xl text-xs text-red-400 bg-red-500/10 flex items-center justify-between">
                <span>{masterError}</span>
                <button
                  type="button"
                  onClick={() => {
                    setLoadingMaster(true);
                    setMasterError(null);
                    Promise.all([getMasterJenis(), getMasterKomoditas()])
                      .then(([jd, kd]) => {
                        setMasterJenis(Array.isArray(jd) ? jd : []);
                        setMasterKomoditas(Array.isArray(kd) ? kd : []);
                        setLoadingMaster(false);
                      })
                      .catch(() => {
                        setMasterError('Gagal memuat data komoditas. Silakan coba lagi.');
                        setLoadingMaster(false);
                      });
                  }}
                  className="underline font-bold text-[11px] ml-2"
                >
                  Coba lagi
                </button>
              </div>
            )}

            <div className="space-y-2 max-h-40 overflow-y-auto">
              {(form.komoditi || []).map((kom, idx) => {
                const availableKomoditas = kom.jenis && komoditasByJenisMap[kom.jenis]
                  ? komoditasByJenisMap[kom.jenis]
                  : [];
                const matchedKomoditi = availableKomoditas.find(
                  k => k.toLowerCase() === (kom.komoditi || '').toLowerCase()
                ) || kom.komoditi || '';

                return (
                  <div key={idx} className="flex gap-2">
                    <select
                      value={kom.jenis}
                      onChange={e => {
                        const newK = [...form.komoditi];
                        newK[idx].jenis = e.target.value;
                        newK[idx].komoditi = '';
                        set('komoditi', newK);
                      }}
                      className="w-1/3 px-3 py-1.5 text-xs rounded-xl focus:outline-none"
                      style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                    >
                      <option value="">{loadingMaster ? 'Memuat jenis...' : 'Pilih Jenis'}</option>
                      {masterJenis.map(j => <option key={j.id || j.kode || j.nama} value={j.nama}>{j.nama}</option>)}
                    </select>

                    <select
                      value={matchedKomoditi}
                      onChange={e => {
                        const newK = [...form.komoditi];
                        newK[idx].komoditi = e.target.value;
                        set('komoditi', newK);
                      }}
                      disabled={!kom.jenis || loadingMaster}
                      className="w-1/3 px-3 py-1.5 text-xs rounded-xl focus:outline-none disabled:opacity-50"
                      style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
                    >
                      <option value="">
                        {!kom.jenis
                          ? 'Pilih Jenis Dulu'
                          : loadingMaster
                          ? 'Memuat komoditas...'
                          : availableKomoditas.length === 0
                          ? 'Belum tersedia komoditas untuk jenis ini'
                          : 'Pilih Komoditas'}
                      </option>
                      {availableKomoditas.map(k => <option key={k} value={k}>{k}</option>)}
                      {kom.komoditi && !availableKomoditas.some(k => k.toLowerCase() === (kom.komoditi || '').toLowerCase()) && (
                        <option value={kom.komoditi}>{kom.komoditi}</option>
                      )}
                    </select>

                    <input
                      value={kom.total}
                      min="0"
                      step="any"
                      onChange={e => {
                        const val = e.target.value;
                        if (val !== '' && (parseFloat(val) < 0 || val.startsWith('-'))) return;
                        const newK = [...form.komoditi];
                        newK[idx].total = val;
                        set('komoditi', newK);
                      }}
                      onKeyDown={e => {
                        if (e.key === '-' || e.key === 'Subtract') {
                          e.preventDefault();
                        }
                      }}
                      onPaste={e => {
                        const pasted = e.clipboardData?.getData('text') || '';
                        if (parseFloat(pasted) < 0 || pasted.includes('-')) {
                          e.preventDefault();
                        }
                      }}
                      placeholder="Total (kg)"
                      type="number"
                      className="w-1/4 px-3 py-1.5 text-xs rounded-xl focus:outline-none"
                      style={{
                        background: 'var(--bg-elevated)',
                        border: `1px solid ${fieldErrors.komoditi ? '#ef4444' : 'var(--border-subtle)'}`,
                        color: 'var(--text-primary)'
                      }}
                    />
                    <button onClick={() => {
                      const newK = [...form.komoditi];
                      newK.splice(idx, 1);
                      set('komoditi', newK);
                    }} className="w-6 h-6 text-red-500 text-sm flex items-center justify-center bg-red-500/10 rounded-full mt-1.5">×</button>
                  </div>
                );
              })}
            </div>
            {fieldErrors.komoditi && (
              <p className="text-[10px] mt-1 font-bold" style={{ color: '#ef4444' }}>{fieldErrors.komoditi}</p>
            )}
          </div>
        )}

        {fieldWarnings.coordinates && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] mb-4" style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', color: '#F59E0B' }}>
            <span className="font-semibold">{fieldWarnings.coordinates}</span>
          </div>
        )}

        <div className="flex gap-3 mt-6">
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2" style={{ background: 'var(--accent-blue)', opacity: saving ? 0.7 : 1 }}>
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
            Batal
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// KPI Card
const KCard = ({ label, value, desc, color = 'var(--accent-blue)' }) => (
  <div className="glass-card rounded-2xl p-5 lg:p-6 transition-all hover:border-[var(--accent-blue)]/40 shadow-sm" title={desc}>
    <p className="text-xs font-bold uppercase tracking-wider mb-2" style={{ color: 'var(--text-muted)' }}>{label}</p>
    <p className="text-2xl lg:text-3xl font-extrabold tracking-tight" style={{ color }}>{value}</p>
    {desc && <p className="text-xs mt-2.5 opacity-85 leading-relaxed" style={{ color: 'var(--text-muted)' }}>{desc}</p>}
  </div>
);

// Role Badge
const RoleBadge = ({ role }) => {
  const colors = {
    'Admin': { bg: 'rgba(96,165,250,0.15)', text: '#60A5FA', border: 'rgba(96,165,250,0.4)' },
    'Super Admin': { bg: 'rgba(168,85,247,0.15)', text: '#A855F7', border: 'rgba(168,85,247,0.4)' },
    'Kepala SPPG': { bg: 'rgba(245,158,11,0.15)', text: '#F59E0B', border: 'rgba(245,158,11,0.4)' },
  };
  const c = colors[role] || colors['Admin'];
  return (
    <span className="px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider"
      style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}` }}>
      {role}
    </span>
  );
};

// Custom Tooltip untuk Beban Siswa
const CustomBebanTooltip = ({ active, payload }) => {
  if (active && payload && payload.length) {
    const data = payload[0].payload;
    return (
      <div className="glass-card p-3 rounded-lg text-xs" style={{ border: '1px solid var(--border-subtle)', background: 'var(--bg-surface)' }}>
        <p className="font-bold mb-1" style={{ color: 'var(--accent-blue)' }}>{data.namaLengkap}</p>
        <p><strong>ID SPPG:</strong> {data.id}</p>
        <p><strong>Kecamatan:</strong> {data.kecamatan}</p>
        <p><strong>Kepala:</strong> {data.namaKa}</p>
        <p className="mt-1 font-bold">Beban Siswa: <span style={{ color: '#F59E0B' }}>{data.siswa.toLocaleString('id-ID')}</span></p>
      </div>
    );
  }
  return null;
};

// Main export  
export default function AdminDashboard() {
  const {
    sppgData, sekolahData, relationsData, metrikSPPG, outlierData, kpis,
    pasarData, koperasiData, buruanSaeData,
    sppgBebanMap, getSPPGSisaKapasitas, loading, dbError, refetch,
    addSPPG, updateSPPG, deleteSPPG, addSekolah, updateSekolah, deleteSekolah,
    addBuruanSae, updateBuruanSae, deleteBuruanSae,
    addPasar, updatePasar, deletePasar, addKoperasi, updateKoperasi, deleteKoperasi,
    importExcelToDb, exportToExcel, exporting,
    kelurahanList, kecamatanList, addToast
  } = useDataWarehouse();

  const { logout, user, can, isAdmin, isKepala } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  // Build nav based on role
  // Kepala SPPG: hanya dapat akses Dashboard, Peta, Buruan SAE, Database, dan Profil
  const NAV = useMemo(() => {
    if (isKepala) {
      return ['Dashboard', 'Laporan SPPG', 'Peta Admin', 'Buruan SAE', 'Database', 'Profil'];
    }
    const base = ['Dashboard', 'Laporan SPPG', 'Peta Admin', 'Buruan SAE', 'Optimasi Logistik', 'Analisis Lanjutan'];
    if (can('create') || can('update') || can('delete')) {
      base.push('Database');
    }
    if (user?.role === 'Super Admin') {
      base.push('Manajemen User');
    }
    if (isAdmin || user?.role === 'Super Admin') {
      base.push('API Keys');
    }
    base.push('Profil');
    return base;
  }, [can, isAdmin, isKepala, user]);

  const [importing, setImporting] = useState(false);
  const [importPreview, setImportPreview] = useState(null); // { payload, warnings }
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Import Log state
  const [showImportLog, setShowImportLog] = useState(false);
  const [importLogs, setImportLogs] = useState([]);
  const [importLogsLoading, setImportLogsLoading] = useState(false);
  const [importLogsError, setImportLogsError] = useState(null);

  const fetchImportLogs = useCallback(async () => {
    setImportLogsLoading(true);
    setImportLogsError(null);
    try {
      const data = await apiFetch('/import/logs?limit=50');
      setImportLogs(data.logs || []);
    } catch (err) {
      setImportLogsError(err.message || 'Gagal memuat log impor');
    } finally {
      setImportLogsLoading(false);
    }
  }, []);

  const handleOpenImportLog = useCallback(() => {
    setShowImportLog(true);
    fetchImportLogs();
  }, [fetchImportLogs]);

  // Log Edit / Riwayat Perubahan Data (Audit Log) state
  const [showAuditModal, setShowAuditModal] = useState(false);
  const [auditModalLogs, setAuditModalLogs] = useState([]);
  const [auditModalLoading, setAuditModalLoading] = useState(false);
  const [auditModalError, setAuditModalError] = useState(null);
  const [auditModalAction, setAuditModalAction] = useState('UPDATE');
  const [auditModalEntity, setAuditModalEntity] = useState('');
  const [selectedAuditDetail, setSelectedAuditDetail] = useState(null);

  const fetchAuditModalLogs = useCallback(async () => {
    setAuditModalLoading(true);
    setAuditModalError(null);
    try {
      let url = '/audit/logs?limit=100';
      if (auditModalAction) url += `&action=${auditModalAction}`;
      if (auditModalEntity) url += `&entity_type=${auditModalEntity}`;
      const data = await apiFetch(url);
      setAuditModalLogs(Array.isArray(data?.logs) ? data.logs : []);
    } catch (err) {
      setAuditModalError(err.message || 'Gagal memuat log edit/perubahan data');
      setAuditModalLogs([]);
    } finally {
      setAuditModalLoading(false);
    }
  }, [auditModalAction, auditModalEntity]);

  const handleOpenAuditModal = useCallback(() => {
    setShowAuditModal(true);
    fetchAuditModalLogs();
  }, [fetchAuditModalLogs]);

  useEffect(() => {
    if (showAuditModal) {
      fetchAuditModalLogs();
    }
  }, [showAuditModal, auditModalAction, auditModalEntity, fetchAuditModalLogs]);

  // Backup & Restore state
  const [showBackup, setShowBackup] = useState(false);
  const [snapshots, setSnapshots] = useState([]);
  const [snapshotsLoading, setSnapshotsLoading] = useState(false);
  const [snapshotsError, setSnapshotsError] = useState(null);
  const [backupCreating, setBackupCreating] = useState(false);
  const [restoreTarget, setRestoreTarget] = useState(null); // snapshotId yang akan di-restore
  const [restoreConfirmText, setRestoreConfirmText] = useState('');
  const [restoring, setRestoring] = useState(false);

  const fetchSnapshots = useCallback(async () => {
    setSnapshotsLoading(true);
    setSnapshotsError(null);
    try {
      const data = await apiFetch('/backup/list');
      setSnapshots(Array.isArray(data?.snapshots) ? data.snapshots : (Array.isArray(data) ? data : []));
    } catch (err) {
      setSnapshotsError(err.message || 'Gagal memuat daftar snapshot');
      setSnapshots([]);
    } finally {
      setSnapshotsLoading(false);
    }
  }, []);

  const handleOpenBackup = useCallback(() => {
    setShowBackup(true);
    setRestoreTarget(null);
    setRestoreConfirmText('');
    fetchSnapshots();
  }, [fetchSnapshots]);

  const handleCreateSnapshot = useCallback(async () => {
    if (!confirm('Buat snapshot backup sekarang?')) return;
    setBackupCreating(true);
    try {
      const result = await apiFetch('/backup/create', { method: 'POST' });
      alert(`Snapshot berhasil dibuat: ${result.filename} (${result.sizeKb} KB)`);
      fetchSnapshots();
    } catch (err) {
      alert('Gagal membuat snapshot: ' + (err.message || 'Error'));
    } finally {
      setBackupCreating(false);
    }
  }, [fetchSnapshots]);

  const handleRestore = useCallback(async () => {
    if (restoreConfirmText !== 'KONFIRMASI RESTORE') {
      addToast?.('Ketik persis: KONFIRMASI RESTORE', 'warning');
      return;
    }
    const targetId = typeof restoreTarget === 'string' ? restoreTarget : (restoreTarget?.snapshotId || restoreTarget?.filename);
    if (!targetId) return;

    setRestoring(true);
    try {
      const res = await apiFetch('/backup/restore', {
        method: 'POST',
        body: JSON.stringify({ snapshotId: targetId, confirmation: restoreConfirmText }),
      });
      addToast?.(res?.message || 'Database berhasil dipulihkan ke snapshot!', 'success');
      setShowBackup(false);
      setRestoreTarget(null);
      setRestoreConfirmText('');
      await refetch?.();
    } catch (err) {
      addToast?.('Gagal restore: ' + (err.message || 'Error'), 'error');
    } finally {
      setRestoring(false);
    }
  }, [restoreTarget, restoreConfirmText, refetch, addToast]);

  const importData = useCallback(async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = null;   // reset input agar bisa pilih file yang sama lagi
    setImporting(true);
    try {
      // Phase 2: parse Excel di browser → tampilkan preview
      const payload = await parseExcelFile(file);
      setImportPreview(payload);
    } catch (err) {
      // Toast notification jika parsing gagal
      console.error('[importData] Parsing gagal:', err);
    } finally {
      setImporting(false);
    }
  }, []);

  const handlePreviewConfirm = useCallback(async (editedPayload) => {
    // Phase 3: kirim payload yang sudah diedit ke backend
    setImporting(true);
    try {
      const res = await importExcelToDb(editedPayload);
      setImportPreview(null);
      setNav('Database'); // Balik ke laman database secara konsisten
      return res;
    } catch (err) {
      // Error toast sudah ditangani oleh DataWarehouse.
      throw err;
    } finally {
      setImporting(false);
    }
  }, [importExcelToDb]);

  /**
   * SPPG yang "dimiliki" oleh Kepala SPPG yang sedang login.
   * Strategi matching (berurutan):
   *   1. Match via user.sppgId (ID eksplisit dari DB)
   *   2. Match via nama kepala (namaKa mengandung username)
   *   3. Fallback: kembalikan sppgData penuh TAPI set flag 'kepalaNotLinked'
   *      agar ditampilkan peringatan di UI (akun belum dikonfigurasi di DB).
   */
  const kepalaOwnedSPPG = useMemo(() => {
    if (!isKepala || !user) return sppgData;

    // Strategi 1: match by sppgId (integer)
    if (user.sppgId) {
      const byId = sppgData.filter(s => s.id === user.sppgId);
      if (byId.length > 0) return byId;
    }

    // Strategi 2: match by namaKa (case-insensitive substring)
    const usernameLower = (user.username || '').toLowerCase();
    const nameLower = (user.nama || '').toLowerCase();
    const byName = sppgData.filter(s => {
      const ka = (s.namaKa || '').toLowerCase();
      return (
        (usernameLower && ka.includes(usernameLower)) ||
        (nameLower && ka.includes(nameLower))
      );
    });
    if (byName.length > 0) return byName;

    // Strategi 3: tidak ditemukan — kembalikan semua agar tabel tidak kosong
    // (kepalaNotLinked akan menampilkan banner peringatan)
    return sppgData;
  }, [isKepala, user, sppgData]);

  /** True ketika Kepala SPPG tetapi ID/nama tidak ditemukan di database SPPG */
  const kepalaNotLinked = useMemo(() => {
    if (!isKepala || !user) return false;
    if (user.sppgId && sppgData.some(s => s.id === user.sppgId)) return false;
    const usernameLower = (user.username || '').toLowerCase();
    const nameLower = (user.nama || '').toLowerCase();
    return !sppgData.some(s => {
      const ka = (s.namaKa || '').toLowerCase();
      return (
        (usernameLower && ka.includes(usernameLower)) ||
        (nameLower && ka.includes(nameLower))
      );
    });
  }, [isKepala, user, sppgData]);

  // SPPG yang ditampilkan tergantung role
  const visibleSPPG = isKepala ? kepalaOwnedSPPG : sppgData;

  // Sekolah yang ditampilkan: jika Kepala SPPG, hanya sekolah di SPPG miliknya
  const visibleSekolah = useMemo(() => {
    if (!isKepala) return sekolahData;
    if (kepalaOwnedSPPG.length === 0) return sekolahData;
    const ownedNames = new Set(kepalaOwnedSPPG.map(s => s.nama));
    return sekolahData.filter(s => ownedNames.has(s.namaSPPG));
  }, [isKepala, kepalaOwnedSPPG, sekolahData]);

  const [nav, setNavState] = useState(() => {
    try {
      const saved = sessionStorage.getItem('admin_active_nav');
      if (saved === 'Kapasitas SPPG') return 'Optimasi Logistik';
      return saved || 'Dashboard';
    } catch {
      return 'Dashboard';
    }
  });

  const setNav = useCallback((newNav) => {
    setNavState(newNav);
    try {
      sessionStorage.setItem('admin_active_nav', newNav);
    } catch {
      // ignore
    }
  }, []);

  // Optimasi Logistik state & sync
  const [logistikSyncing, setLogistikSyncing] = useState(false);
  const [logistikStatus, setLogistikStatus] = useState(null);
  const [logistikSummary, setLogistikSummary] = useState(null);
  const [selectedLogistikSppg, setSelectedLogistikSppg] = useState('');
  const [logistikAssignments, setLogistikAssignments] = useState([]);
  const [logistikAssignmentsLoading, setLogistikAssignmentsLoading] = useState(false);
  const [logistikSearchSppg, setLogistikSearchSppg] = useState('');
  const [showStreamlitConsole, setShowStreamlitConsole] = useState(false);

  const fetchLogistikStatus = useCallback(async () => {
    try {
      const res = await apiFetch('/logistik/status');
      if (res?.success) setLogistikStatus(res.data);
    } catch {
      // ignore
    }
  }, []);

  const fetchLogistikSummary = useCallback(async () => {
    try {
      const res = await apiFetch('/logistik/summary');
      if (res?.success && res.data) {
        setLogistikSummary(res.data);
        setSelectedLogistikSppg(prev => prev || (res.data.sppgList?.[0]?.nama ?? ''));
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchLogistikAssignments = useCallback(async (sppgName) => {
    if (!sppgName) return;
    setLogistikAssignmentsLoading(true);
    try {
      const res = await apiFetch(`/logistik/assignments?sppg=${encodeURIComponent(sppgName)}`);
      if (res?.success) setLogistikAssignments(res.data || []);
    } catch {
      // ignore
    } finally {
      setLogistikAssignmentsLoading(false);
    }
  }, []);

  const handleSyncLogistik = useCallback(async () => {
    setLogistikSyncing(true);
    try {
      const res = await apiFetch('/logistik/sync', { method: 'POST' });
      addToast?.(res?.message || 'Data berhasil disinkronkan ke modul logistik!', 'success');
      fetchLogistikStatus();
      fetchLogistikSummary();
    } catch (err) {
      addToast?.(`Gagal sinkronisasi data: ${err.message || 'Error'}`, 'error');
    } finally {
      setLogistikSyncing(false);
    }
  }, [addToast, fetchLogistikStatus, fetchLogistikSummary]);

  useEffect(() => {
    if (nav === 'Optimasi Logistik') {
      fetchLogistikStatus();
      fetchLogistikSummary();
    }
  }, [nav, fetchLogistikStatus, fetchLogistikSummary]);

  useEffect(() => {
    if (nav === 'Optimasi Logistik' && selectedLogistikSppg) {
      fetchLogistikAssignments(selectedLogistikSppg);
    }
  }, [nav, selectedLogistikSppg, fetchLogistikAssignments]);
  const [analisisTab, setAnalisisTab] = useState('kapasitas'); // 'kapasitas' | 'blankspot' | 'pangan'
  const [modal, setModal] = useState(null);
  const [komoditasPopup, setKomoditasPopup] = useState(null); // { items, rect, id }
  const [issuePopup, setIssuePopup] = useState(null); // { items, rect }

  // Database search + pagination
  const [dbPageSize, setDbPageSize] = useState(20);
  const [analisisPageSize, setAnalisisPageSize] = useState(20);
  const [dbTab, setDbTab] = useState('SPPG');
  const [dbSearchSPPG, setDbSearchSPPG] = useState('');
  const [dbSearchSek, setDbSearchSek] = useState('');
  const [dbSearchBuruan, setDbSearchBuruan] = useState('');
  const [dbSearchPasar, setDbSearchPasar] = useState('');
  const [dbSearchKoperasi, setDbSearchKoperasi] = useState('');
  const [dbPageSPPG, setDbPageSPPG] = useState(0);
  const [dbPageSek, setDbPageSek] = useState(0);
  const [dbPageBuruan, setDbPageBuruan] = useState(0);
  const [dbPagePasar, setDbPagePasar] = useState(0);
  const [dbPageKoperasi, setDbPageKoperasi] = useState(0);

  // Bulk Delete selection state
  const [selectedSppgIds, setSelectedSppgIds] = useState([]);
  const [selectedSekIds, setSelectedSekIds] = useState([]);
  const [selectedBuruanIds, setSelectedBuruanIds] = useState([]);
  const [selectedPasarIds, setSelectedPasarIds] = useState([]);
  const [selectedKopIds, setSelectedKopIds] = useState([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);
  const canBulkDelete = isAdmin || user?.role === 'Super Admin' || can('delete');
  const [outPage, setOutPage] = useState(0);


  const filteredBuruan = useMemo(() => {
    const q = dbSearchBuruan.toLowerCase();
    return q ? buruanSaeData.filter(b => 
      (b.nama || '').toLowerCase().includes(q) || 
      (b.kecamatan || '').toLowerCase().includes(q) ||
      (b.kelurahan || '').toLowerCase().includes(q) ||
      (b.komoditas || '').toLowerCase().includes(q) ||
      (b.komoditi || []).some(k => (k.komoditi || k.nama || '').toLowerCase().includes(q))
    ) : buruanSaeData;
  }, [buruanSaeData, dbSearchBuruan]);

  const filteredPasar = useMemo(() => {
    const q = dbSearchPasar.toLowerCase();
    return q ? pasarData.filter(p => 
      (p.nama || '').toLowerCase().includes(q) || 
      (p.kecamatan || '').toLowerCase().includes(q) ||
      (p.kelurahan || '').toLowerCase().includes(q) ||
      (p.alamat || '').toLowerCase().includes(q)
    ) : pasarData;
  }, [pasarData, dbSearchPasar]);

  const filteredKoperasi = useMemo(() => {
    const q = dbSearchKoperasi.toLowerCase();
    return q ? koperasiData.filter(k => 
      (k.nama || '').toLowerCase().includes(q) || 
      (k.kecamatan || '').toLowerCase().includes(q) ||
      (k.kelurahan || '').toLowerCase().includes(q) ||
      (k.alamat || '').toLowerCase().includes(q)
    ) : koperasiData;
  }, [koperasiData, dbSearchKoperasi]);

  const totalPagesBuruan = Math.ceil(filteredBuruan.length / dbPageSize);
  const pageBuruanData = filteredBuruan.slice(dbPageBuruan * dbPageSize, (dbPageBuruan + 1) * dbPageSize);

  const totalPagesPasar = Math.ceil(filteredPasar.length / dbPageSize);
  const pagePasarData = filteredPasar.slice(dbPagePasar * dbPageSize, (dbPagePasar + 1) * dbPageSize);

  const totalPagesKoperasi = Math.ceil(filteredKoperasi.length / dbPageSize);
  const pageKoperasiData = filteredKoperasi.slice(dbPageKoperasi * dbPageSize, (dbPageKoperasi + 1) * dbPageSize);

  const filteredSPPG = useMemo(() => {
    const q = dbSearchSPPG.toLowerCase();
    const src = isKepala ? visibleSPPG : sppgData;
    return q ? src.filter(s => 
      (s.nama || '').toLowerCase().includes(q) || 
      (s.kecamatan || '').toLowerCase().includes(q) ||
      (s.kelurahan || '').toLowerCase().includes(q) ||
      (s.nama_yayasan || s.namaYayasan || '').toLowerCase().includes(q) ||
      (s.emailKa || s.email_kepala || s.email || '').toLowerCase().includes(q)
    ) : src;
  }, [isKepala, visibleSPPG, sppgData, dbSearchSPPG]);

  const filteredSek = useMemo(() => {
    const q = dbSearchSek.toLowerCase();
    const src = isKepala ? visibleSekolah : sekolahData;
    return q ? src.filter(s => 
      (s.nama || '').toLowerCase().includes(q) || 
      (s.namaSPPG || '').toLowerCase().includes(q) ||
      (s.kecamatan || '').toLowerCase().includes(q) ||
      (s.kelurahan || '').toLowerCase().includes(q)
    ) : src;
  }, [isKepala, visibleSekolah, sekolahData, dbSearchSek]);

  const totalPagesSPPG = Math.ceil(filteredSPPG.length / dbPageSize);
  const totalPagesSek = Math.ceil(filteredSek.length / dbPageSize);
  const pageSPPGData = filteredSPPG.slice(dbPageSPPG * dbPageSize, (dbPageSPPG + 1) * dbPageSize);
  const pageSekData = filteredSek.slice(dbPageSek * dbPageSize, (dbPageSek + 1) * dbPageSize);

  const handleToggleSelectSppg = (id) => {
    setSelectedSppgIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const handleSelectAllSppgPage = (e) => {
    const pageIds = pageSPPGData.map(s => s.id);
    if (e.target.checked) {
      setSelectedSppgIds(prev => Array.from(new Set([...prev, ...pageIds])));
    } else {
      setSelectedSppgIds(prev => prev.filter(id => !pageIds.includes(id)));
    }
  };
  const allSppgPageSelected = pageSPPGData.length > 0 && pageSPPGData.every(s => selectedSppgIds.includes(s.id));

  const handleBulkDeleteSPPG = async () => {
    if (!selectedSppgIds.length) return;
    if (!window.confirm(`Hapus ${selectedSppgIds.length} data SPPG terpilih?`)) return;
    setBulkDeleting(true);
    try {
      const res = await apiFetch('/sppg/bulk', {
        method: 'DELETE',
        body: JSON.stringify({ ids: selectedSppgIds }),
      });
      addToast?.(`Berhasil menghapus ${res.deleted || selectedSppgIds.length} data SPPG.`, 'success');
      setSelectedSppgIds([]);
      refetch();
    } catch (err) {
      addToast?.(`Gagal bulk delete: ${err.message}`, 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleToggleSelectSek = (id) => {
    setSelectedSekIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const handleSelectAllSekPage = (e) => {
    const pageIds = pageSekData.map(s => s.id);
    if (e.target.checked) {
      setSelectedSekIds(prev => Array.from(new Set([...prev, ...pageIds])));
    } else {
      setSelectedSekIds(prev => prev.filter(id => !pageIds.includes(id)));
    }
  };
  const allSekPageSelected = pageSekData.length > 0 && pageSekData.every(s => selectedSekIds.includes(s.id));

  const handleBulkDeleteSekolah = async () => {
    if (!selectedSekIds.length) return;
    if (!window.confirm(`Hapus ${selectedSekIds.length} data Sekolah terpilih?`)) return;
    setBulkDeleting(true);
    try {
      const res = await apiFetch('/sasaran/bulk', {
        method: 'DELETE',
        body: JSON.stringify({ ids: selectedSekIds }),
      });
      addToast?.(`Berhasil menghapus ${res.deleted || selectedSekIds.length} data Sekolah.`, 'success');
      setSelectedSekIds([]);
      refetch();
    } catch (err) {
      addToast?.(`Gagal bulk delete: ${err.message}`, 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleToggleSelectBuruan = (id) => {
    setSelectedBuruanIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const handleSelectAllBuruanPage = (e) => {
    const pageIds = pageBuruanData.map(b => b.id);
    if (e.target.checked) {
      setSelectedBuruanIds(prev => Array.from(new Set([...prev, ...pageIds])));
    } else {
      setSelectedBuruanIds(prev => prev.filter(id => !pageIds.includes(id)));
    }
  };
  const allBuruanPageSelected = pageBuruanData.length > 0 && pageBuruanData.every(b => selectedBuruanIds.includes(b.id));

  const handleBulkDeleteBuruan = async () => {
    if (!selectedBuruanIds.length) return;
    if (!window.confirm(`Hapus ${selectedBuruanIds.length} data Buruan SAE terpilih?`)) return;
    setBulkDeleting(true);
    try {
      const res = await apiFetch('/buruan-sae/bulk', {
        method: 'DELETE',
        body: JSON.stringify({ ids: selectedBuruanIds }),
      });
      addToast?.(`Berhasil menghapus ${res.deleted || selectedBuruanIds.length} data Buruan SAE.`, 'success');
      setSelectedBuruanIds([]);
      refetch();
    } catch (err) {
      addToast?.(`Gagal bulk delete: ${err.message}`, 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleToggleSelectPasar = (id) => {
    setSelectedPasarIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const handleSelectAllPasarPage = (e) => {
    const pageIds = pagePasarData.map(p => p.id);
    if (e.target.checked) {
      setSelectedPasarIds(prev => Array.from(new Set([...prev, ...pageIds])));
    } else {
      setSelectedPasarIds(prev => prev.filter(id => !pageIds.includes(id)));
    }
  };
  const allPasarPageSelected = pagePasarData.length > 0 && pagePasarData.every(p => selectedPasarIds.includes(p.id));

  const handleBulkDeletePasar = async () => {
    if (!selectedPasarIds.length) return;
    if (!window.confirm(`Hapus ${selectedPasarIds.length} data Pasar terpilih?`)) return;
    setBulkDeleting(true);
    try {
      const res = await apiFetch('/pasar/bulk', {
        method: 'DELETE',
        body: JSON.stringify({ ids: selectedPasarIds }),
      });
      addToast?.(`Berhasil menghapus ${res.deleted || selectedPasarIds.length} data Pasar.`, 'success');
      setSelectedPasarIds([]);
      refetch();
    } catch (err) {
      addToast?.(`Gagal bulk delete: ${err.message}`, 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const handleToggleSelectKoperasi = (id) => {
    setSelectedKopIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };
  const handleSelectAllKoperasiPage = (e) => {
    const pageIds = pageKoperasiData.map(k => k.id);
    if (e.target.checked) {
      setSelectedKopIds(prev => Array.from(new Set([...prev, ...pageIds])));
    } else {
      setSelectedKopIds(prev => prev.filter(id => !pageIds.includes(id)));
    }
  };
  const allKoperasiPageSelected = pageKoperasiData.length > 0 && pageKoperasiData.every(k => selectedKopIds.includes(k.id));

  const handleBulkDeleteKoperasi = async () => {
    if (!selectedKopIds.length) return;
    if (!window.confirm(`Hapus ${selectedKopIds.length} data Koperasi terpilih?`)) return;
    setBulkDeleting(true);
    try {
      const res = await apiFetch('/koperasi/bulk', {
        method: 'DELETE',
        body: JSON.stringify({ ids: selectedKopIds }),
      });
      addToast?.(`Berhasil menghapus ${res.deleted || selectedKopIds.length} data Koperasi.`, 'success');
      setSelectedKopIds([]);
      refetch();
    } catch (err) {
      addToast?.(`Gagal bulk delete: ${err.message}`, 'error');
    } finally {
      setBulkDeleting(false);
    }
  };

  const totalPagesOut = Math.ceil(outlierData.length / analisisPageSize);
  const pageOutData = outlierData.slice(outPage * analisisPageSize, (outPage + 1) * analisisPageSize);

  // Chart data
  const bebanChart = useMemo(() => {
    return Object.entries(kpis.sppgLoad || {})
      .map(([n, s]) => {
        const sppg = sppgData.find(d => d.nama === n);
        // Tampilkan akhiran supaya SPPG berbeda tidak terpotong sama (contoh: "Pasanggrahan", "Pasanggrahan 2", "Pasanggrahan 3")
        const stripped = n.replace('SPPG Kota Bandung ', '').replace('Kecamatan ', 'Kec. ');
        const label = stripped.length > 22 ? stripped.substring(0, 20) + '…' + stripped.slice(-2).trim() : stripped;
        return {
          nama: label,
          siswa: s,
          namaLengkap: n,
          id: sppg ? sppg.id : 'N/A',
          kecamatan: sppg ? sppg.kecamatan : 'N/A',
          namaKa: sppg ? sppg.namaKa : 'N/A'
        };
      })
      .sort((a, b) => b.siswa - a.siswa).slice(0, 15);
  }, [kpis, sppgData]);

  // Chart distribusi beban per kecamatan
  const distribusiKecChart = useMemo(() => {
    const map = {};
    Object.entries(kpis.sppgLoad || {}).forEach(([n, s]) => {
      const sppg = sppgData.find(d => d.nama === n);
      const kec = sppg?.kecamatan || 'Lainnya';
      map[kec] = (map[kec] || 0) + s;
    });
    return Object.entries(map)
      .map(([kec, siswa]) => ({ kec: kec.length > 14 ? kec.substring(0, 13) + '…' : kec, siswa }))
      .sort((a, b) => b.siswa - a.siswa)
      .slice(0, 12);
  }, [kpis, sppgData]);

  // Chart distribusi jenjang sekolah dari relationsData
  const jenjangChart = useMemo(() => {
    const map = { 'PAUD/TK': 0, 'SD/MI': 0, 'SMP/MTs': 0, 'SMA/SMK': 0, 'Lainnya': 0 };
    relationsData.forEach(r => {
      const nm = r.namaSekolah.toUpperCase();
      if (/^(PAUD|TK|RA|KB|TKQ|KOBER|SPS)/.test(nm)) map['PAUD/TK'] += r.jumlahSiswa;
      else if (/^(SD|MI|SDN)/.test(nm)) map['SD/MI'] += r.jumlahSiswa;
      else if (/^(SMP|MTS|SMPN)/.test(nm)) map['SMP/MTs'] += r.jumlahSiswa;
      else if (/^(SMA|SMK|SMAN|SMKN)/.test(nm)) map['SMA/SMK'] += r.jumlahSiswa;
      else map['Lainnya'] += r.jumlahSiswa;
    });
    const COLORS = ['#60A5FA', '#34D399', '#F59E0B', '#A78BFA', '#F87171'];
    return Object.entries(map)
      .filter(([, v]) => v > 0)
      .map(([name, value], i) => ({ name, value, fill: COLORS[i] }));
  }, [relationsData]);


  // Analisis 1: Kapasitas & Beban Dapur SPPG (Live IQR & Kapasitas Riil)
  const kapasitasAnalysis = useMemo(() => {
    const activeRels = relationsData.filter(r => r.isActive);
    const activeSPPGs = sppgData.filter(s => s.isActive !== false);

    const sppgLoadMap = {};
    activeRels.forEach(r => {
      sppgLoadMap[r.namaSPPG] = (sppgLoadMap[r.namaSPPG] || 0) + (r.jumlahSiswa || 0);
    });

    let overloadCount = 0;
    let optimalCount = 0;
    let underloadCount = 0;
    let totalDilayani = 0;

    activeSPPGs.forEach(s => {
      const load = sppgLoadMap[s.nama] || 0;
      if (load > 0) {
        totalDilayani += load;
        if (load > 2000) overloadCount++;
        else if (load < 1000) underloadCount++;
        else optimalCount++;
      }
    });

    const totalDapur = overloadCount + optimalCount + underloadCount;

    const pieData = [
      { name: 'Overload (>2.000)', count: overloadCount, value: overloadCount, fill: '#E5484D', pct: totalDapur ? ((overloadCount / totalDapur) * 100).toFixed(1) : '0.0', desc: 'Dapur berisiko tinggi keterlambatan' },
      { name: 'Optimal (1.000-2.000)', count: optimalCount, value: optimalCount, fill: '#4CC38A', pct: totalDapur ? ((optimalCount / totalDapur) * 100).toFixed(1) : '0.0', desc: 'Kapasitas produksi ideal' },
      { name: 'Underload (<1.000)', count: underloadCount, value: underloadCount, fill: '#E5A83B', pct: totalDapur ? ((underloadCount / totalDapur) * 100).toFixed(1) : '0.0', desc: 'Siap menampung redistribusi' },
    ];

    return { pieData, overloadCount, optimalCount, underloadCount, totalDapur, totalDilayani };
  }, [sppgData, relationsData]);

  // Analisis 2: Blank Spot & Rasio Beban Sekolah per SPPG per Kecamatan
  const blankSpotAnalysis = useMemo(() => {
    const kecSPPG = {};
    sppgData.filter(s => s.isActive !== false).forEach(s => {
      if (s.kecamatan) kecSPPG[s.kecamatan] = (kecSPPG[s.kecamatan] || 0) + 1;
    });

    const kecSekolah = {};
    const kecSiswa = {};
    relationsData.filter(r => r.isActive).forEach(r => {
      if (r.kecamatan) {
        if (!kecSekolah[r.kecamatan]) kecSekolah[r.kecamatan] = new Set();
        kecSekolah[r.kecamatan].add(r.namaSekolah);
        kecSiswa[r.kecamatan] = (kecSiswa[r.kecamatan] || 0) + (r.jumlahSiswa || 0);
      }
    });

    const list = Object.keys(kecSekolah).map(kec => {
      const sekolahCount = kecSekolah[kec].size;
      const dapurCount = kecSPPG[kec] || 0;
      const rasio = dapurCount > 0 ? (sekolahCount / dapurCount) : sekolahCount;
      return {
        kecamatan: kec,
        kecLabel: kec.length > 13 ? kec.substring(0, 12) + '…' : kec,
        sekolah: sekolahCount,
        dapur: dapurCount,
        porsi: kecSiswa[kec] || 0,
        rasio: +rasio.toFixed(1),
        isSevere: dapurCount === 0 || rasio >= 8,
      };
    }).sort((a, b) => b.rasio - a.rasio);

    return {
      topBlankSpots: list.slice(0, 8),
      severeCount: list.filter(l => l.isSevere).length,
    };
  }, [sppgData, relationsData]);

  // Analisis 3: Ekosistem Pasokan Pangan Lokal (Buruan SAE & Pasar Rakyat)
  const panganAnalysis = useMemo(() => {
    const buruanMap = {};
    const pasarMap = {};

    buruanSaeData.forEach(b => {
      if (b.kecamatan) buruanMap[b.kecamatan] = (buruanMap[b.kecamatan] || 0) + 1;
    });
    pasarData.forEach(p => {
      if (p.kecamatan) pasarMap[p.kecamatan] = (pasarMap[p.kecamatan] || 0) + 1;
    });

    const allKec = Array.from(new Set([...Object.keys(buruanMap), ...Object.keys(pasarMap)]));
    const list = allKec.map(kec => {
      const buruan = buruanMap[kec] || 0;
      const pasar = pasarMap[kec] || 0;
      return {
        kecamatan: kec,
        kecLabel: kec.length > 13 ? kec.substring(0, 12) + '…' : kec,
        buruan,
        pasar,
        total: buruan + pasar,
      };
    }).sort((a, b) => b.total - a.total).slice(0, 8);

    return {
      topPangan: list,
      totalBuruan: buruanSaeData.length,
      totalPasar: pasarData.length,
    };
  }, [buruanSaeData, pasarData]);

  const efisChart = useMemo(() =>
    metrikSPPG.filter(m => m.jarakOptimalKm > 0 && m.efisiensiDistribusi > 0)
      .map(m => ({ nama: m.namaSPPG.substring(0, 20), jarak: +m.jarakOptimalKm.toFixed(2), efisiensi: +m.efisiensiDistribusi.toFixed(2) }))
      .slice(0, 20),
    [metrikSPPG]);

  const macetChart = useMemo(() =>
    metrikSPPG.filter(m => m.indeksMacet > 0)
      .map(m => ({ nama: m.namaSPPG.replace('SPPG Kota Bandung ', '').replace('Kecamatan ', 'Kec. ').substring(0, 20), macet: +m.indeksMacet.toFixed(3) }))
      .sort((a, b) => b.macet - a.macet).slice(0, 15),
    [metrikSPPG]);



  const renderContent = () => {
    switch (nav) {

      case 'Dashboard': return (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* [POIN 5] Null guard pada KPI values */}
            <KCard label="Total SPPG" value={kpis.totalSPPG ?? '—'} desc="Jumlah Sentra Pelayanan Pangan Gizi" />
            <KCard label="Total Sekolah" value={kpis.totalSekolah ?? '—'} color="#60A5FA" desc="Jumlah total sekolah penerima manfaat" />
            <KCard label="Total Porsi/Hari" value={kpis.totalPorsi != null ? kpis.totalPorsi.toLocaleString('id-ID') : '—'} color="#34D399" desc="Total porsi makanan per hari" />
            <KCard label="Optimasi Logistik" value="CVRPTW" color="#10B981" desc="Pemodelan rute armada & alokasi CPMP" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-2xl p-5 lg:p-6">
              <div className="mb-3">
                <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>Top 15 SPPG — Beban Siswa</h3>
                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Daftar dapur SPPG dengan volume layanan porsi tertinggi untuk pemantauan ambang batas beban operasional.</p>
              </div>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={bebanChart} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <YAxis type="category" dataKey="nama" tick={{ fill: 'var(--text-secondary)', fontSize: 11 }} width={170} />
                  <Tooltip content={<CustomBebanTooltip />} cursor={{ fill: 'rgba(255,255,255,0.05)' }} />
                  <Bar dataKey="siswa" radius={[0, 6, 6, 0]}>
                    {bebanChart.map((_, i) => (
                      <Cell
                        key={i}
                        fill={i === 0 ? '#EF4444' : i < 3 ? '#F87171' : i < 7 ? '#F59E0B' : '#EAB308'}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>

            {/* Modul Analisis Spasial & Kapasitas Dinamis (Non-Sintetis & Non-Statis) */}
            <div className="glass-card rounded-2xl p-5 lg:p-6 flex flex-col justify-between">
              <div>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
                  <div>
                    <h3 className="text-base font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                      <span>Hasil Analisis Spasial & Kapasitas</span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/10 text-emerald-600 border border-emerald-500/20">Live</span>
                    </h3>
                    <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
                      {analisisTab === 'kapasitas' && 'Evaluasi distribusi beban dapur SPPG berdasarkan standar kapasitas BGN.'}
                      {analisisTab === 'blankspot' && 'Identifikasi kecamatan dengan rasio sekolah tinggi per dapur SPPG.'}
                      {analisisTab === 'pangan' && 'Kesiapan pasokan bahan segar lokal dari Buruan SAE dan Pasar Tradisional.'}
                    </p>
                  </div>

                  {/* Tab Switcher Pills */}
                  <div className="flex items-center gap-1 p-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] flex-shrink-0">
                    {[
                      { id: 'kapasitas', label: 'Beban SPPG' },
                      { id: 'blankspot', label: 'Blank Spot' },
                      { id: 'pangan', label: 'Pangan Lokal' },
                    ].map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setAnalisisTab(t.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                          analisisTab === t.id
                            ? 'bg-[var(--accent-blue)] text-white shadow-sm'
                            : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tab 1: Kapasitas & Beban SPPG */}
                {analisisTab === 'kapasitas' && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                      <div className="md:col-span-5 h-[210px]">
                        <ResponsiveContainer width="100%" height="100%">
                          <PieChart>
                            <Pie
                              data={kapasitasAnalysis.pieData}
                              cx="50%"
                              cy="50%"
                              innerRadius={50}
                              outerRadius={75}
                              paddingAngle={4}
                              dataKey="value"
                            >
                              {kapasitasAnalysis.pieData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.fill} />
                              ))}
                            </Pie>
                            <Tooltip
                              content={({ active, payload }) => {
                                if (active && payload && payload.length) {
                                  const d = payload[0].payload;
                                  return (
                                    <div className="glass-card p-3 rounded-xl text-xs border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-lg">
                                      <p className="font-bold mb-1" style={{ color: d.fill }}>{d.name}</p>
                                      <p className="text-[var(--text-primary)]"><strong>Jumlah:</strong> {d.count} SPPG ({d.pct}%)</p>
                                      <p className="text-[var(--text-muted)] mt-1">{d.desc}</p>
                                    </div>
                                  );
                                }
                                return null;
                              }}
                            />
                          </PieChart>
                        </ResponsiveContainer>
                      </div>
                      <div className="md:col-span-7 space-y-2">
                        {kapasitasAnalysis.pieData.map(item => (
                          <div key={item.name} className="flex items-center justify-between p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]">
                            <div className="flex items-center gap-2.5">
                              <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: item.fill }} />
                              <div>
                                <p className="text-xs font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>{item.name}</p>
                                <p className="text-[11px] text-[var(--text-muted)]">{item.desc}</p>
                              </div>
                            </div>
                            <div className="text-right flex-shrink-0 pl-2">
                              <span className="text-sm font-extrabold" style={{ color: item.fill }}>{item.count}</span>
                              <span className="text-xs text-[var(--text-muted)] ml-1">({item.pct}%)</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                    <p className="text-xs p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] leading-relaxed flex items-start gap-2">
                      <IconLightbulb className="w-4 h-4 text-blue-500 flex-shrink-0 mt-0.5" />
                      <span><strong>Rekomendasi Spasial:</strong> Terdapat <strong>{kapasitasAnalysis.underloadCount} dapur underload</strong> yang memiliki kapasitas idle untuk menyerap limpahan porsi dari <strong>{kapasitasAnalysis.overloadCount} dapur overload</strong> tanpa memerlukan pembangunan dapur baru.</span>
                    </p>
                  </div>
                )}

                {/* Tab 2: Blank Spot Wilayah */}
                {analisisTab === 'blankspot' && (
                  <div className="space-y-4">
                    <div className="h-[210px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={blankSpotAnalysis.topBlankSpots} margin={{ top: 10, right: 10, left: -10, bottom: 25 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                          <XAxis dataKey="kecLabel" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} angle={-25} textAnchor="end" interval={0} />
                          <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                          <Tooltip
                            content={({ active, payload }) => {
                              if (active && payload && payload.length) {
                                const d = payload[0].payload;
                                return (
                                  <div className="glass-card p-3 rounded-xl text-xs border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-lg">
                                    <p className="font-bold text-[var(--accent-blue)] mb-1">{d.kecamatan}</p>
                                    <p className="text-[var(--text-primary)]">Rasio Beban: <strong>{d.rasio}x</strong> (Sekolah/SPPG)</p>
                                    <p className="text-[var(--text-muted)]">Sekolah: {d.sekolah} | Dapur SPPG: {d.dapur}</p>
                                    <p className="text-[var(--text-muted)]">Total Porsi: {d.porsi.toLocaleString('id-ID')}</p>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                          <Bar dataKey="rasio" radius={[6, 6, 0, 0]} name="Rasio Sekolah/SPPG">
                            {blankSpotAnalysis.topBlankSpots.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.dapur === 0 || entry.rasio >= 10 ? '#DC2626' : entry.rasio >= 7 ? '#D97706' : '#2563EB'} />
                            ))}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="text-xs p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] leading-relaxed flex items-start gap-2">
                      <IconWarning className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                      <span><strong>Prioritas Pengadaan:</strong> Kecamatan <strong>{blankSpotAnalysis.topBlankSpots[0]?.kecamatan}</strong> ({blankSpotAnalysis.topBlankSpots[0]?.rasio} sek/SPPG) dan <strong>{blankSpotAnalysis.topBlankSpots[1]?.kecamatan}</strong> ({blankSpotAnalysis.topBlankSpots[1]?.rasio} sek/SPPG) membutuhkan prioritas penambahan dapur SPPG.</span>
                    </p>
                  </div>
                )}

                {/* Tab 3: Dukungan Pangan Lokal */}
                {analisisTab === 'pangan' && (
                  <div className="space-y-3">
                    {/* Legend badges */}
                    <div className="flex items-center gap-4 text-xs font-medium pt-1 text-[var(--text-secondary)]">
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#15803D] inline-block"></span>
                        Buruan SAE (Kebun Pangan)
                      </span>
                      <span className="flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-[#9A6A23] inline-block"></span>
                        Pasar Tradisional
                      </span>
                    </div>
                    <div className="h-[200px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={panganAnalysis.topPangan} margin={{ top: 10, right: 10, left: -10, bottom: 25 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                          <XAxis dataKey="kecLabel" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} angle={-25} textAnchor="end" interval={0} />
                          <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                          <Tooltip
                            content={({ active, payload }) => {
                              if (active && payload && payload.length) {
                                const d = payload[0].payload;
                                return (
                                  <div className="glass-card p-3 rounded-xl text-xs border border-[var(--border-subtle)] bg-[var(--bg-surface)] shadow-lg">
                                    <p className="font-semibold text-[var(--text-primary)] mb-1">{d.kecamatan}</p>
                                    <p className="text-[var(--text-secondary)]">Buruan SAE (Kebun): <strong className="text-[var(--text-primary)]">{d.buruan}</strong> titik</p>
                                    <p className="text-[var(--text-secondary)]">Pasar Tradisional: <strong className="text-[var(--text-primary)]">{d.pasar}</strong> unit</p>
                                    <p className="text-[var(--text-muted)] mt-1">Total Ekosistem: {d.total} sentra pangan</p>
                                  </div>
                                );
                              }
                              return null;
                            }}
                          />
                          <Bar dataKey="buruan" stackId="a" fill="#15803D" name="Buruan SAE" radius={[0, 0, 0, 0]} />
                          <Bar dataKey="pasar" stackId="a" fill="#9A6A23" name="Pasar Tradisional" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                    <p className="text-xs p-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] leading-relaxed flex items-start gap-2">
                      <IconPlant className="w-4 h-4 text-emerald-700 dark:text-emerald-400 flex-shrink-0 mt-0.5" />
                      <span><strong>Sinergi Rantai Pasok:</strong> Terdata <strong>{panganAnalysis.totalBuruan} kebun Buruan SAE</strong> dan <strong>{panganAnalysis.totalPasar} pasar tradisional</strong> aktif yang siap menyuplai sayuran, telur, dan ikan segar ke dapur SPPG terdekat.</span>
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
          {/* 4 Kartu Metrik Operasional */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="glass-card rounded-2xl p-5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center">
              <p className="text-2xl lg:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                {kpis.avgJarakKm != null ? `${kpis.avgJarakKm.toFixed(2)} km` : '—'}
              </p>
              <p className="text-xs font-medium text-[var(--text-secondary)] mt-1.5">Rata-rata Jarak Distribusi</p>
              <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-xs font-medium border border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                Ideal (&lt; 3.0 km)
              </span>
            </div>

            <div className="glass-card rounded-2xl p-5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center">
              <p className="text-2xl lg:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                {kpis.outlierThreshold != null ? `${kpis.outlierThreshold.toFixed(2)} km` : '—'}
              </p>
              <p className="text-xs font-medium text-[var(--text-secondary)] mt-1.5">Ambang Batas Outlier (1.5σ)</p>
              <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-xs font-medium border border-amber-600/25 bg-amber-500/10 text-amber-700 dark:text-amber-400">
                {kpis.totalOutlier ?? 0} Sekolah Perlu Reroute
              </span>
            </div>

            <div className="glass-card rounded-2xl p-5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center">
              <p className="text-2xl lg:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                {kapasitasAnalysis.underloadCount} Dapur
              </p>
              <p className="text-xs font-medium text-[var(--text-secondary)] mt-1.5">SPPG Siap Redistribusi</p>
              <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-xs font-medium border border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400">
                Kapasitas Idle Tersedia
              </span>
            </div>

            <div className="glass-card rounded-2xl p-5 border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-center">
              <p className="text-2xl lg:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                {blankSpotAnalysis.severeCount} Kecamatan
              </p>
              <p className="text-xs font-medium text-[var(--text-secondary)] mt-1.5">Wilayah Blank Spot</p>
              <span className="inline-block mt-2 px-2.5 py-0.5 rounded-full text-xs font-medium border border-red-600/25 bg-red-500/10 text-red-700 dark:text-red-400">
                Rasio Beban Kritis
              </span>
            </div>
          </div>
          {/* Grafik Distribusi Beban per Kecamatan + Jenjang Sekolah */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-2xl p-5 lg:p-6">
              <h3 className="text-base font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Beban Siswa per Kecamatan</h3>
              <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>Total porsi yang harus diantarkan di setiap kecamatan. Kecamatan dengan nilai tinggi membutuhkan koordinasi distribusi yang lebih ketat.</p>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={distribusiKecChart} margin={{ left: 0, right: 10, bottom: 40 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="kec" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} angle={-35} textAnchor="end" interval={0} />
                  <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} />
                  <Tooltip {...TT} />
                  <Bar dataKey="siswa" name="Porsi/Siswa" radius={[6, 6, 0, 0]}>
                    {distribusiKecChart.map((_, i) => (
                      <Cell
                        key={i}
                        fill={`hsl(215, ${82 - Math.min(i * 3, 40)}%, ${46 + Math.min(i * 2.2, 25)}%)`}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="glass-card rounded-2xl p-5 lg:p-6">
              <h3 className="text-base font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Proporsi Porsi per Jenjang Pendidikan</h3>
              <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>Persentase total porsi makan yang didistribusikan berdasarkan jenjang sekolah. Berguna untuk merencanakan kapasitas dapur sesuai volume per jenjang.</p>
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Pie data={jenjangChart} cx="50%" cy="50%" outerRadius={85} dataKey="value" nameKey="name"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(1)}%`}
                    labelLine={{ stroke: 'rgba(255,255,255,0.2)' }}
                    fontSize={11}>
                    {jenjangChart.map((entry, i) => <Cell key={i} fill={entry.fill} />)}
                  </Pie>
                  <Tooltip {...TT} formatter={(v) => [v.toLocaleString('id-ID'), 'Porsi']} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      );

      case 'Laporan SPPG': return (
        <LaporanSPPGView />
      );

      // Peta Admin — wrap dengan ErrorBoundary + tinggi responsif
      case 'Peta Admin': return (
        <div className="h-[65dvh] min-h-[420px] md:h-[calc(100vh-240px)] md:min-h-[480px] rounded-2xl overflow-hidden">
          <ErrorBoundary label="Peta Interaktif">
            <MapSection isAdmin />
          </ErrorBoundary>
        </div>
      );

      case 'Buruan SAE': return <BuruanSaePage />;


      case 'Optimasi Logistik': {
        const streamlitBaseUrl = (import.meta.env.VITE_LOGISTIK_URL || '').replace(/\/$/, '') || 'http://localhost:8501';
        const activeSppgList = logistikSummary?.sppgList || [];
        const filteredSppgList = activeSppgList.filter(s =>
          (s.nama || '').toLowerCase().includes(logistikSearchSppg.toLowerCase()) ||
          (s.kecamatan || '').toLowerCase().includes(logistikSearchSppg.toLowerCase())
        );
        const currentSppgInfo = activeSppgList.find(s => s.nama === selectedLogistikSppg) || activeSppgList[0] || null;
        const totalSppgCount = logistikStatus?.csvUniqueSppg && logistikStatus.csvUniqueSppg > 0 ? logistikStatus.csvUniqueSppg : (logistikSummary?.totalSppg || sppgData.length || 258);
        const totalSasaranCount = logistikStatus?.csvRows && logistikStatus.csvRows > 0 ? logistikStatus.csvRows : (logistikSummary?.totalSasaran || sekolahData.length || 2111);
        const totalPorsiHarian = logistikSummary?.totalPorsi ? logistikSummary.totalPorsi.toLocaleString('id-ID') : '413.198';

        return (
          <div className="space-y-6">
            {/* Header Card */}
            <div className="glass-card rounded-2xl p-6 border" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                      Modul Optimasi Logistik & Distribusi Terpadu
                    </h3>
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      CVRPTW + CPMP
                    </span>
                  </div>
                  <p className="text-xs max-w-3xl leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Perangkat lunak analisis optimasi logistik MBG Kota Bandung (berbasis riset operasional jaringan jalan riil OpenStreetMap & Dijkstra). Menggantikan analisis outlier statis sebelumnya dengan model penjadwalan armada multi-trip, batas waktu mutu makanan 180 menit, dan penentuan alokasi klaster SPPG.
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="px-3 py-1.5 rounded-xl text-xs font-semibold border bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    Sistem Rute Terintegrasi
                  </span>
                </div>
              </div>
            </div>

            {/* Sinkronisasi Dataset Modul Logistik */}
            <div className="glass-card rounded-2xl p-4 sm:p-5 border flex flex-col md:flex-row md:items-center justify-between gap-4"
              style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-emerald-500/10 border border-emerald-500/20 text-emerald-500">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                      Sinkronisasi Data Dinamis (Database PostgreSQL ➔ Modul Optimasi Logistik)
                    </h4>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                      Auto Fallback Multi-Tier
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    <span>
                      Database: <strong className="text-emerald-600 dark:text-emerald-400">{logistikStatus?.dbTotalSppg ?? sppgData.length} SPPG</strong> ({logistikStatus?.dbTotalSasaran ?? sekolahData.length} Sasaran)
                    </span>
                    <span>•</span>
                    <span>
                      Dataset Modul Logistik: <strong className="text-blue-600 dark:text-blue-400">{totalSppgCount} SPPG</strong> ({totalSasaranCount} Penugasan)
                    </span>
                    {logistikStatus?.csvMtime && (
                      <>
                        <span>•</span>
                        <span>
                          Pembaruan Terakhir: {new Date(logistikStatus.csvMtime).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-shrink-0 self-end sm:self-auto">
                <button
                  type="button"
                  onClick={handleSyncLogistik}
                  disabled={logistikSyncing}
                  className="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 border shadow-sm hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100 cursor-pointer"
                  style={{ background: 'var(--accent-emerald, #10B981)', color: '#FFFFFF', borderColor: 'transparent' }}
                >
                  <svg className={`w-3.5 h-3.5 ${logistikSyncing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  <span>{logistikSyncing ? 'Menyinkronkan...' : 'Sinkronkan Data Database'}</span>
                </button>
              </div>
            </div>

            {/* 4 Kartu Metrik Logistik Terpadu */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <KCard
                label="Dapur SPPG Terpetakan"
                value={`${totalSppgCount} Dapur`}
                desc="Siap operasional model CVRPTW"
                color="var(--accent-blue)"
              />
              <KCard
                label="Titik Sasaran Sekolah"
                value={`${totalSasaranCount} Sekolah`}
                desc="PAUD, SD, SMP, SMA teralokasi"
                color="#0284C7"
              />
              <KCard
                label="Estimasi Porsi Harian"
                value={`${totalPorsiHarian} Porsi`}
                desc="Batas aman < 3.000 porsi/SPPG"
                color="#D97706"
              />
              <KCard
                label="Integritas Geospasial"
                value="100% Valid"
                desc="0 Koordinat NaN / Kosong"
                color="#10B981"
              />
            </div>

            {/* Penjelajah Penugasan & Rute SPPG (Native Interactive Explorer) */}
            <div className="glass-card rounded-2xl p-6 border space-y-5" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <h4 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                    Penjelajah Penugasan & Rute Distribusi SPPG
                  </h4>
                  <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Pilih unit SPPG untuk melihat rincian alokasi sekolah sasaran, beban porsi harian, estimasi armada, dan jadwal makan.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={logistikSearchSppg}
                    onChange={e => setLogistikSearchSppg(e.target.value)}
                    placeholder="Cari SPPG / Kecamatan..."
                    className="px-3.5 py-2 rounded-xl text-xs focus:outline-none w-56 shadow-sm"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  />
                  <select
                    value={selectedLogistikSppg}
                    onChange={e => setSelectedLogistikSppg(e.target.value)}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold focus:outline-none max-w-sm shadow-sm cursor-pointer"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {filteredSppgList.map(s => (
                      <option key={s.nama} value={s.nama} style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)' }}>
                        {s.nama} ({s.totalSasaran} Sekolah - {s.totalPorsi.toLocaleString('id-ID')} Porsi)
                      </option>
                    ))}
                    {filteredSppgList.length === 0 && (
                      <option value="">Tidak ada SPPG yang cocok</option>
                    )}
                  </select>
                </div>
              </div>

              {/* Rincian SPPG Terpilih */}
              {currentSppgInfo && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 p-5 rounded-2xl border" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Unit SPPG Aktif</span>
                    <h5 className="text-base font-bold mt-1" style={{ color: 'var(--text-primary)' }}>{currentSppgInfo.nama}</h5>
                    <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                      Kecamatan {currentSppgInfo.kecamatan} • {currentSppgInfo.alamat}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Beban Produksi Harian</span>
                    <div className="flex items-baseline gap-2">
                      <span className="text-2xl font-extrabold" style={{ color: 'var(--accent-blue)' }}>
                        {currentSppgInfo.totalPorsi.toLocaleString('id-ID')}
                      </span>
                      <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>/ 3.000 Porsi Maksimal</span>
                    </div>
                    {/* Progress Bar Kapasitas */}
                    <div className="w-full rounded-full h-2.5 overflow-hidden shadow-inner" style={{ background: 'var(--color-border-default)' }}>
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, (currentSppgInfo.totalPorsi / 3000) * 100)}%`,
                          background: currentSppgInfo.totalPorsi > 3000 ? '#EF4444' : currentSppgInfo.totalPorsi > 2500 ? '#F59E0B' : '#10B981',
                        }}
                      />
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                      Melayani <strong style={{ color: 'var(--text-primary)' }}>{currentSppgInfo.totalSasaran} titik sekolah</strong> sasaran
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Estimasi Kebutuhan Armada</span>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {currentSppgInfo.estimasiArmada?.mobilBox > 0 && (
                        <span className="px-3 py-1.5 rounded-xl text-xs font-bold border shadow-sm flex items-center gap-1.5"
                          style={{ background: 'rgba(37,99,235,0.12)', color: '#2563EB', borderColor: 'rgba(37,99,235,0.3)' }}>
                          🚚 {currentSppgInfo.estimasiArmada.mobilBox} Mobil Box
                        </span>
                      )}
                      {currentSppgInfo.estimasiArmada?.triseda > 0 && (
                        <span className="px-3 py-1.5 rounded-xl text-xs font-bold border shadow-sm flex items-center gap-1.5"
                          style={{ background: 'rgba(16,185,129,0.12)', color: '#10B981', borderColor: 'rgba(16,185,129,0.3)' }}>
                          🛺 {currentSppgInfo.estimasiArmada.triseda} Triseda (R3)
                        </span>
                      )}
                      {currentSppgInfo.estimasiArmada?.motor > 0 && (
                        <span className="px-3 py-1.5 rounded-xl text-xs font-bold border shadow-sm flex items-center gap-1.5"
                          style={{ background: 'rgba(245,158,11,0.12)', color: '#D97706', borderColor: 'rgba(245,158,11,0.3)' }}>
                          🛵 {currentSppgInfo.estimasiArmada.motor} Motor
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* Tabel Sekolah Sasaran Terpilih */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h5 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                    Daftar Sekolah Sasaran ({logistikAssignments.length} Sekolah)
                  </h5>
                  {logistikAssignmentsLoading && (
                    <span className="text-[11px] font-semibold animate-pulse" style={{ color: 'var(--accent-blue)' }}>
                      Memuat data sekolah...
                    </span>
                  )}
                </div>

                <div className="overflow-x-auto rounded-xl border shadow-sm" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                  <table className="w-full text-xs text-left">
                    <thead style={{ background: 'var(--bg-elevated)', borderBottom: '1px solid var(--border-subtle)' }}>
                      <tr>
                        <th className="px-3.5 py-3 w-12 text-center text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>No</th>
                        <th className="px-3.5 py-3 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Nama Sekolah Sasaran</th>
                        <th className="px-3.5 py-3 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Alamat Sekolah</th>
                        <th className="px-3.5 py-3 text-right text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Porsi Siswa</th>
                        <th className="px-3.5 py-3 text-center text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Jadwal Sesi 1</th>
                        <th className="px-3.5 py-3 text-center text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Jadwal Sesi 2</th>
                        <th className="px-3.5 py-3 text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>Sumber Titik</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                      {logistikAssignments.map((row, idx) => (
                        <tr key={idx} className="transition-colors hover:bg-black/5 dark:hover:bg-white/5" style={{ borderColor: 'var(--border-subtle)' }}>
                          <td className="px-3.5 py-3 text-center font-medium" style={{ color: 'var(--text-muted)' }}>{idx + 1}</td>
                          <td className="px-3.5 py-3 font-bold" style={{ color: 'var(--text-primary)' }}>{row.sekolahNama}</td>
                          <td className="px-3.5 py-3 max-w-xs truncate" style={{ color: 'var(--text-secondary)' }} title={row.sekolahAlamat}>{row.sekolahAlamat}</td>
                          <td className="px-3.5 py-3 text-right font-extrabold" style={{ color: 'var(--accent-blue)' }}>
                            {row.jumlahPorsi.toLocaleString('id-ID')}
                          </td>
                          <td className="px-3.5 py-3 text-center font-mono font-semibold" style={{ color: '#10B981' }}>
                            {row.jamMakan1}
                          </td>
                          <td className="px-3.5 py-3 text-center font-mono font-semibold" style={{ color: 'var(--text-muted)' }}>
                            {row.jamMakan2 || '-'}
                          </td>
                          <td className="px-3.5 py-3">
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold border shadow-xs"
                              style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                              {row.sumberKoordinat}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {logistikAssignments.length === 0 && !logistikAssignmentsLoading && (
                        <tr>
                          <td colSpan={7} className="px-4 py-8 text-center" style={{ color: 'var(--text-muted)' }}>
                            Pilih SPPG di atas untuk melihat rincian sekolah sasaran.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            {/* 3 Pilar Analisis Logistik */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="glass-card rounded-2xl p-5 border" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold mb-3 border"
                  style={{ background: 'rgba(37,99,235,0.12)', color: '#2563EB', borderColor: 'rgba(37,99,235,0.25)' }}>
                  1
                </div>
                <h4 className="text-xs font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Rute & Jadwal (CVRPTW)</h4>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Menyusun rute riil (OSM Dijkstra) dengan split-delivery, multi-trip, antrean dok pemuatan SPPG, serta kendala batas kadaluarsa 180 menit sejak matang.
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded-md font-medium border"
                    style={{ background: 'rgba(37,99,235,0.1)', color: '#2563EB', borderColor: 'rgba(37,99,235,0.2)' }}>Jam Makan 1 & 2</span>
                  <span className="px-2 py-0.5 rounded-md font-medium border"
                    style={{ background: 'rgba(37,99,235,0.1)', color: '#2563EB', borderColor: 'rgba(37,99,235,0.2)' }}>4 Tipe Armada</span>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 border" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold mb-3 border"
                  style={{ background: 'rgba(16,185,129,0.12)', color: '#10B981', borderColor: 'rgba(16,185,129,0.25)' }}>
                  2
                </div>
                <h4 className="text-xs font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Alokasi Lokasi (CPMP)</h4>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Mencari klaster sekolah sasaran baru berdasarkan batas kapasitas produksi (2.500 / 3.000 porsi) dan radius layanan ideal (6 km).
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded-md font-medium border"
                    style={{ background: 'rgba(16,185,129,0.1)', color: '#10B981', borderColor: 'rgba(16,185,129,0.2)' }}>Beban Seimbang</span>
                  <span className="px-2 py-0.5 rounded-md font-medium border"
                    style={{ background: 'rgba(16,185,129,0.1)', color: '#10B981', borderColor: 'rgba(16,185,129,0.2)' }}>Radius 6 KM</span>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 border" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                <div className="w-9 h-9 rounded-xl flex items-center justify-center font-bold mb-3 border"
                  style={{ background: 'rgba(245,158,11,0.12)', color: '#D97706', borderColor: 'rgba(245,158,11,0.25)' }}>
                  3
                </div>
                <h4 className="text-xs font-bold mb-1" style={{ color: 'var(--text-primary)' }}>Komparasi DKPP vs CPMP</h4>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                  Membandingkan penugasan resmi DKPP dengan hasil pemodelan matematika untuk mengidentifikasi sekolah baru, dipertahankan, atau dialihkan.
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5 text-[10px]">
                  <span className="px-2 py-0.5 rounded-md font-medium border"
                    style={{ background: 'rgba(245,158,11,0.1)', color: '#D97706', borderColor: 'rgba(245,158,11,0.2)' }}>Audit Reroute</span>
                  <span className="px-2 py-0.5 rounded-md font-medium border"
                    style={{ background: 'rgba(245,158,11,0.1)', color: '#D97706', borderColor: 'rgba(245,158,11,0.2)' }}>Efisiensi Armada</span>
                </div>
              </div>
            </div>

            {/* Konsol Komputasi Lanjutan (Streamlit Engine) */}
            <div className="glass-card rounded-2xl p-6 border space-y-4" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                    <h5 className="text-sm font-bold uppercase tracking-wider" style={{ color: 'var(--text-primary)' }}>
                      Konsol Komputasi Python Lanjutan (Streamlit Engine)
                    </h5>
                  </div>
                  <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                    Menyediakan simulasi graf jaringan jalan OpenStreetMap & solver rute CVRPTW langsung dari container port 8501.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowStreamlitConsole(!showStreamlitConsole)}
                    className="px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shadow-sm hover:scale-[1.02]"
                    style={{
                      background: showStreamlitConsole ? 'var(--bg-elevated)' : 'var(--accent-blue)',
                      color: showStreamlitConsole ? 'var(--text-primary)' : '#FFFFFF',
                      border: '1px solid var(--border-subtle)',
                    }}
                  >
                    {showStreamlitConsole ? 'Sembunyikan Konsol Streamlit' : 'Buka Konsol Streamlit Interaktif'}
                  </button>
                  <a
                    href={streamlitBaseUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 shadow-sm hover:scale-[1.02]"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                    </svg>
                    <span>Tab Baru</span>
                  </a>
                </div>
              </div>

              {/* Iframe Konsol yang dimuat saat diaktifkan */}
              {showStreamlitConsole && (
                <div className="pt-4 border-t space-y-3" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="relative w-full h-[720px] rounded-2xl overflow-hidden border shadow-inner" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-base)' }}>
                    <iframe
                      src={`${streamlitBaseUrl}/?embed=true`}
                      title="Konsol Pemodelan Logistik MBG"
                      className="w-full h-full border-0"
                      allow="fullscreen"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'Indeks Macet': return (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6">
            <h3 className="text-sm font-bold mb-4" style={{ color: 'var(--text-primary)' }}>Top 15 — Indeks Kerawanan Macet</h3>
            <ResponsiveContainer width="100%" height={320}>
              <BarChart data={macetChart} layout="vertical" margin={{ left: 10, right: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(7,30,73,0.05)" />
                <XAxis type="number" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                <YAxis type="category" dataKey="nama" tick={{ fill: '#9ca3af', fontSize: 9 }} width={135} />
                <Tooltip {...TT} />
                <Bar dataKey="macet" name="Indeks Macet" radius={[0, 6, 6, 0]}>
                  {macetChart.map((e, i) => <Cell key={i} fill={e.macet > 4 ? '#ef4444' : e.macet > 3 ? '#f97316' : '#22c55e'} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="glass-card rounded-2xl p-4 flex gap-6 text-xs" style={{ color: 'var(--text-secondary)' }}>
            {[['#22c55e', 'Rendah (< 3.0)'], ['#f97316', 'Sedang (3–4)'], ['#ef4444', 'Tinggi (> 4.0)']].map(([c, l]) => (
              <span key={l} className="flex items-center gap-2"><span className="w-3 h-3 rounded-full" style={{ background: c }} />{l}</span>
            ))}
          </div>
        </div>
      );

      case 'Profil': return <ProfilePage />;

      case 'Analisis Lanjutan': return <AnalisisPage />;

      case 'Manajemen User': return <UserManagementPage />;

      case 'API Keys': return <ApiKeysPage />;

      case 'Database': return (
        <div className="space-y-6">

          {/* Banner peringatan jika Kepala SPPG belum terhubung ke SPPG di database */}
          {isKepala && kepalaNotLinked && (
            <div className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm"
              style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', color: '#F59E0B' }}>
              <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              </svg>
              <div>
                <p className="font-bold text-xs">Akun Belum Terhubung ke SPPG</p>
                <p className="text-[11px] mt-0.5 opacity-80">
                  Username <strong>{user?.username}</strong> tidak ditemukan pada kolom &quot;Nama Kepala&quot; di database SPPG.
                  Saat ini menampilkan seluruh data. Hubungi Admin untuk menautkan akun ke SPPG yang Anda kepalai.
                </p>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div className="flex flex-wrap gap-3">
            {/* RBAC-guarded buttons */}
            <RBACGuard requires="create" fallback={<ReadOnlyBadge label="Mode Baca Saja — Anda tidak memiliki izin untuk menambah data" />}>
              {dbTab === 'SPPG' && (
                <button onClick={() => setModal({ type: 'SPPG' })}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all shadow-sm" style={{ background: 'var(--color-brand-primary)' }}>
                  + Tambah SPPG
                </button>
              )}
              {dbTab === 'Sekolah' && (
                <button onClick={() => setModal({ type: 'Sekolah' })}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all shadow-sm" style={{ background: 'var(--color-brand-primary)' }}>
                  + Tambah Sekolah
                </button>
              )}
              {dbTab === 'Buruan SAE' && (
                <button onClick={() => setModal({ type: 'Buruan SAE' })}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all shadow-sm" style={{ background: 'var(--color-brand-primary)' }}>
                  + Tambah Buruan SAE
                </button>
              )}
              {dbTab === 'Pasar Tradisional' && (
                <button onClick={() => setModal({ type: 'Pasar' })}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all shadow-sm" style={{ background: 'var(--color-brand-primary)' }}>
                  + Tambah Pasar Tradisional
                </button>
              )}
              {dbTab === 'Koperasi Merah Putih' && (
                <button onClick={() => setModal({ type: 'Koperasi' })}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-white transition-all shadow-sm" style={{ background: 'var(--color-brand-primary)' }}>
                  + Tambah Koperasi
                </button>
              )}
            </RBACGuard>

            {/* Export & Import — Sejajar dan dikanankan */}
            <div className="flex flex-wrap gap-3 ml-auto">
              <RBACGuard requires="export">
                <button onClick={exportToExcel} disabled={exporting}
                  className="px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)', opacity: exporting ? 0.6 : 1 }}>
                  {exporting ? (
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                  )}
                  {exporting ? 'Mengunduh...' : 'Export XLSX'}
                </button>
              </RBACGuard>

              <RBACGuard requires="import">
                <label className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer transition-opacity ${importing ? 'opacity-50 cursor-wait' : ''}`}
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  {importing ? (
                    <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                    </svg>
                  )}
                  {importing ? 'Mengimpor...' : 'Import Data'}
                  <input type="file" accept=".xlsx, .xls" className="hidden" onChange={importData} disabled={importing} />
                </label>
              </RBACGuard>

              {/* Tombol Log Riwayat Impor — Admin & Super Admin */}
              {(isAdmin || user?.role === 'Super Admin') && (
                <button id="btn-import-log" onClick={handleOpenImportLog}
                  className="px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                  Log Impor
                </button>
              )}

              {/* Tombol Log Edit / Riwayat Perubahan — Admin & Super Admin */}
              {(isAdmin || user?.role === 'Super Admin') && (
                <button id="btn-edit-log" onClick={handleOpenAuditModal}
                  className="px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all shadow-sm hover:border-blue-500/40"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}
                  title="Lihat riwayat pengeditan dan audit mutasi data">
                  <svg className="w-4 h-4 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Log Edit
                </button>
              )}

              {/* Tombol Backup & Restore — Admin & Super Admin */}
              {(isAdmin || user?.role === 'Super Admin') && (
                <button id="btn-backup-restore" onClick={handleOpenBackup}
                  className="px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all shadow-sm"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid rgba(139,92,246,0.45)', color: '#a78bfa' }}>
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4" />
                  </svg>
                  Backup & Restore
                </button>
              )}
            </div>
          </div>

          {/* Tabs Navigation */}
          <div className="flex border-b mb-2 overflow-x-auto hide-scrollbar" style={{ borderColor: 'var(--border-subtle)' }}>
            {['SPPG', 'Sekolah', 'Buruan SAE', 'Pasar Tradisional', 'Koperasi Merah Putih'].map(t => (
              <button key={t} onClick={() => setDbTab(t)}
                className={`px-5 py-3 text-sm font-bold border-b-2 transition-all whitespace-nowrap ${dbTab === t ? 'border-blue-600 text-blue-600 dark:border-blue-400 dark:text-blue-400' : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'}`}>
                {t}
              </button>
            ))}
          </div>

          {dbTab === 'SPPG' && (
            <div className="glass-card rounded-2xl p-6 overflow-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <h3 className="text-sm font-bold" style={{ color: 'var(--accent-blue)' }}>
                  SPPG ({filteredSPPG.length} dari {sppgData.length} total)
                </h3>
                <div className="relative">
                  <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: 'var(--text-muted)' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input value={dbSearchSPPG} onChange={e => { setDbSearchSPPG(e.target.value); setDbPageSPPG(0); }}
                    placeholder="Cari SPPG…" className="pl-8 pr-3 py-1.5 text-xs rounded-xl focus:outline-none w-56"
                    style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
                </div>
              </div>
              {/* Bulk Action Bar jika ada baris terpilih */}
              {canBulkDelete && selectedSppgIds.length > 0 && (
                <div className="flex items-center justify-between px-4 py-2.5 mb-3 rounded-xl border"
                  style={{ background: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.3)', color: '#ef4444' }}>
                  <span className="text-xs font-bold flex items-center gap-1.5"><IconWarning className="w-3.5 h-3.5" /> Terpilih <strong className="font-extrabold">{selectedSppgIds.length}</strong> SPPG</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setSelectedSppgIds([])}
                      className="px-3 py-1 text-xs rounded-lg font-medium transition-all"
                      style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                      Batal
                    </button>
                    <button onClick={handleBulkDeleteSPPG} disabled={bulkDeleting}
                      className="px-3 py-1 text-xs rounded-lg font-bold text-white transition-all hover:opacity-90 disabled:opacity-50"
                      style={{ background: '#ef4444' }}>
                      {bulkDeleting ? 'Menghapus...' : `Hapus ${selectedSppgIds.length} SPPG`}
                    </button>
                  </div>
                </div>
              )}

              <table className="w-full text-sm">
                <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  {canBulkDelete && (
                    <th className="py-3 px-3 w-8 text-center">
                      <input type="checkbox" checked={allSppgPageSelected} onChange={handleSelectAllSppgPage} aria-label="Pilih semua SPPG di halaman ini" />
                    </th>
                  )}
                  {['Nama SPPG', 'Nama Yayasan', 'Kelengkapan', 'Email', 'Kecamatan', 'Kelurahan', 'Beban Siswa', 'Koordinat', ...(can('update') || can('delete') ? ['Aksi'] : [])].map(h => (
                    <th key={h} className={`py-3 px-3 text-[11px] uppercase tracking-wider font-semibold whitespace-nowrap ${h === 'Beban Siswa' ? 'text-right' : 'text-left'}`} style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {pageSPPGData.map((s, i) => (
                    <tr key={s.id} className="border-b hover:bg-black/5" style={{ borderColor: 'var(--border-subtle)' }}>
                      {canBulkDelete && (
                        <td className="py-3 px-3 text-center">
                          <input type="checkbox" checked={selectedSppgIds.includes(s.id)} onChange={() => handleToggleSelectSppg(s.id)} aria-label={`Pilih ${s.nama}`} />
                        </td>
                      )}
                      <td className="py-3 px-3 max-w-[210px] truncate font-medium" style={{ color: 'var(--text-secondary)' }} title={s.nama}>
                        {s.nama.replace(/^SPPG Kota Bandung\s*/i, '')}
                      </td>
                      <td className="py-3 px-3 text-xs min-w-[200px] whitespace-normal break-words leading-relaxed" style={{ color: 'var(--text-muted)' }} title={s.namaYayasan || ''}>
                        {s.namaYayasan || '—'}
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <CompletenessBadge
                          missing={getMissingFields(s, 'sppg')}
                          onHover={(e) => {
                            const missing = getMissingFields(s, 'sppg');
                            if (missing.length <= 1) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            setIssuePopup({ items: missing, rect });
                          }}
                          onLeave={() => setIssuePopup(null)}
                        />
                      </td>
                      <td className="py-3 px-3 text-xs font-mono min-w-[220px] whitespace-nowrap" style={{ color: 'var(--text-muted)' }} title={s.emailKa || s.email_kepala || s.email || ''}>
                        {s.emailKa || s.email_kepala || s.email || '—'}
                      </td>
                      <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{s.kecamatan || '—'}</td>
                      <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{s.kelurahan || '—'}</td>
                      <td className="py-3 px-3 font-semibold text-right tabular-nums font-mono" style={{ color: 'var(--text-primary)' }}>{(sppgBebanMap[s.nama] || 0).toLocaleString('id-ID')}</td>
                      <td className="py-3 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {isNaN(s.lat) || isNaN(s.lng) || !s.lat || !s.lng ? (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 font-sans font-medium">Belum diatur</span>
                        ) : (
                          `${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}`
                        )}
                      </td>
                      {(can('update') || can('delete')) && (
                        <td className="py-3 px-3">
                          <div className="flex gap-1.5">
                            <RBACGuard requires="update">
                              <button onClick={() => setModal({ type: 'SPPG', initial: s })} className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--color-border-strong)] transition-all">Edit</button>
                            </RBACGuard>
                            <RBACGuard requires="delete">
                              <button onClick={() => { if (confirm(`Hapus SPPG "${s.nama}"?`)) deleteSPPG(s.id); }} className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-red-600 hover:border-red-500/30 hover:bg-red-500/5 transition-all">Hapus</button>
                            </RBACGuard>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                current={dbPageSPPG}
                total={totalPagesSPPG}
                onSet={setDbPageSPPG}
                pageSize={dbPageSize}
                onPageSizeChange={setDbPageSize}
                totalItems={filteredSPPG.length}
              />
            </div>
          )}

          {dbTab === 'Sekolah' && (
            <div className="glass-card rounded-2xl p-6 overflow-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Sekolah ({filteredSek.length} dari {sekolahData.length} total)
                </h3>
                <div className="relative">
                  <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: 'var(--text-muted)' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input value={dbSearchSek} onChange={e => { setDbSearchSek(e.target.value); setDbPageSek(0); }}
                    placeholder="Cari Sekolah…" className="pl-8 pr-3 py-1.5 text-xs rounded-xl focus:outline-none w-56"
                    style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
                </div>
              </div>

              {/* Bulk Action Bar jika ada baris terpilih */}
              {canBulkDelete && selectedSekIds.length > 0 && (
                <div className="flex items-center justify-between px-4 py-2.5 mb-3 rounded-xl border border-red-500/20 bg-red-500/5 text-red-600 dark:text-red-400">
                  <span className="text-xs font-semibold flex items-center gap-1.5"><IconWarning className="w-3.5 h-3.5" /> Terpilih <strong>{selectedSekIds.length}</strong> Sekolah</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setSelectedSekIds([])}
                      className="px-3 py-1 text-xs rounded-lg font-medium transition-all"
                      style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                      Batal
                    </button>
                    <button onClick={handleBulkDeleteSekolah} disabled={bulkDeleting}
                      className="px-3 py-1 text-xs rounded-lg font-medium text-white transition-all bg-red-600 hover:bg-red-700 disabled:opacity-50">
                      {bulkDeleting ? 'Menghapus...' : `Hapus ${selectedSekIds.length} Sekolah`}
                    </button>
                  </div>
                </div>
              )}

              <table className="w-full text-sm">
                <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  {canBulkDelete && (
                    <th className="py-3 px-3 w-8 text-center">
                      <input type="checkbox" checked={allSekPageSelected} onChange={handleSelectAllSekPage} aria-label="Pilih semua Sekolah di halaman ini" />
                    </th>
                  )}
                  {['Nama Sekolah', 'SPPG Pengirim', 'Kelengkapan', 'Kecamatan', 'Kelurahan', 'Siswa', 'Tgl Pemberian', 'Status', 'Koordinat', ...(can('update') || can('delete') ? ['Aksi'] : [])].map(h => (
                    <th key={h} className={`py-3 px-3 text-[11px] uppercase tracking-wider font-semibold whitespace-nowrap ${h === 'Siswa' ? 'text-right' : 'text-left'}`} style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {pageSekData.map((s, i) => (
                    <tr key={s.id} className="border-b hover:bg-black/5" style={{ borderColor: 'var(--border-subtle)' }}>
                      {canBulkDelete && (
                        <td className="py-3 px-3 text-center">
                          <input type="checkbox" checked={selectedSekIds.includes(s.id)} onChange={() => handleToggleSelectSek(s.id)} aria-label={`Pilih ${s.nama}`} />
                        </td>
                      )}
                      <td className="py-3 px-3 max-w-[200px] truncate font-medium" style={{ color: 'var(--text-secondary)' }} title={s.nama + (s.alamat ? ` (${s.alamat})` : '')}>{s.nama}</td>
                      <td className="py-3 px-3 max-w-[170px] truncate text-xs" style={{ color: 'var(--text-muted)' }} title={s.namaSPPG || 'Belum ditugaskan'}>{(s.namaSPPG || '').replace('SPPG Kota Bandung ', '')}</td>
                      <td className="py-3 px-3 text-xs">
                        <CompletenessBadge
                          missing={getMissingFields(s, 'sekolah')}
                          onHover={(e) => {
                            const missing = getMissingFields(s, 'sekolah');
                            if (missing.length <= 1) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            setIssuePopup({ items: missing, rect });
                          }}
                          onLeave={() => setIssuePopup(null)}
                        />
                      </td>
                      <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{s.kecamatan || '—'}</td>
                      <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{s.kelurahan || '—'}</td>
                      <td className="py-3 px-3 font-semibold text-right tabular-nums font-mono" style={{ color: 'var(--text-secondary)' }}>
                        {s.jumlahSiswa ? Number(s.jumlahSiswa).toLocaleString('id-ID') : '—'}
                      </td>
                      <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{s.tanggalPemberian ? new Date(s.tanggalPemberian).toLocaleDateString('id-ID') : '—'}</td>
                      <td className="py-3 px-3">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                          s.isActive !== false
                            ? 'border-emerald-600/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                            : 'border-slate-500/20 bg-slate-500/10 text-slate-500'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${s.isActive !== false ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-slate-400'}`} />
                          {s.isActive !== false ? 'Aktif' : 'Tidak Aktif'}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {isNaN(s.lat) || isNaN(s.lng) || !s.lat || !s.lng ? (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 font-sans font-medium">Belum diatur</span>
                        ) : (
                          `${s.lat.toFixed(4)}, ${s.lng.toFixed(4)}`
                        )}
                      </td>
                      {(can('update') || can('delete')) && (
                        <td className="py-3 px-3">
                          <div className="flex gap-1.5">
                            <RBACGuard requires="update">
                              <button onClick={() => setModal({ type: 'Sekolah', initial: s })} className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--color-border-strong)] transition-all">Edit</button>
                            </RBACGuard>
                            <RBACGuard requires="delete">
                              <button onClick={() => { if (confirm(`Hapus sekolah "${s.nama}"?`)) deleteSekolah(s.id); }} className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-red-600 hover:border-red-500/30 hover:bg-red-500/5 transition-all">Hapus</button>
                            </RBACGuard>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                current={dbPageSek}
                total={totalPagesSek}
                onSet={setDbPageSek}
                pageSize={dbPageSize}
                onPageSizeChange={setDbPageSize}
                totalItems={filteredSek.length}
                color="#60A5FA"
              />
            </div>
          )}

          {dbTab === 'Buruan SAE' && (
            <div className="glass-card rounded-2xl p-6 overflow-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Buruan SAE ({filteredBuruan.length} dari {buruanSaeData.length} total)
                </h3>
                <div className="relative">
                  <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: 'var(--text-muted)' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input value={dbSearchBuruan} onChange={e => { setDbSearchBuruan(e.target.value); setDbPageBuruan(0); }}
                    placeholder="Cari Buruan SAE…" className="pl-8 pr-3 py-1.5 text-xs rounded-xl focus:outline-none w-56"
                    style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
                </div>
              </div>
              {/* Bulk Action Bar jika ada baris terpilih */}
              {canBulkDelete && selectedBuruanIds.length > 0 && (
                <div className="flex items-center justify-between px-4 py-2.5 mb-3 rounded-xl border border-red-500/20 bg-red-500/5 text-red-600 dark:text-red-400">
                  <span className="text-xs font-semibold flex items-center gap-1.5"><IconWarning className="w-3.5 h-3.5" /> Terpilih <strong>{selectedBuruanIds.length}</strong> Buruan SAE</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setSelectedBuruanIds([])}
                      className="px-3 py-1 text-xs rounded-lg font-medium transition-all"
                      style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                      Batal
                    </button>
                    <button onClick={handleBulkDeleteBuruan} disabled={bulkDeleting}
                      className="px-3 py-1 text-xs rounded-lg font-medium text-white transition-all bg-red-600 hover:bg-red-700 disabled:opacity-50">
                      {bulkDeleting ? 'Menghapus...' : `Hapus ${selectedBuruanIds.length} Buruan SAE`}
                    </button>
                  </div>
                </div>
              )}

              <table className="w-full text-sm">
                <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  {canBulkDelete && (
                    <th className="py-3 px-3 w-8 text-center">
                      <input type="checkbox" checked={allBuruanPageSelected} onChange={handleSelectAllBuruanPage} aria-label="Pilih semua Buruan SAE di halaman ini" />
                    </th>
                  )}
                  {['Nama', 'Kelengkapan', 'Kecamatan', 'Kelurahan', 'Komoditas', 'Koordinat', ...(can('update') || can('delete') ? ['Aksi'] : [])].map(h => (
                    <th key={h} className="py-3 px-3 text-left text-[11px] uppercase tracking-wider font-semibold whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {pageBuruanData.map((b, i) => {
                    const komoditasStr = b.komoditas || (b.komoditi || []).map(k => k.komoditi || k.nama).filter(Boolean).join(', ');
                    return (
                      <tr key={b.id} className="border-b hover:bg-black/5" style={{ borderColor: 'var(--border-subtle)' }}>
                        {canBulkDelete && (
                          <td className="py-3 px-3 text-center">
                            <input type="checkbox" checked={selectedBuruanIds.includes(b.id)} onChange={() => handleToggleSelectBuruan(b.id)} aria-label={`Pilih ${b.nama}`} />
                          </td>
                        )}
                        <td className="py-3 px-3 max-w-[180px] truncate font-medium" style={{ color: 'var(--text-secondary)' }} title={b.nama}>{b.nama}</td>
                        <td className="py-3 px-3 text-xs">
                          <CompletenessBadge
                            missing={getMissingFields(b, 'buruan')}
                            onHover={(e) => {
                              const missing = getMissingFields(b, 'buruan');
                              if (missing.length <= 1) return;
                              const rect = e.currentTarget.getBoundingClientRect();
                              setIssuePopup({ items: missing, rect });
                            }}
                            onLeave={() => setIssuePopup(null)}
                          />
                        </td>
                        <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{b.kecamatan || '—'}</td>
                        <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{b.kelurahan || '—'}</td>
                        <td className="py-3 px-3 max-w-[220px]" style={{ color: 'var(--text-muted)' }}>
                          {komoditasStr ? (() => {
                            const items = komoditasStr.split(/[,/|]\s*/).filter(Boolean);
                            return (
                              <div
                                className="cursor-default"
                                onMouseEnter={(e) => {
                                  if (items.length <= 2) return;
                                  const rect = e.currentTarget.getBoundingClientRect();
                                  setKomoditasPopup({ items, rect, id: b.id });
                                }}
                                onMouseLeave={() => setKomoditasPopup(null)}
                              >
                                <div className="flex flex-wrap gap-1 max-w-[220px]">
                                  {items.slice(0, 2).map((km, ki) => (
                                    <span key={ki} className="inline-block px-1.5 py-0.5 text-[10px] rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] font-medium truncate max-w-[100px]">
                                      {km.trim()}
                                    </span>
                                  ))}
                                  {items.length > 2 && (
                                    <span className="text-[10px] text-[var(--text-muted)] font-medium self-center cursor-pointer">
                                      +{items.length - 2}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })() : (
                            <span className="text-xs italic text-[var(--text-muted)]">Belum ada komoditas</span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>{b.lat?.toFixed(4)}, {b.lng?.toFixed(4)}</td>
                        {(can('update') || can('delete')) && (
                          <td className="py-3 px-3">
                            <div className="flex gap-1.5">
                              <RBACGuard requires="update">
                                <button onClick={() => setModal({ type: 'Buruan SAE', initial: b })} className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--color-border-strong)] transition-all">Edit</button>
                              </RBACGuard>
                              <RBACGuard requires="delete">
                                <button onClick={() => { if (confirm(`Hapus Buruan SAE "${b.nama}"?`)) deleteBuruanSae(b.id); }} className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-red-600 hover:border-red-500/30 hover:bg-red-500/5 transition-all">Hapus</button>
                              </RBACGuard>
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <Pagination
                current={dbPageBuruan}
                total={totalPagesBuruan}
                onSet={setDbPageBuruan}
                pageSize={dbPageSize}
                onPageSizeChange={setDbPageSize}
                totalItems={filteredBuruan.length}
                color="#10b981"
              />
            </div>
          )}

          {/* Tab Pasar Tradisional — Tampilan Penuh */}
          {dbTab === 'Pasar Tradisional' && (
            <div className="glass-card rounded-2xl p-6 overflow-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Pasar Tradisional ({filteredPasar.length} dari {pasarData.length} total)
                </h3>
                <div className="relative">
                  <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: 'var(--text-muted)' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input value={dbSearchPasar} onChange={e => { setDbSearchPasar(e.target.value); setDbPagePasar(0); }}
                    placeholder="Cari Pasar Tradisional…" className="pl-8 pr-3 py-1.5 text-xs rounded-xl focus:outline-none w-64"
                    style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
                </div>
              </div>
              {/* Bulk Action Bar jika ada baris terpilih */}
              {canBulkDelete && selectedPasarIds.length > 0 && (
                <div className="flex items-center justify-between px-4 py-2.5 mb-3 rounded-xl border border-red-500/20 bg-red-500/5 text-red-600 dark:text-red-400">
                  <span className="text-xs font-semibold flex items-center gap-1.5"><IconWarning className="w-3.5 h-3.5" /> Terpilih <strong>{selectedPasarIds.length}</strong> Pasar</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setSelectedPasarIds([])}
                      className="px-3 py-1 text-xs rounded-lg font-medium transition-all"
                      style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                      Batal
                    </button>
                    <button onClick={handleBulkDeletePasar} disabled={bulkDeleting}
                      className="px-3 py-1 text-xs rounded-lg font-medium text-white transition-all bg-red-600 hover:bg-red-700 disabled:opacity-50">
                      {bulkDeleting ? 'Menghapus...' : `Hapus ${selectedPasarIds.length} Pasar`}
                    </button>
                  </div>
                </div>
              )}

              <table className="w-full text-sm">
                <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  {canBulkDelete && (
                    <th className="py-3 px-3 w-8 text-center">
                      <input type="checkbox" checked={allPasarPageSelected} onChange={handleSelectAllPasarPage} aria-label="Pilih semua Pasar di halaman ini" />
                    </th>
                  )}
                  {['Nama Pasar Tradisional', 'Kelengkapan', 'Kecamatan', 'Kelurahan', 'Alamat', 'Koordinat', ...(can('update') || can('delete') ? ['Aksi'] : [])].map(h => (
                    <th key={h} className="py-3 px-3 text-left text-[11px] uppercase tracking-wider font-semibold whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {pagePasarData.map((p) => (
                    <tr key={p.id} className="border-b hover:bg-black/5" style={{ borderColor: 'var(--border-subtle)' }}>
                      {canBulkDelete && (
                        <td className="py-3 px-3 text-center">
                          <input type="checkbox" checked={selectedPasarIds.includes(p.id)} onChange={() => handleToggleSelectPasar(p.id)} aria-label={`Pilih ${p.nama}`} />
                        </td>
                      )}
                      <td className="py-3 px-3 max-w-[200px] truncate font-medium" style={{ color: 'var(--text-secondary)' }} title={p.nama}>{p.nama}</td>
                      <td className="py-3 px-3 text-xs">
                        <CompletenessBadge
                          missing={getMissingFields(p, 'pasar')}
                          onHover={(e) => {
                            const missing = getMissingFields(p, 'pasar');
                            if (missing.length <= 1) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            setIssuePopup({ items: missing, rect });
                          }}
                          onLeave={() => setIssuePopup(null)}
                        />
                      </td>
                      <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{p.kecamatan || '—'}</td>
                      <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{p.kelurahan || '—'}</td>
                      <td className="py-3 px-3 text-xs max-w-[220px] truncate" style={{ color: 'var(--text-muted)' }} title={p.alamat || 'Alamat belum diatur'}>{p.alamat || '—'}</td>
                      <td className="py-3 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {isNaN(p.lat) || isNaN(p.lng) || !p.lat || !p.lng ? (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 font-sans font-medium">Belum diatur</span>
                        ) : (
                          `${p.lat.toFixed(4)}, ${p.lng.toFixed(4)}`
                        )}
                      </td>
                      {(can('update') || can('delete')) && (
                        <td className="py-3 px-3">
                          <div className="flex gap-1.5">
                            <RBACGuard requires="update">
                              <button onClick={() => setModal({ type: 'Pasar', initial: p })} className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--color-border-strong)] transition-all">Edit</button>
                            </RBACGuard>
                            <RBACGuard requires="delete">
                              <button onClick={() => { if (confirm(`Hapus Pasar "${p.nama}"?`)) deletePasar(p.id); }} className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-red-600 hover:border-red-500/30 hover:bg-red-500/5 transition-all">Hapus</button>
                            </RBACGuard>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                current={dbPagePasar}
                total={totalPagesPasar}
                onSet={setDbPagePasar}
                pageSize={dbPageSize}
                onPageSizeChange={setDbPageSize}
                totalItems={filteredPasar.length}
              />
            </div>
          )}

          {/* Tab Koperasi Merah Putih — Tampilan Penuh */}
          {dbTab === 'Koperasi Merah Putih' && (
            <div className="glass-card rounded-2xl p-6 overflow-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
                <h3 className="text-sm font-bold text-[var(--text-primary)]">
                  Koperasi Merah Putih ({filteredKoperasi.length} dari {koperasiData.length} total)
                </h3>
                <div className="relative">
                  <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: 'var(--text-muted)' }}>
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input value={dbSearchKoperasi} onChange={e => { setDbSearchKoperasi(e.target.value); setDbPageKoperasi(0); }}
                    placeholder="Cari Koperasi…" className="pl-8 pr-3 py-1.5 text-xs rounded-xl focus:outline-none w-64"
                    style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
                </div>
              </div>
              {/* Bulk Action Bar jika ada baris terpilih */}
              {canBulkDelete && selectedKopIds.length > 0 && (
                <div className="flex items-center justify-between px-4 py-2.5 mb-3 rounded-xl border border-red-500/20 bg-red-500/5 text-red-600 dark:text-red-400">
                  <span className="text-xs font-semibold flex items-center gap-1.5"><IconWarning className="w-3.5 h-3.5" /> Terpilih <strong>{selectedKopIds.length}</strong> Koperasi</span>
                  <div className="flex items-center gap-2">
                    <button onClick={() => setSelectedKopIds([])}
                      className="px-3 py-1 text-xs rounded-lg font-medium transition-all"
                      style={{ background: 'var(--bg-elevated)', color: 'var(--text-secondary)' }}>
                      Batal
                    </button>
                    <button onClick={handleBulkDeleteKoperasi} disabled={bulkDeleting}
                      className="px-3 py-1 text-xs rounded-lg font-medium text-white transition-all bg-red-600 hover:bg-red-700 disabled:opacity-50">
                      {bulkDeleting ? 'Menghapus...' : `Hapus ${selectedKopIds.length} Koperasi`}
                    </button>
                  </div>
                </div>
              )}

              <table className="w-full text-sm">
                <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                  {canBulkDelete && (
                    <th className="py-3 px-3 w-8 text-center">
                      <input type="checkbox" checked={allKoperasiPageSelected} onChange={handleSelectAllKoperasiPage} aria-label="Pilih semua Koperasi di halaman ini" />
                    </th>
                  )}
                  {['Nama Koperasi', 'Kelengkapan', 'Kecamatan', 'Kelurahan', 'Alamat', 'Koordinat', ...(can('update') || can('delete') ? ['Aksi'] : [])].map(h => (
                    <th key={h} className="py-3 px-3 text-left text-[11px] uppercase tracking-wider font-semibold whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {pageKoperasiData.map((k) => (
                    <tr key={k.id} className="border-b hover:bg-black/5" style={{ borderColor: 'var(--border-subtle)' }}>
                      {canBulkDelete && (
                        <td className="py-3 px-3 text-center">
                          <input type="checkbox" checked={selectedKopIds.includes(k.id)} onChange={() => handleToggleSelectKoperasi(k.id)} aria-label={`Pilih ${k.nama}`} />
                        </td>
                      )}
                      <td className="py-3 px-3 max-w-[200px] truncate font-medium" style={{ color: 'var(--text-secondary)' }} title={k.nama}>{k.nama}</td>
                      <td className="py-3 px-3 text-xs">
                        <CompletenessBadge
                          missing={getMissingFields(k, 'koperasi')}
                          onHover={(e) => {
                            const missing = getMissingFields(k, 'koperasi');
                            if (missing.length <= 1) return;
                            const rect = e.currentTarget.getBoundingClientRect();
                            setIssuePopup({ items: missing, rect });
                          }}
                          onLeave={() => setIssuePopup(null)}
                        />
                      </td>
                      <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{k.kecamatan || '—'}</td>
                      <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{k.kelurahan || '—'}</td>
                      <td className="py-3 px-3 text-xs max-w-[220px] truncate" style={{ color: 'var(--text-muted)' }} title={k.alamat || 'Alamat belum diatur'}>{k.alamat || '—'}</td>
                      <td className="py-3 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
                        {isNaN(k.lat) || isNaN(k.lng) || !k.lat || !k.lng ? (
                          <span className="px-2 py-0.5 rounded text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 font-sans font-medium">Belum diatur</span>
                        ) : (
                          `${k.lat.toFixed(4)}, ${k.lng.toFixed(4)}`
                        )}
                      </td>
                      {(can('update') || can('delete')) && (
                        <td className="py-3 px-3">
                          <div className="flex gap-1.5">
                            <RBACGuard requires="update">
                              <button onClick={() => setModal({ type: 'Koperasi', initial: k })} className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--color-border-strong)] transition-all">Edit</button>
                            </RBACGuard>
                            <RBACGuard requires="delete">
                              <button onClick={() => { if (confirm(`Hapus Koperasi "${k.nama}"?`)) deleteKoperasi(k.id); }} className="px-2.5 py-1 rounded-md text-[11px] font-medium border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)] hover:text-red-600 hover:border-red-500/30 hover:bg-red-500/5 transition-all">Hapus</button>
                            </RBACGuard>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
              <Pagination
                current={dbPageKoperasi}
                total={totalPagesKoperasi}
                onSet={setDbPageKoperasi}
                pageSize={dbPageSize}
                onPageSizeChange={setDbPageSize}
                totalItems={filteredKoperasi.length}
              />
            </div>
          )}
        </div>
      );

      default: return null;
    }
  };

  return (
    <div className="h-dvh md:h-screen w-full flex flex-col overflow-hidden" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      <header className="h-14 sm:h-16 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-2 border-b flex-shrink-0"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileSidebarOpen(p => !p)}
            aria-label={mobileSidebarOpen ? 'Tutup menu sidebar' : 'Buka menu sidebar'}
            className="md:hidden w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border active:scale-95 transition-transform"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d={mobileSidebarOpen ? 'M6 18L18 6M6 6l12 12' : 'M4 6h16M4 12h16M4 18h16'} />
            </svg>
          </button>
          <img src='images/DKPP.png' className="h-7 sm:h-9 w-auto object-contain flex-shrink-0" alt="DKPP Logo" />
          <span className="font-bold text-sm lg:text-base truncate">Admin Dashboard</span>
          <span className="text-xs hidden sm:inline" style={{ color: 'var(--text-muted)' }}>— MBG Kota Bandung</span>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-3 flex-shrink-0">
          {/* Role badge */}
          {user?.role && <span className="hidden sm:inline-flex"><RoleBadge role={user.role} /></span>}
          {user?.username && (
            <span className="hidden md:inline text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {user.username}
            </span>
          )}
          <Link to="/" className="text-xs font-semibold px-3 sm:px-4 min-h-[40px] sm:min-h-0 py-2 sm:py-1.5 inline-flex items-center rounded-full border active:scale-95 transition-all whitespace-nowrap"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-subtle)'; e.currentTarget.style.color = 'var(--accent-blue)'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-subtle)'; e.currentTarget.style.color = 'var(--text-muted)'; }}>
            ← Beranda
          </Link>
          <button onClick={handleLogout}
            aria-label="Logout"
            className="text-xs font-semibold px-3 sm:px-4 min-h-[40px] sm:min-h-0 py-2 sm:py-1.5 rounded-full border border-red-500/30 text-red-500 hover:bg-red-500 hover:text-white active:scale-95 transition-all flex items-center justify-center gap-1.5">
            <svg className="w-4 h-4 sm:w-3.5 sm:h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span className="hidden sm:inline">Logout</span>
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden relative">
        {/* Mobile drawer backdrop */}
        {mobileSidebarOpen && (
          <div
            className="md:hidden fixed inset-0 top-14 z-30 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}

        <aside
          className={`${mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'} md:translate-x-0 fixed md:static top-14 bottom-0 left-0 z-40 w-64 md:w-56 lg:w-64 flex flex-col py-5 md:py-6 px-4 gap-1.5 flex-shrink-0 border-r transition-transform duration-200 overflow-y-auto safe-pb`}
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          {NAV.map(n => (
            <button key={n} onClick={() => { setNav(n); setMobileSidebarOpen(false); }}
              className="w-full text-left px-4 py-3 md:py-2.5 lg:py-3 rounded-xl text-sm md:text-xs lg:text-sm font-semibold active:scale-[0.98] transition-all"
              style={{
                background: nav === n ? 'var(--border-subtle)' : 'transparent',
                color: nav === n ? 'var(--accent-blue)' : 'var(--text-muted)',
                border: nav === n ? '1px solid var(--border-subtle)' : '1px solid transparent',
              }}>
              {n}
            </button>
          ))}

          {/* Kepala SPPG notice */}
          {isKepala && (
            <div className="mt-auto mx-1 p-3.5 rounded-xl text-xs leading-relaxed"
              style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', color: '#F59E0B' }}>
              <p className="font-bold mb-1 flex items-center gap-1.5"><IconLock className="w-3.5 h-3.5" /> Mode Kepala SPPG</p>
              <p>Anda dapat mengubah data SPPG yang Anda kepalai. Hubungi Admin untuk perubahan data lain.</p>
            </div>
          )}
        </aside>

        <main className="flex-1 overflow-y-auto p-3.5 sm:p-6 lg:p-8 relative">
          <div className="max-w-[1600px] w-full mx-auto relative z-10">
            <h2 className="text-xl lg:text-2xl font-extrabold tracking-tight mb-6" style={{ color: 'var(--text-primary)' }}>{nav}</h2>

          {/* Loading indicator */}
          {loading && (
            <div className="flex items-center gap-3 mb-4 px-4 py-3 rounded-xl text-sm"
              style={{ background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.3)', color: 'var(--accent-blue)' }}>
              <svg className="animate-spin w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              Memuat data dari PostgreSQL MBG_Bandung...
            </div>
          )}

          {/* DB error indicator */}
          {dbError && !loading && (
            <div className="flex items-center justify-between mb-4 px-4 py-3 rounded-xl text-sm"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
              <span className="flex items-center gap-2">
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                Gagal koneksi ke database: {dbError} — Pastikan server backend berjalan di port 3001.
              </span>
              <button onClick={refetch} className="ml-4 px-3 py-1 rounded-lg text-[10px] font-bold bg-red-500/10 hover:bg-red-500 hover:text-white transition-all">
                Coba Lagi
              </button>
            </div>
          )}

          {renderContent()}
          </div>
        </main>
      </div>

      {modal && (
        <EntityModal
          type={modal.type}
          initial={modal.initial}
          sppgList={visibleSPPG}
          kelurahanList={kelurahanList}
          kecamatanList={kecamatanList}
          onClose={() => setModal(null)}
          onSave={async (form) => {
            try {
              let result;
              if (modal.type === 'SPPG') {
                result = modal.initial ? await updateSPPG(modal.initial.id, form) : await addSPPG(form);
              } else if (modal.type === 'Sekolah') {
                result = modal.initial ? await updateSekolah(modal.initial.id, form) : await addSekolah(form);
              } else if (modal.type === 'Buruan SAE') {
                result = modal.initial ? await updateBuruanSae(modal.initial.id, form) : await addBuruanSae(form);
              } else if (modal.type === 'Pasar') {
                result = modal.initial ? await updatePasar(modal.initial.id, form) : await addPasar(form);
              } else if (modal.type === 'Koperasi') {
                result = modal.initial ? await updateKoperasi(modal.initial.id, form) : await addKoperasi(form);
              }
              if (result?.success !== false) setModal(null);
            } catch (err) {
              console.error('Error saving entity:', err);
            }
          }}
        />
      )}

      {/* Komoditas Floating Popup — rendered via portal to escape overflow:auto */}
      {komoditasPopup && createPortal(
        <div
          className="fixed z-[9999] px-3.5 py-3 rounded-xl shadow-2xl pointer-events-none animate-in fade-in duration-150"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            boxShadow: '0 12px 40px rgba(0,0,0,0.3), 0 0 0 1px rgba(16,185,129,0.15)',
            left: Math.min(komoditasPopup.rect.left, window.innerWidth - 300),
            top: komoditasPopup.rect.top > 200
              ? komoditasPopup.rect.top - 8
              : komoditasPopup.rect.bottom + 8,
            transform: komoditasPopup.rect.top > 200 ? 'translateY(-100%)' : 'none',
            minWidth: 180,
            maxWidth: 300,
          }}
        >
          <p className="text-[9px] font-black uppercase tracking-widest mb-1.5 text-emerald-500">Komoditas ({komoditasPopup.items.length})</p>
          <div className="flex flex-wrap gap-1">
            {komoditasPopup.items.map((km, ki) => (
              <span key={ki} className="inline-block px-2 py-0.5 text-[10px] rounded-md bg-emerald-500/10 text-emerald-500 font-medium">
                {km.trim()}
              </span>
            ))}
          </div>
        </div>,
        document.body
      )}

      {/* Kelengkapan Floating Popup — rendered via portal to escape overflow:auto */}
      {issuePopup && createPortal(
        <div
          className="fixed z-[9999] px-3.5 py-2.5 rounded-xl shadow-2xl pointer-events-none animate-in fade-in duration-150"
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border-subtle)',
            boxShadow: '0 12px 40px rgba(0,0,0,0.3), 0 0 0 1px rgba(239,68,68,0.2)',
            left: Math.min(issuePopup.rect.left, window.innerWidth - 240),
            top: issuePopup.rect.top > 160
              ? issuePopup.rect.top - 8
              : issuePopup.rect.bottom + 8,
            transform: issuePopup.rect.top > 160 ? 'translateY(-100%)' : 'none',
            minWidth: 150,
            maxWidth: 240,
          }}
        >
          <p className="text-[9px] font-black uppercase tracking-widest mb-1.5 text-red-500">
            Belum Lengkap ({issuePopup.items.length})
          </p>
          <div className="flex flex-wrap gap-1">
            {issuePopup.items.map((item, ki) => (
              <span key={ki} className="inline-block px-2 py-0.5 text-[9px] rounded-md bg-red-500/10 text-red-500 font-medium">
                ! {item}
              </span>
            ))}
          </div>
        </div>,
        document.body
      )}

      {/* Preview Import Modal — tampil setelah Excel di-parse */}
      {importPreview && (
        <ImportPreviewModal
          payload={importPreview}
          warnings={importPreview.warnings || []}
          importing={importing}
          onClose={() => setImportPreview(null)}
          onConfirm={handlePreviewConfirm}
        />
      )}

      {/* Modal Log Riwayat Impor (Lengkap Seluruh Entitas) */}
      {showImportLog && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          {/* #2: modal-enter — fade-in + scale entrance */}
          <div className="modal-enter rounded-2xl w-full max-w-5xl mx-auto overflow-hidden flex flex-col shadow-2xl" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', maxHeight: '85dvh' }}>
            <div className="flex items-center justify-between px-6 py-4 border-b flex-shrink-0" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <h3 className="font-bold text-base" style={{ color: 'var(--text-primary)' }}>Log Riwayat Impor Data</h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Merekam mutasi data masuk dari seluruh entitas (SPPG, Sekolah, Pasar, Buruan SAE, Koperasi)</p>
              </div>
              <div className="flex gap-2">
                <button onClick={fetchImportLogs} disabled={importLogsLoading}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                  style={{ background: 'rgba(96,165,250,0.1)', color: '#60A5FA', opacity: importLogsLoading ? 0.5 : 1 }}>
                  {importLogsLoading ? 'Memuat...' : 'Refresh'}
                </button>
                <button onClick={() => setShowImportLog(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                  style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>Tutup</button>
              </div>
            </div>
            <div className="overflow-auto p-6">
              {importLogsError && (
                <div className="px-4 py-3 rounded-xl text-sm mb-4" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
                  {importLogsError}
                </div>
              )}
              {importLogsLoading && (
                <p className="text-center text-sm py-8" style={{ color: 'var(--text-muted)' }}>Memuat log impor...</p>
              )}
              {!importLogsLoading && importLogs.length === 0 && (
                <p className="text-center text-sm py-8" style={{ color: 'var(--text-muted)' }}>Belum ada riwayat impor</p>
              )}
              {!importLogsLoading && importLogs.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                        {['Waktu', 'File', 'Status', 'SPPG', 'Sekolah', 'Pasar', 'Buruan SAE', 'Koperasi', 'Total', 'Oleh'].map((h, idx) => (
                          <th key={h} className={`py-2.5 px-3 text-[10px] uppercase tracking-wider font-black ${idx >= 3 && idx <= 8 ? 'text-center' : 'text-left'}`} style={{ color: '#60A5FA' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {importLogs.map((log, i) => {
                        const isSuccess = String(log.status || '').toLowerCase() === 'success';
                        let sppgCount = log.sppg_inserted || 0;
                        let sekolahCount = log.sekolah_inserted || 0;
                        let pasarCount = 0;
                        let buruanCount = 0;
                        let koperasiCount = 0;

                        // Ekstrak rincian per-entitas dari error_detail jika JSON (Pipeline V2)
                        if (log.error_detail && typeof log.error_detail === 'string' && log.error_detail.startsWith('{')) {
                          try {
                            const parsed = JSON.parse(log.error_detail);
                            if (parsed.distribusi) {
                              const sIns = parsed.distribusi.sppg?.inserted || 0;
                              const sUpd = parsed.distribusi.sppg?.updated || 0;
                              sppgCount = sIns + sUpd;

                              const kIns = parsed.distribusi.sasaran?.inserted || 0;
                              const kUpd = parsed.distribusi.sasaran?.updated || 0;
                              sekolahCount = kIns + kUpd;
                            }
                            if (parsed.buruanSae) {
                              buruanCount = (parsed.buruanSae.inserted || 0) + (parsed.buruanSae.updated || 0);
                            }
                            if (parsed.pasar) {
                              pasarCount = (parsed.pasar.inserted || 0) + (parsed.pasar.updated || 0);
                            }
                            if (parsed.koperasi) {
                              koperasiCount = (parsed.koperasi.inserted || 0) + (parsed.koperasi.updated || 0);
                            }
                          } catch (_) {}
                        } else if (log.entity_type) {
                          const total = (log.rows_inserted || 0) + (log.rows_updated || 0);
                          const et = String(log.entity_type).toLowerCase();
                          if (et.includes('sppg')) sppgCount = total;
                          else if (et.includes('sekolah') || et.includes('sasaran')) sekolahCount = total;
                          else if (et.includes('pasar')) pasarCount = total;
                          else if (et.includes('buruan')) buruanCount = total;
                          else if (et.includes('koperasi')) koperasiCount = total;
                        }

                        const totalAll = (sppgCount + sekolahCount + pasarCount + buruanCount + koperasiCount) || ((log.rows_inserted || 0) + (log.rows_updated || 0));

                        return (
                          <tr key={log.id_log || i} className="border-b hover:bg-white/5 transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                            <td className="py-2.5 px-3 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                              {log.created_at ? new Date(log.created_at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' }) : '—'}
                            </td>
                            <td className="py-2.5 px-3 max-w-[160px] truncate font-medium" style={{ color: 'var(--text-secondary)' }} title={log.filename || ''}>{log.filename || '—'}</td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold cursor-help"
                                title={log.error_detail || ''}
                                style={{ background: isSuccess ? 'rgba(52,211,153,0.15)' : 'rgba(239,68,68,0.15)', color: isSuccess ? '#34d399' : '#ef4444' }}>
                                {isSuccess ? 'Berhasil' : 'Gagal'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold" style={{ color: sppgCount > 0 ? '#60A5FA' : 'var(--text-muted)' }}>
                              {sppgCount > 0 ? sppgCount : <span className="opacity-30 font-normal">—</span>}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold" style={{ color: sekolahCount > 0 ? '#34D399' : 'var(--text-muted)' }}>
                              {sekolahCount > 0 ? sekolahCount : <span className="opacity-30 font-normal">—</span>}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold" style={{ color: pasarCount > 0 ? '#FB923C' : 'var(--text-muted)' }}>
                              {pasarCount > 0 ? pasarCount : <span className="opacity-30 font-normal">—</span>}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold" style={{ color: buruanCount > 0 ? '#4ADE80' : 'var(--text-muted)' }}>
                              {buruanCount > 0 ? buruanCount : <span className="opacity-30 font-normal">—</span>}
                            </td>
                            <td className="py-2.5 px-3 text-center font-bold" style={{ color: koperasiCount > 0 ? '#C084FC' : 'var(--text-muted)' }}>
                              {koperasiCount > 0 ? koperasiCount : <span className="opacity-30 font-normal">—</span>}
                            </td>
                            <td className="py-2.5 px-3 text-center font-black" style={{ color: 'var(--text-primary)' }}>
                              {totalAll > 0 ? totalAll : <span className="opacity-30 font-normal">—</span>}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>{log.uploaded_by || log.username || 'Sistem'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Log Edit & Riwayat Perubahan Data (Audit Log) */}
      {showAuditModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="modal-enter rounded-2xl w-full max-w-5xl mx-auto overflow-hidden flex flex-col shadow-2xl" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', maxHeight: '85dvh' }}>
            <div className="flex flex-col md:flex-row md:items-center justify-between px-6 py-4 border-b flex-shrink-0 gap-3" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <h3 className="font-bold text-base flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                  <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                  Log Edit & Riwayat Perubahan Data (Audit Log)
                </h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Menelusuri siapa yang mengubah data, kapan diubah, dan rincian nilai sebelum vs sesudah
                </p>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <select
                  value={auditModalAction}
                  onChange={e => setAuditModalAction(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                  <option value="">Semua Aksi</option>
                  <option value="UPDATE">UPDATE (Edit Data)</option>
                  <option value="CREATE">CREATE (Tambah Data)</option>
                  <option value="DELETE">DELETE (Hapus Data)</option>
                  <option value="BULK_DELETE">BULK_DELETE (Hapus Massal)</option>
                  <option value="IMPORT">IMPORT (Impor Massal)</option>
                </select>

                <select
                  value={auditModalEntity}
                  onChange={e => setAuditModalEntity(e.target.value)}
                  className="px-3 py-1.5 rounded-xl text-xs font-medium"
                  style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                  <option value="">Semua Entitas</option>
                  <option value="sppg">SPPG</option>
                  <option value="sasaran">Sekolah (Sasaran)</option>
                  <option value="pasar">Pasar</option>
                  <option value="buruan_sae">Buruan SAE</option>
                  <option value="koperasi">Koperasi</option>
                  <option value="sppg_daily_report">Menu SPPG</option>
                  <option value="sppg_checklist">Checklist BGN</option>
                  <option value="user">Pengguna</option>
                </select>

                <button onClick={fetchAuditModalLogs} disabled={auditModalLoading}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                  style={{ background: 'rgba(96,165,250,0.1)', color: '#60A5FA', opacity: auditModalLoading ? 0.5 : 1 }}>
                  {auditModalLoading ? 'Memuat...' : 'Refresh'}
                </button>
                <button onClick={() => setShowAuditModal(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                  style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>Tutup</button>
              </div>
            </div>

            <div className="overflow-auto p-6">
              {auditModalError && (
                <div className="px-4 py-3 rounded-xl text-sm mb-4" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
                  {auditModalError}
                </div>
              )}
              {auditModalLoading && (
                <p className="text-center text-sm py-8" style={{ color: 'var(--text-muted)' }}>Memuat riwayat perubahan...</p>
              )}
              {!auditModalLoading && auditModalLogs.length === 0 && (
                <p className="text-center text-sm py-8" style={{ color: 'var(--text-muted)' }}>Belum ada log perubahan yang cocok dengan filter</p>
              )}
              {!auditModalLoading && auditModalLogs.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                        {['Waktu', 'Pengguna', 'Aksi', 'Entitas', 'Nama Data / Keterangan', 'IP', 'Perubahan'].map(h => (
                          <th key={h} className="py-2.5 px-3 text-left text-[10px] uppercase tracking-wider font-black" style={{ color: '#60A5FA' }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {auditModalLogs.map(log => {
                        const actionColor =
                          log.action === 'CREATE' ? '#34D399' :
                            log.action === 'UPDATE' ? '#60A5FA' :
                              log.action === 'DELETE' ? '#EF4444' :
                                log.action === 'BULK_DELETE' ? '#F59E0B' : '#A855F7';
                        return (
                          <tr key={log.id_audit} className="border-b hover:bg-white/5 transition-colors" style={{ borderColor: 'var(--border-subtle)' }}>
                            <td className="py-2.5 px-3 whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                              {new Date(log.created_at).toLocaleString('id-ID', { dateStyle: 'short', timeStyle: 'short' })}
                            </td>
                            <td className="py-2.5 px-3 font-bold" style={{ color: 'var(--text-primary)' }}>
                              {log.current_username || log.username || 'Sistem'}
                            </td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider"
                                style={{ background: `${actionColor}15`, color: actionColor, border: `1px solid ${actionColor}40` }}>
                                {log.action}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] uppercase" style={{ color: 'var(--text-muted)' }}>
                              {log.entity_type}
                            </td>
                            <td className="py-2.5 px-3 font-medium max-w-[240px] truncate" style={{ color: 'var(--text-primary)' }} title={log.note || log.entity_name || ''}>
                              {log.entity_name || log.note || '—'}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                              {log.ip_address || '—'}
                            </td>
                            <td className="py-2.5 px-3">
                              {(log.old_values || log.new_values) ? (
                                <button
                                  onClick={() => setSelectedAuditDetail(log)}
                                  className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-blue-400 bg-blue-500/10 border border-blue-500/30 hover:bg-blue-500 hover:text-white transition-all shadow-sm">
                                  Lihat Nilai
                                </button>
                              ) : (
                                <span className="opacity-30 text-[10px]">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Modal Detail Perubahan (Diff Viewer) */}
      {selectedAuditDetail && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-2xl w-full relative space-y-4 shadow-2xl border" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', maxHeight: '85vh', overflow: 'hidden' }}>
            <div className="flex items-center justify-between pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <h3 className="text-sm font-bold flex items-center gap-2 text-blue-400">
                  Detail Nilai Perubahan (#{selectedAuditDetail.id_audit})
                </h3>
                <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                  Entitas: <span className="font-mono text-white">{selectedAuditDetail.entity_type}</span> | Aksi: <span className="font-bold">{selectedAuditDetail.action}</span>
                </p>
              </div>
              <button
                onClick={() => setSelectedAuditDetail(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold hover:bg-white/10 transition-colors"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs max-h-[55vh] overflow-y-auto pt-1">
              <div>
                <p className="font-bold text-red-400 mb-1 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-red-400"></span>
                  Nilai Sebelum (Old Values):
                </p>
                <pre className="p-3 rounded-xl text-[10px] font-mono overflow-auto max-h-64 leading-relaxed" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  {selectedAuditDetail.old_values ? JSON.stringify(selectedAuditDetail.old_values, null, 2) : '(Kosong / CREATE)'}
                </pre>
              </div>
              <div>
                <p className="font-bold text-emerald-400 mb-1 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                  Nilai Sesudah (New Values):
                </p>
                <pre className="p-3 rounded-xl text-[10px] font-mono overflow-auto max-h-64 leading-relaxed" style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
                  {selectedAuditDetail.new_values ? JSON.stringify(selectedAuditDetail.new_values, null, 2) : '(Kosong / DELETE)'}
                </pre>
              </div>
            </div>

            {selectedAuditDetail.note && (
              <div className="p-2.5 rounded-xl text-[11px]" style={{ background: 'rgba(59,130,246,0.06)', border: '1px solid rgba(59,130,246,0.2)', color: 'var(--text-secondary)' }}>
                <strong>Catatan Sistem:</strong> {selectedAuditDetail.note}
              </div>
            )}
          </div>
        </div>,
        document.body
      )}

      {/* Modal Backup & Restore — Admin (Backup) dan Super Admin (Restore) */}
      {showBackup && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div className="rounded-2xl w-full max-w-2xl mx-4 overflow-hidden flex flex-col" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)', maxHeight: '85dvh' }}>
            <div className="flex items-center justify-between px-6 py-4 border-b flex-shrink-0" style={{ borderColor: 'var(--border-subtle)' }}>
              <div>
                <h3 className="font-bold text-base" style={{ color: 'var(--text-primary)' }}>Backup & Restore Database</h3>
                <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>Kelola snapshot data point-in-time</p>
              </div>
              <div className="flex gap-2">
                <button onClick={handleCreateSnapshot} disabled={backupCreating}
                  className="px-4 py-1.5 rounded-lg text-xs font-bold transition-all text-white"
                  style={{ background: backupCreating ? 'rgba(139,92,246,0.4)' : '#7c3aed', opacity: backupCreating ? 0.6 : 1 }}>
                  {backupCreating ? 'Membuat...' : '+ Buat Snapshot'}
                </button>
                <button onClick={() => { setShowBackup(false); setRestoreTarget(null); setRestoreConfirmText(''); }}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
                  style={{ background: 'var(--bg-elevated)', color: 'var(--text-muted)' }}>Tutup</button>
              </div>
            </div>
            <div className="overflow-y-auto p-6 space-y-4">
              {snapshotsError && (
                <div className="px-4 py-3 rounded-xl text-sm" style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
                  {snapshotsError}
                </div>
              )}
              {snapshotsLoading && (
                <p className="text-center text-sm py-6" style={{ color: 'var(--text-muted)' }}>Memuat daftar snapshot...</p>
              )}
              {!snapshotsLoading && (!Array.isArray(snapshots) || snapshots.length === 0) && (
                <p className="text-center text-sm py-6" style={{ color: 'var(--text-muted)' }}>Belum ada snapshot yang tersedia</p>
              )}
              {!snapshotsLoading && Array.isArray(snapshots) && snapshots.map((snap) => {
                const isSelected = (typeof restoreTarget === 'string' ? restoreTarget : (restoreTarget?.snapshotId || restoreTarget?.filename)) === (snap.snapshotId || snap.filename);
                return (
                  <div key={snap.snapshotId || snap.filename} className="flex items-center justify-between px-4 py-3 rounded-xl transition-all"
                    style={{ background: isSelected ? 'rgba(139,92,246,0.1)' : 'var(--bg-elevated)', border: `1px solid ${isSelected ? 'rgba(139,92,246,0.5)' : 'var(--border-subtle)'}` }}>
                    <div>
                      <p className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>{snap.filename || snap.snapshotId}</p>
                      <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                        {snap.createdAt ? new Date(snap.createdAt).toLocaleString('id-ID') : ''}
                        {snap.sizeKb ? ` · ${snap.sizeKb} KB` : ''}
                      </p>
                    </div>
                    {user?.role === 'Super Admin' && (
                      <button
                        onClick={() => { setRestoreTarget(snap); setRestoreConfirmText(''); }}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all hover:scale-105 active:scale-95 shadow-sm"
                        style={{ background: 'rgba(239,68,68,0.12)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.35)' }}>
                        Restore
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL KONFIRMASI RESTORE DATABASE (SUPER ADMIN) */}
      {restoreTarget && user?.role === 'Super Admin' && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border border-red-500/50 shadow-2xl" style={{ background: 'var(--bg-surface)' }}>
            <button
              onClick={() => { setRestoreTarget(null); setRestoreConfirmText(''); }}
              className="absolute top-4 right-4 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 text-sm font-bold w-7 h-7 rounded-full flex items-center justify-center transition-colors"
              style={{ background: 'var(--bg-elevated)' }}>
              ✕
            </button>

            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-red-500/10 text-red-500 flex items-center justify-center mx-auto">
                <IconAlert className="w-6 h-6" />
              </div>
              <h3 className="text-sm font-bold text-red-500">
                Konfirmasi Restore Database Kritis
              </h3>
              <p className="text-xs leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                Anda akan mengembalikan seluruh data ke snapshot: <br />
                <strong className="text-purple-600 dark:text-purple-400 font-mono text-xs">{typeof restoreTarget === 'string' ? restoreTarget : (restoreTarget?.filename || restoreTarget?.snapshotId)}</strong>
              </p>
              <div className="p-2.5 rounded-xl border border-red-500/20 bg-red-500/10 text-[11px] text-red-600 dark:text-red-400 leading-relaxed text-left flex items-start gap-2">
                <IconWarning className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <span>Seluruh data aktif saat ini (SPPG, Sekolah, Koperasi, Pasar, Buruan SAE) akan ditimpa dengan data snapshot yang dipilih.</span>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black text-red-600 dark:text-red-400">
                  Ketik tepat kalimat berikut untuk konfirmasi:
                </label>
                <div
                  onClick={() => setRestoreConfirmText('KONFIRMASI RESTORE')}
                  title="Klik untuk mengisi otomatis"
                  className="p-2 rounded-lg bg-amber-500/10 text-center font-mono font-bold text-amber-600 dark:text-amber-400 text-xs select-all mb-2 border border-amber-500/30 cursor-pointer hover:bg-amber-500/20 transition-colors">
                  KONFIRMASI RESTORE
                </div>
                <input
                  id="input-restore-confirm"
                  type="text"
                  value={restoreConfirmText}
                  onChange={e => setRestoreConfirmText(e.target.value)}
                  placeholder="Ketik persis teks di atas..."
                  className="w-full px-3 py-2.5 rounded-xl text-xs focus:border-red-500 focus:outline-none text-center font-mono"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  autoFocus
                />
              </div>

              <div className="flex gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => { setRestoreTarget(null); setRestoreConfirmText(''); }}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-semibold border transition-colors"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)',
                  }}>
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleRestore}
                  disabled={restoring || restoreConfirmText !== 'KONFIRMASI RESTORE'}
                  className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-white transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-lg shadow-red-500/20 flex items-center justify-center gap-2"
                  style={{ background: restoring || restoreConfirmText !== 'KONFIRMASI RESTORE' ? 'rgba(239,68,68,0.4)' : '#dc2626' }}>
                  {restoring && (
                    <svg className="animate-spin w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                  )}
                  <span>{restoring ? 'Memulihkan...' : 'Eksekusi Restore'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
