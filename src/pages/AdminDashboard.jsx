import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, ScatterChart, Scatter, Cell,
} from 'recharts';
import { useDataWarehouse } from '../context/DataWarehouse';
import { useAuth } from '../context/AuthContext';
import MapSection from '../components/MapSection';
import RBACGuard, { ReadOnlyBadge } from '../components/RBACGuard';
import BuruanSaePage from './BuruanSaePage';
import StatusTablePage from './StatusTablePage';
// [POIN 5] Error boundary untuk menangkap crash di Map dan komponen lain
import ErrorBoundary from '../components/ErrorBoundary';

const TT = {
  contentStyle: { background: 'var(--bg-surface, #FFFFFF)', border: '1px solid var(--border-subtle)', borderRadius: 12, fontSize: 11, color: 'var(--text-primary)' },
  labelStyle: { color: 'var(--accent-blue)' }, itemStyle: { color: 'var(--text-primary)' },
};

// ── Validation Helpers ──────────────────────────────────────────────────────
function validateSPPG(form) {
  const errors = {};
  if (!form.nama?.trim()) errors.nama = 'Nama SPPG wajib diisi';
  if (!form.alamat?.trim()) errors.alamat = 'Alamat wajib diisi';
  const lat = parseFloat(form.lat);
  const lng = parseFloat(form.lng);
  if (form.lat && (isNaN(lat) || lat < -90 || lat > 90)) errors.lat = 'Latitude tidak valid (-90 s/d 90)';
  if (form.lng && (isNaN(lng) || lng < -180 || lng > 180)) errors.lng = 'Longitude tidak valid (-180 s/d 180)';
  // Bandung bounding box warning (not blocking)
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

// ── Add/Edit Modal with inline validation ───────────────────────────────────
function EntityModal({ type, sppgList, initial, onClose, onSave }) {
  const [form, setForm] = useState(initial || {
    nama: '', alamat: '', kecamatan: '', lat: '', lng: '',
    namaSPPG: '', jumlahSiswa: '', kapasitas: '', namaKa: '',
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [fieldWarnings, setFieldWarnings] = useState({});
  const [saving, setSaving] = useState(false);
  const set = (k, v) => {
    setForm(p => ({ ...p, [k]: v }));
    // Clear field error on change
    if (fieldErrors[k]) setFieldErrors(p => { const n = { ...p }; delete n[k]; return n; });
  };

  const fields = type === 'SPPG'
    ? ['nama', 'namaKa', 'kecamatan', 'alamat', 'lat', 'lng', 'kapasitas']
    : ['nama', 'alamat', 'lat', 'lng', 'jumlahSiswa'];

  const handleSave = async () => {
    const validation = type === 'SPPG' ? validateSPPG(form) : validateSekolah(form);
    setFieldErrors(validation.errors);
    setFieldWarnings(validation.warnings);
    if (!validation.valid) return;

    setSaving(true);
    await onSave(form);
    setSaving(false);
  };

  const fieldLabels = {
    nama: 'Nama', namaKa: 'Nama Ka', kecamatan: 'Kecamatan', alamat: 'Alamat',
    lat: 'Latitude', lng: 'Longitude', kapasitas: 'Kapasitas', jumlahSiswa: 'Jumlah Siswa',
  };

  return (
    <div className="fixed inset-0 z-[999] flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl p-8 shadow-2xl" style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}>
        <h2 className="text-lg font-bold mb-6" style={{ color: 'var(--text-primary)' }}>
          {initial ? 'Edit' : 'Tambah'} {type}
        </h2>

        {fields.map(k => (
          <div key={k} className="mb-4">
            <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>
              {fieldLabels[k] || k}
            </label>
            <input value={form[k] || ''} onChange={e => set(k, e.target.value)}
              className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none transition-all"
              style={{
                background: 'var(--bg-elevated)',
                border: `1px solid ${fieldErrors[k] ? '#ef4444' : 'var(--border-subtle)'}`,
                color: 'var(--text-primary)',
              }} />
            {fieldErrors[k] && (
              <p className="text-[10px] mt-1 font-bold" style={{ color: '#ef4444' }}>{fieldErrors[k]}</p>
            )}
          </div>
        ))}

        {/* Dropdown for SPPG selection (Sekolah only) */}
        {type === 'Sekolah' && (
          <div className="mb-4">
            <label className="block text-[10px] uppercase tracking-widest mb-1 font-black" style={{ color: 'var(--text-muted)' }}>SPPG Pengirim</label>
            <input
              list="sppg-list"
              value={form.namaSPPG || ''}
              onChange={e => set('namaSPPG', e.target.value)}
              placeholder="Cari atau pilih SPPG..."
              className="w-full px-4 py-2.5 text-sm rounded-xl focus:outline-none"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <datalist id="sppg-list">
              {sppgList.map(s => <option key={s.id} value={s.nama}>{s.nama}</option>)}
            </datalist>
          </div>
        )}

        {/* Coordinate warning */}
        {fieldWarnings.coordinates && (
          <div className="flex items-center gap-2 px-3 py-2 rounded-xl text-[10px] mb-4"
            style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.3)', color: '#F59E0B' }}>
            <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-2.5L13.732 4.5c-.77-.833-2.694-.833-3.464 0L3.34 16.5c-.77.833.192 2.5 1.732 2.5z"/>
            </svg>
            <span className="font-semibold">{fieldWarnings.coordinates}</span>
          </div>
        )}

        <div className="flex gap-3 mt-6">
          <button onClick={handleSave} disabled={saving}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold transition-all text-white flex items-center justify-center gap-2"
            style={{ background: 'var(--accent-blue)', opacity: saving ? 0.7 : 1 }}>
            {saving && (
              <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
              </svg>
            )}
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
          <button onClick={onClose}
            className="flex-1 py-2.5 rounded-xl text-sm font-bold"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-secondary)' }}>
            Batal
          </button>
        </div>
      </div>
    </div>
  );
}

// ── KPI Card ───────────────────────────────────────────────────────────────
const KCard = ({ label, value, desc, color = 'var(--accent-blue)' }) => (
  <div className="glass-card rounded-2xl p-5" title={desc}>
    <p className="text-[9px] font-black uppercase tracking-widest mb-1" style={{ color: 'var(--text-muted)' }}>{label}</p>
    <p className="text-2xl font-bold" style={{ color }}>{value}</p>
    {desc && <p className="text-[11px] mt-2 opacity-80" style={{ color: 'var(--text-muted)' }}>{desc}</p>}
  </div>
);

// ── Role Badge ─────────────────────────────────────────────────────────────
const RoleBadge = ({ role }) => {
  const colors = {
    'Admin':       { bg: 'rgba(96,165,250,0.15)', text: '#60A5FA', border: 'rgba(96,165,250,0.4)' },
    'Super Admin': { bg: 'rgba(168,85,247,0.15)', text: '#A855F7', border: 'rgba(168,85,247,0.4)' },
    'Editor':      { bg: 'rgba(52,211,153,0.15)', text: '#34D399', border: 'rgba(52,211,153,0.4)' },
    'Kepala SPPG': { bg: 'rgba(245,158,11,0.15)', text: '#F59E0B', border: 'rgba(245,158,11,0.4)' },
  };
  const c = colors[role] || colors['Admin'];
  return (
    <span className="px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider"
      style={{ background: c.bg, color: c.text, border: `1px solid ${c.border}` }}>
      {role}
    </span>
  );
};

// ─────────────────────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const {
    sppgData, sekolahData, relationsData, metrikSPPG, outlierData, kpis,
    sppgBebanMap, getSPPGSisaKapasitas, loading, dbError, refetch,
    addSPPG, updateSPPG, deleteSPPG, addSekolah, updateSekolah, deleteSekolah,
    importExcelToDb, exportToExcel, exporting,
  } = useDataWarehouse();

  const { logout, user, can, isAdmin, isKepala } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  // ── Build nav based on role ───────────────────────────────────────────────
  // Kepala SPPG: hanya dapat akses Dashboard, Peta, Status Data, Buruan SAE, dan Database (terbatas)
  const NAV = useMemo(() => {
    if (isKepala) {
      return ['Dashboard', 'Peta Admin', 'Status Data', 'Buruan SAE', 'Database'];
    }
    const base = ['Dashboard', 'Peta Admin', 'Buruan SAE', 'Status Data', 'Kapasitas SPPG', 'Outlier', 'Indeks Macet'];
    if (can('create') || can('update') || can('delete')) {
      base.push('Database');
    }
    return base;
  }, [can, isKepala]);

  const [importing, setImporting] = useState(false);

  const importData = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    e.target.value = null;
    setImporting(true);
    try {
      const result = await importExcelToDb(file);
      // Toast notification is handled by DataWarehouse
    } catch (err) {
      // Toast notification is handled by DataWarehouse
    } finally {
      setImporting(false);
    }
  };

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
    const nameLower     = (user.nama     || '').toLowerCase();
    const byName = sppgData.filter(s => {
      const ka = (s.namaKa || '').toLowerCase();
      return (
        (usernameLower && ka.includes(usernameLower)) ||
        (nameLower     && ka.includes(nameLower))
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
    const nameLower     = (user.nama     || '').toLowerCase();
    return !sppgData.some(s => {
      const ka = (s.namaKa || '').toLowerCase();
      return (
        (usernameLower && ka.includes(usernameLower)) ||
        (nameLower     && ka.includes(nameLower))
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

  const [nav, setNav] = useState('Dashboard');
  const [modal, setModal] = useState(null);

  // Database search + pagination
  const PAGE_SIZE = 20;
  const [dbSearchSPPG, setDbSearchSPPG] = useState('');
  const [dbSearchSek, setDbSearchSek] = useState('');
  const [dbPageSPPG, setDbPageSPPG] = useState(0);
  const [dbPageSek, setDbPageSek] = useState(0);
  const [capPage, setCapPage] = useState(0);
  const [outPage, setOutPage] = useState(0);

  const filteredSPPG = useMemo(() => {
    const q = dbSearchSPPG.toLowerCase();
    const src = isKepala ? visibleSPPG : sppgData;
    return q ? src.filter(s => s.nama.toLowerCase().includes(q) || (s.kecamatan || '').toLowerCase().includes(q)) : src;
  }, [isKepala, visibleSPPG, sppgData, dbSearchSPPG]);

  const filteredSek = useMemo(() => {
    const q = dbSearchSek.toLowerCase();
    const src = isKepala ? visibleSekolah : sekolahData;
    return q ? src.filter(s => s.nama.toLowerCase().includes(q) || (s.namaSPPG || '').toLowerCase().includes(q)) : src;
  }, [isKepala, visibleSekolah, sekolahData, dbSearchSek]);

  const totalPagesSPPG = Math.ceil(filteredSPPG.length / PAGE_SIZE);
  const totalPagesSek = Math.ceil(filteredSek.length / PAGE_SIZE);
  const pageSPPGData = filteredSPPG.slice(dbPageSPPG * PAGE_SIZE, (dbPageSPPG + 1) * PAGE_SIZE);
  const pageSekData = filteredSek.slice(dbPageSek * PAGE_SIZE, (dbPageSek + 1) * PAGE_SIZE);

  const totalPagesCap = Math.ceil(metrikSPPG.length / PAGE_SIZE);
  const pageCapData = metrikSPPG.slice(capPage * PAGE_SIZE, (capPage + 1) * PAGE_SIZE);

  const totalPagesOut = Math.ceil(outlierData.length / PAGE_SIZE);
  const pageOutData = outlierData.slice(outPage * PAGE_SIZE, (outPage + 1) * PAGE_SIZE);

  // Chart data
  const bebanChart = useMemo(() =>
    Object.entries(kpis.sppgLoad || {})
      .map(([n, s]) => ({ nama: n.replace('SPPG Kota Bandung ', '').replace('Kecamatan ', 'Kec. ').substring(0, 20), siswa: s }))
      .sort((a, b) => b.siswa - a.siswa).slice(0, 15),
    [kpis]);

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

  // ── Pagination component ──────────────────────────────────────────────────
  const Pagination = ({ current, total, onSet, color = 'var(--accent-blue)' }) => {
    if (total <= 1) return null;
    return (
      <div className="flex items-center justify-between mt-4">
        <p className="text-[10px]" style={{ color: 'var(--text-muted)' }}>Hal {current + 1} / {total}</p>
        <div className="flex gap-1">
          <button disabled={current === 0} onClick={() => onSet(p => p - 1)}
            className="px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-30"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>‹</button>
          {Array.from({ length: Math.min(total, 7) }, (_, i) => {
            const pg = current < 4 ? i : current - 3 + i;
            if (pg >= total) return null;
            return <button key={pg} onClick={() => onSet(pg)}
              className="px-2.5 py-1 rounded-lg text-[10px] font-bold"
              style={{ background: pg === current ? color : 'var(--bg-elevated)', color: pg === current ? '#FFFFFF' : 'var(--text-primary)' }}>{pg + 1}</button>;
          })}
          <button disabled={current >= total - 1} onClick={() => onSet(p => p + 1)}
            className="px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-30"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>›</button>
        </div>
      </div>
    );
  };

  const renderContent = () => {
    switch (nav) {

      case 'Dashboard': return (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {/* [POIN 5] Null guard pada KPI values */}
            <KCard label="Total SPPG" value={kpis.totalSPPG ?? '—'} desc="Jumlah Sentra Pelayanan Pangan Gizi" />
            <KCard label="Total Sekolah" value={kpis.totalSekolah ?? '—'} color="#60A5FA" desc="Jumlah total sekolah penerima manfaat" />
            <KCard label="Total Porsi/Hari" value={kpis.totalPorsi != null ? kpis.totalPorsi.toLocaleString('id-ID') : '—'} color="#34D399" desc="Total porsi makanan per hari" />
            <KCard label="Sekolah Outlier" value={kpis.totalOutlier ?? '—'} color="#F59E0B" desc="Sekolah dengan jarak jauh dari SPPG" />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="glass-card rounded-2xl p-6">
              <h3 className="text-sm font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Top 15 SPPG — Beban Siswa</h3>
              <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>Menampilkan 15 SPPG dengan beban siswa (porsi) tertinggi untuk memantau kapasitas layanan.</p>
              <ResponsiveContainer width="100%" height={260}>
                <BarChart data={bebanChart} layout="vertical" margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis type="number" tick={{ fill: '#9ca3af', fontSize: 10 }} />
                  <YAxis type="category" dataKey="nama" tick={{ fill: '#9ca3af', fontSize: 9 }} width={125} />
                  <Tooltip {...TT} />
                  <Bar dataKey="siswa" radius={[0, 6, 6, 0]}>
                    {bebanChart.map((_, i) => <Cell key={i} fill={`hsl(${40 + i * 5},80%,55%)`} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
            <div className="glass-card rounded-2xl p-6">
              <h3 className="text-sm font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Efisiensi vs Jarak Optimal</h3>
              <p className="text-xs mb-4" style={{ color: 'var(--text-muted)' }}>Menganalisis korelasi antara efisiensi distribusi dengan jarak rute yang ditempuh oleh SPPG.</p>
              <ResponsiveContainer width="100%" height={260}>
                <ScatterChart margin={{ left: 10, right: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(7,30,73,0.05)" />
                  <XAxis dataKey="jarak" type="number" name="Jarak (km)" tick={{ fill: '#9ca3af', fontSize: 10 }} domain={['auto', 'auto']} />
                  <YAxis dataKey="efisiensi" type="number" name="Efisiensi" tick={{ fill: '#9ca3af', fontSize: 10 }} domain={['auto', 'auto']} />
                  <Tooltip {...TT} cursor={{ strokeDasharray: '3 3' }} />
                  <Scatter data={efisChart} fill="var(--accent-blue)" opacity={0.75} />
                </ScatterChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="glass-card rounded-2xl p-6 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            {[
              ['Avg Jarak (km)', kpis.avgJarakKm?.toFixed(2)],
              ['Threshold Outlier', `${kpis.outlierThreshold?.toFixed(2)} km`],
              ['Avg Indeks Macet', kpis.avgIndeksMacet?.toFixed(3)],
              ['Relasi Aktif', kpis.activeRelasi],
            ].map(([l, v]) => (
              <div key={l}>
                <p className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{v}</p>
                <p className="text-[10px] mt-1" style={{ color: 'var(--text-muted)' }}>{l}</p>
              </div>
            ))}
          </div>
        </div>
      );

      // [POIN 5] Peta Admin — wrap dengan ErrorBoundary + tinggi responsif
      case 'Peta Admin': return (
        <div style={{ height: 'calc(100vh - 240px)', minHeight: '480px' }}
          className="rounded-2xl overflow-hidden">
          <ErrorBoundary label="Peta Interaktif">
            <MapSection isAdmin />
          </ErrorBoundary>
        </div>
      );

      case 'Buruan SAE': return <BuruanSaePage />;

      case 'Status Data': return <StatusTablePage />;

      case 'Kapasitas SPPG': return (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 overflow-auto">
            <h3 className="text-sm font-bold mb-2" style={{ color: 'var(--text-primary)' }}>Beban & Kapasitas per SPPG</h3>
            <p className="text-xs mb-4 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Halaman ini menampilkan detail beban (jumlah porsi siswa) yang ditanggung setiap SPPG. Kolom <strong>Jarak Opt.</strong> menunjukkan jarak rata-rata ke sekolah sasaran, <strong>Skor Distribusi</strong> merepresentasikan tingkat kesulitan operasional logistik, dan <strong>Kepadatan Lalu Lintas</strong> adalah indeks kerawanan macet (1-5) di sekitar rute distribusi SPPG.
            </p>
            <table className="w-full text-sm">
              <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                {['SPPG', 'Kecamatan', 'Beban Siswa', 'Jarak Opt. (km)', 'Skor Distribusi', 'Kepadatan Lalu Lintas'].map(h => (
                  <th key={h} className="py-3 px-3 text-left text-[11px] uppercase tracking-wider font-black" style={{ color: 'var(--accent-blue)' }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {pageCapData.map((m, i) => {
                  const beban = sppgBebanMap[m.namaSPPG] || 0;
                  return (
                    <tr key={i} className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                      <td className="py-3 px-3 max-w-[180px] truncate font-medium" style={{ color: 'var(--text-secondary)' }}>{m.namaSPPG.replace('SPPG Kota Bandung ', '')}</td>
                      <td className="py-3 px-3" style={{ color: 'var(--text-muted)' }}>{m.namaSPPG.split(' ')[3] || ''}</td>
                      <td className="py-3 px-3 font-bold" style={{ color: 'var(--accent-blue)' }}>{beban.toLocaleString('id-ID')}</td>
                      <td className="py-3 px-3" style={{ color: 'var(--text-muted)' }}>{m.jarakOptimalKm.toFixed(2)}</td>
                      <td className="py-3 px-3" style={{ color: 'var(--text-muted)' }}>{m.efisiensiDistribusi.toFixed(2)}</td>
                      <td className="py-3 px-3">
                        <span className={`px-3 py-1 rounded-full text-[10px] font-black ${m.indeksMacet >= 4 ? 'bg-red-500 text-white' : m.indeksMacet >= 3 ? 'bg-amber-500 text-white' : 'bg-green-600 text-white'}`}>
                          {m.indeksMacet.toFixed(2)}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination current={capPage} total={totalPagesCap} onSet={setCapPage} />
          </div>
        </div>
      );

      case 'Outlier': return (
        <div className="space-y-6">
          <div className="grid grid-cols-3 gap-4">
            <KCard label="Total Outlier" value={outlierData.length} color="#F59E0B" desc="Jumlah sekolah dengan jarak jauh" />
            <KCard label="Threshold" value={`${kpis.outlierThreshold?.toFixed(2)} km`} color="var(--text-primary)" desc="Batas jarak outlier" />
            <KCard label="Avg Jarak" value={`${kpis.avgJarakKm?.toFixed(2)} km`} desc="Rata-rata jarak keseluruhan" />
          </div>
          <div className="glass-card rounded-2xl p-6 overflow-auto">
            <h3 className="text-sm font-bold mb-2" style={{ color: '#F59E0B' }}>Sekolah Outlier (Jarak &gt; Threshold)</h3>
            <p className="text-xs mb-4 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Daftar sekolah yang berlokasi di luar batas jarak ideal dari SPPG pengirim (Threshold: {kpis.outlierThreshold?.toFixed(2)} km). Data ini berguna untuk mengevaluasi apakah SPPG perlu dipindahkan atau didirikan pos distribusi transit baru.
            </p>
            <table className="w-full text-sm">
              <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                {['No', 'Sekolah', 'SPPG', 'Kecamatan', 'Jarak (km)', 'Waktu (mnt)', 'Siswa'].map(h => (
                  <th key={h} className="py-3 px-3 text-left text-[11px] uppercase tracking-wider font-black" style={{ color: '#F59E0B' }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {pageOutData.sort((a, b) => b.jarakRuteKm - a.jarakRuteKm).map((o, i) => (
                  <tr key={i} className="border-b hover:bg-amber-500/5" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-3 px-3" style={{ color: 'var(--text-muted)' }}>{i + 1}</td>
                    <td className="py-3 px-3 max-w-[150px] truncate font-medium" style={{ color: 'var(--text-secondary)' }}>{o.namaSekolah}</td>
                    <td className="py-3 px-3 max-w-[140px] truncate" style={{ color: 'var(--text-muted)' }}>{o.namaSPPG.replace('SPPG Kota Bandung ', '')}</td>
                    <td className="py-3 px-3" style={{ color: 'var(--text-muted)' }}>{o.kecamatan}</td>
                    <td className="py-3 px-3 font-bold" style={{ color: '#F59E0B' }}>{o.jarakRuteKm.toFixed(2)}</td>
                    <td className="py-3 px-3" style={{ color: 'var(--text-muted)' }}>{o.estimasiMenit > 0 ? o.estimasiMenit.toFixed(1) : '—'}</td>
                    <td className="py-3 px-3 font-bold" style={{ color: 'var(--text-muted)' }}>{o.jumlahSiswa}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination current={outPage} total={totalPagesOut} onSet={setOutPage} color="#F59E0B" />
          </div>
        </div>
      );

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

      case 'Database': return (
        <div className="space-y-6">

          {/* Banner peringatan jika Kepala SPPG belum terhubung ke SPPG di database */}
          {isKepala && kepalaNotLinked && (
            <div className="flex items-start gap-3 px-4 py-3 rounded-xl text-sm"
              style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.35)', color: '#F59E0B' }}>
              <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/>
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
              <button onClick={() => setModal({ type: 'SPPG' })}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02]" style={{ background: 'var(--accent-blue)' }}>
                + Tambah SPPG
              </button>
              <button onClick={() => setModal({ type: 'Sekolah' })}
                className="px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-lg transition-transform hover:scale-[1.02]" style={{ background: 'var(--accent-green)' }}>
                + Tambah Sekolah
              </button>
            </RBACGuard>

            {/* Export — allowed for all logged-in users */}
            <RBACGuard requires="export">
              <button onClick={exportToExcel} disabled={exporting}
                className="px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 transition-all"
                style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)', opacity: exporting ? 0.6 : 1 }}>
                {exporting ? (
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
                  </svg>
                ) : (
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                )}
                {exporting ? 'Mengunduh...' : 'Export XLSX'}
              </button>
            </RBACGuard>

            {/* Import — guarded */}
            <RBACGuard requires="import">
              <label className={`px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer transition-opacity ${importing ? 'opacity-50 cursor-wait' : ''}`}
                style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
                {importing ? (
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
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
          </div>

          {/* SPPG table */}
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
            <table className="w-full text-sm">
              <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                {['Nama SPPG', 'Kecamatan', 'Beban Siswa', 'Koordinat', ...(can('update') || can('delete') ? ['Aksi'] : [])].map(h => (
                  <th key={h} className="py-3 px-3 text-left text-[11px] uppercase tracking-wider font-black" style={{ color: 'var(--accent-blue)' }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {pageSPPGData.map((s, i) => (
                  <tr key={s.id} className="border-b hover:bg-black/5" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-3 px-3 max-w-[210px] truncate font-medium" style={{ color: 'var(--text-secondary)' }}>{s.nama}</td>
                    <td className="py-3 px-3" style={{ color: 'var(--text-muted)' }}>{s.kecamatan}</td>
                    <td className="py-3 px-3 font-bold" style={{ color: 'var(--accent-blue)' }}>{(sppgBebanMap[s.nama] || 0).toLocaleString('id-ID')}</td>
                    <td className="py-3 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>{s.lat?.toFixed(4)}, {s.lng?.toFixed(4)}</td>
                    {(can('update') || can('delete')) && (
                      <td className="py-3 px-3">
                        <div className="flex gap-2">
                          <RBACGuard requires="update">
                            <button onClick={() => setModal({ type: 'SPPG', initial: s })} className="px-3 py-1.5 rounded-lg text-[10px] font-bold bg-blue-500/10 text-blue-500 hover:bg-blue-500 hover:text-white transition-all">Edit</button>
                          </RBACGuard>
                          <RBACGuard requires="delete">
                            <button onClick={() => { if(confirm(`Hapus SPPG "${s.nama}"?`)) deleteSPPG(s.id); }} className="px-3 py-1.5 rounded-lg text-[10px] font-bold bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all">Hapus</button>
                          </RBACGuard>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination current={dbPageSPPG} total={totalPagesSPPG} onSet={setDbPageSPPG} />
          </div>

          {/* Sekolah table */}
          <div className="glass-card rounded-2xl p-6 overflow-auto">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
              <h3 className="text-sm font-bold text-blue-400">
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
            <table className="w-full text-sm">
              <thead><tr className="border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                {['Nama Sekolah', 'SPPG Pengirim', 'Siswa', 'Koordinat', ...(can('update') || can('delete') ? ['Aksi'] : [])].map(h => (
                  <th key={h} className="py-3 px-3 text-left text-[11px] uppercase tracking-wider font-black" style={{ color: 'var(--accent-green)' }}>{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {pageSekData.map((s, i) => (
                  <tr key={s.id} className="border-b hover:bg-black/5" style={{ borderColor: 'var(--border-subtle)' }}>
                    <td className="py-3 px-3 max-w-[200px] truncate font-medium" style={{ color: 'var(--text-secondary)' }}>{s.nama}</td>
                    <td className="py-3 px-3 max-w-[170px] truncate" style={{ color: 'var(--text-muted)' }}>{(s.namaSPPG || '').replace('SPPG Kota Bandung ', '')}</td>
                    <td className="py-3 px-3 font-bold" style={{ color: 'var(--text-muted)' }}>{s.jumlahSiswa || '—'}</td>
                    <td className="py-3 px-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>{s.lat?.toFixed(4)}, {s.lng?.toFixed(4)}</td>
                    {(can('update') || can('delete')) && (
                      <td className="py-3 px-3">
                        <div className="flex gap-2">
                          <RBACGuard requires="update">
                            <button onClick={() => setModal({ type: 'Sekolah', initial: s })} className="px-3 py-1.5 rounded-lg text-[10px] font-bold bg-green-500/10 text-green-600 hover:bg-green-500 hover:text-white transition-all">Edit</button>
                          </RBACGuard>
                          <RBACGuard requires="delete">
                            <button onClick={() => { if(confirm(`Hapus sekolah "${s.nama}"?`)) deleteSekolah(s.id); }} className="px-3 py-1.5 rounded-lg text-[10px] font-bold bg-red-500/10 text-red-500 hover:bg-red-500 hover:text-white transition-all">Hapus</button>
                          </RBACGuard>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination current={dbPageSek} total={totalPagesSek} onSet={setDbPageSek} color="#60A5FA" />
          </div>
        </div>
      );

      default: return null;
    }
  };

  return (
    <div className="h-screen w-full flex flex-col overflow-hidden" style={{ background: 'var(--bg-base)', color: 'var(--text-primary)' }}>
      <header className="h-16 px-8 flex items-center justify-between border-b flex-shrink-0"
        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
        <div className="flex items-center gap-3">
          <img src='images/DKPP.png' className="h-9 w-auto object-contain" alt="DKPP Logo" />
          <span className="font-bold text-sm">Admin Dashboard</span>
          <span className="text-xs" style={{ color: 'var(--text-muted)' }}>— MBG Kota Bandung</span>
        </div>
        <div className="flex items-center gap-3">
          {/* Role badge */}
          {user?.role && <RoleBadge role={user.role} />}
          {user?.username && (
            <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              {user.username}
            </span>
          )}
          <a href="#/" className="text-xs font-bold px-4 py-1.5 rounded-full border transition-all"
            style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-subtle)'; e.currentTarget.style.color = 'var(--accent-blue)'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-subtle)'; e.currentTarget.style.color = 'var(--text-muted)'; }}>
            ← Beranda
          </a>
          <button onClick={handleLogout}
            className="text-xs font-bold px-4 py-1.5 rounded-full border border-red-500/30 text-red-400 hover:bg-red-500 hover:text-white transition-all flex items-center gap-1.5">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Logout
          </button>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        <aside className="w-52 flex flex-col py-6 px-3 gap-1 flex-shrink-0 border-r"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          {NAV.map(n => (
            <button key={n} onClick={() => setNav(n)}
              className="w-full text-left px-4 py-2.5 rounded-xl text-xs font-bold transition-all"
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
            <div className="mt-auto mx-1 p-3 rounded-xl text-[10px] leading-relaxed"
              style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.2)', color: '#F59E0B' }}>
              <p className="font-bold mb-1">🔒 Mode Kepala SPPG</p>
              <p>Anda dapat mengubah data SPPG yang Anda kepalai. Hubungi Admin untuk perubahan data lain.</p>
            </div>
          )}
        </aside>

        <main className="flex-1 overflow-y-auto p-6">
          <h2 className="text-lg font-bold mb-6" style={{ color: 'var(--text-primary)' }}>{nav}</h2>

          {/* Loading indicator */}
          {loading && (
            <div className="flex items-center gap-3 mb-4 px-4 py-3 rounded-xl text-sm"
              style={{ background: 'rgba(96,165,250,0.1)', border: '1px solid rgba(96,165,250,0.3)', color: 'var(--accent-blue)' }}>
              <svg className="animate-spin w-4 h-4 flex-shrink-0" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"/>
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
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
                </svg>
                Gagal koneksi ke database: {dbError} — Pastikan server backend berjalan di port 3001.
              </span>
              <button onClick={refetch} className="ml-4 px-3 py-1 rounded-lg text-[10px] font-bold bg-red-500/10 hover:bg-red-500 hover:text-white transition-all">
                Coba Lagi
              </button>
            </div>
          )}

          {renderContent()}
        </main>
      </div>

      {modal && (
        <EntityModal
          type={modal.type}
          initial={modal.initial}
          sppgList={visibleSPPG}
          onClose={() => setModal(null)}
          onSave={async (form) => {
            if (modal.type === 'SPPG') {
              if (modal.initial) await updateSPPG(modal.initial.id, form);
              else await addSPPG(form);
            } else {
              if (modal.initial) await updateSekolah(modal.initial.id, form);
              else await addSekolah(form);
            }
            setModal(null);
          }}
        />
      )}
    </div>
  );
}