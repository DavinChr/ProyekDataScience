// Halaman visualisasi data dan direktori kebun pangan mandiri Buruan SAE Kota Bandung
// Menyajikan tabel daftar kelompok tani, filter kategori/subkategori komoditas, pencarian terpadu, statistik status

import React, { useState, useMemo } from 'react';
import { useDataWarehouse } from '../context/DataWarehouse';
import { KATEGORI_KOMODITAS } from '../utils/komoditasKategori';
import { IconPlant, IconMapPin, IconCheck, IconMap, IconSearch, IconRefresh } from '../components/common/Icons';

// Status badge colors — toned-down semantic palette
function getStatusBadge(keterangan) {
  const k = (keterangan || '').toUpperCase().trim();
  if (k === 'LENGKAP') {
    return { label: 'Lengkap', bg: 'rgba(21,128,61,0.08)', text: 'var(--color-status-success)', border: 'rgba(21,128,61,0.25)' };
  } else if (k.includes('TITIK KOORDINAT')) {
    return { label: 'Koordinat Belum', bg: 'rgba(37,99,235,0.08)', text: '#2563EB', border: 'rgba(37,99,235,0.25)' };
  } else if (k.includes('KOMODITAS')) {
    return { label: 'Komoditas Belum', bg: 'rgba(180,83,9,0.08)', text: 'var(--color-status-warning)', border: 'rgba(180,83,9,0.25)' };
  } else {
    return { label: 'Belum Lengkap', bg: 'rgba(153,27,27,0.08)', text: 'var(--color-status-error)', border: 'rgba(153,27,27,0.25)' };
  }
}

const PAGE_SIZE = 20;

export default function BuruanSaePage() {
  const { buruanSaeData: buruanData } = useDataWarehouse();
  const [search, setSearch] = useState('');
  // Kategori/subkategori filter state
  const [expandedKategori, setExpandedKategori] = useState(null); // nama kategori yg terbuka
  const [selectedSubs, setSelectedSubs] = useState([]); // array of { kategori, subNama, keywords }
  const [filterKec, setFilterKec] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [page, setPage] = useState(0);
  const [sortKey, setSortKey] = useState('no');
  const [sortDir, setSortDir] = useState('asc');

  // Unique kecamatan list
  const kecamatanList = useMemo(() =>
    [...new Set(buruanData.map(d => d.kecamatan).filter(Boolean))].sort(),
    [buruanData]
  );

  // Status filter options
  const statusOptions = [
    { value: '', label: 'Semua Status' },
    { value: 'LENGKAP', label: 'Lengkap' },
    { value: 'TITIK KOORDINAT BELUM', label: 'Koordinat Belum' },
    { value: 'KOMODITAS BELUM', label: 'Komoditas Belum' },
    { value: 'BELUM LENGKAP', label: 'Belum Lengkap' },
  ];

  // Stats
  const stats = useMemo(() => {
    const totalKelompok = buruanData.length;
    const totalKecamatan = new Set(buruanData.map(d => d.kecamatan).filter(Boolean)).size;
    const lengkap = buruanData.filter(d => d.keterangan?.toUpperCase() === 'LENGKAP').length;
    const hasKoordinat = buruanData.filter(d => d.lat && d.lng && !isNaN(d.lat) && !isNaN(d.lng) && Math.abs(d.lat) > 1).length;
    return { totalKelompok, totalKecamatan, lengkap, hasKoordinat };
  }, [buruanData]);

  // Toggle subkategori selection
  const toggleSub = (kategoriNama, sub) => {
    setSelectedSubs(prev => {
      const key = `${kategoriNama}::${sub.nama}`;
      const exists = prev.find(s => `${s.kategori}::${s.subNama}` === key);
      if (exists) return prev.filter(s => `${s.kategori}::${s.subNama}` !== key);
      return [...prev, { kategori: kategoriNama, subNama: sub.nama, keywords: sub.keywords }];
    });
    setPage(0);
  };

  // Select entire kategori (all subs)
  const toggleKategoriAll = (kat) => {
    const allKeys = kat.subkategori.map(s => `${kat.nama}::${s.nama}`);
    const allSelected = allKeys.every(k => selectedSubs.find(s => `${s.kategori}::${s.subNama}` === k));
    if (allSelected) {
      setSelectedSubs(prev => prev.filter(s => s.kategori !== kat.nama));
    } else {
      setSelectedSubs(prev => {
        const without = prev.filter(s => s.kategori !== kat.nama);
        return [...without, ...kat.subkategori.map(sub => ({ kategori: kat.nama, subNama: sub.nama, keywords: sub.keywords }))];
      });
    }
    setPage(0);
  };

  /**
   * Filter & search — unified search + kategori/subkategori filter
   * Search bar sekarang juga cari di field komoditas
   */
  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return buruanData.filter(d => {
      if (filterKec && d.kecamatan !== filterKec) return false;
      if (filterStatus) {
        const k = (d.keterangan || '').toUpperCase().trim();
        if (filterStatus === 'LENGKAP' && k !== 'LENGKAP') return false;
        if (filterStatus === 'TITIK KOORDINAT BELUM' && !k.includes('TITIK KOORDINAT')) return false;
        if (filterStatus === 'KOMODITAS BELUM' && !k.includes('KOMODITAS')) return false;
        if (filterStatus === 'BELUM LENGKAP' && !(k === 'BELUM LENGKAP' || k === '')) return false;
      }
      // Filter subkategori — match ANY selected subkategori keywords
      if (selectedSubs.length > 0) {
        const komoLower = (d.komoditas || '').toLowerCase();
        if (!komoLower) return false;
        const matchAnySub = selectedSubs.some(sub =>
          sub.keywords.some(kw => komoLower.includes(kw.toLowerCase()))
        );
        if (!matchAnySub) return false;
      }
      // Unified search — nama, kecamatan, kelurahan, penyuluh, DAN komoditas
      if (!q) return true;
      return (
        d.namaKelom.toLowerCase().includes(q) ||
        d.kecamatan.toLowerCase().includes(q) ||
        d.kelurahan.toLowerCase().includes(q) ||
        d.penyuluh.toLowerCase().includes(q) ||
        (d.komoditas || '').toLowerCase().includes(q)
      );
    });
  }, [buruanData, search, selectedSubs, filterKec, filterStatus]);

  // Sort
  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let va = a[sortKey] || '', vb = b[sortKey] || '';
      if (sortKey === 'no') { va = parseInt(a.no) || 0; vb = parseInt(b.no) || 0; return sortDir === 'asc' ? va - vb : vb - va; }
      if (sortKey === 'tahun') { va = parseInt(a.tahun) || 0; vb = parseInt(b.tahun) || 0; return sortDir === 'asc' ? va - vb : vb - va; }
      return sortDir === 'asc' ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
    });
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const pageData = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
    setPage(0);
  };

  const SortIcon = ({ k }) => {
    if (sortKey !== k) return <span style={{ opacity: 0.3 }}>↕</span>;
    return <span>{sortDir === 'asc' ? '↑' : '↓'}</span>;
  };

  const hasAnyFilter = search || filterKec || filterStatus || selectedSubs.length > 0;

  return (
    <div className="space-y-6">
      {/* Header Stats — quiet metrics with primary text and subtle indicator icons */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Kelompok', value: stats.totalKelompok, dotColor: 'var(--color-brand-secondary)', icon: <IconPlant className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" /> },
          { label: 'Kecamatan', value: stats.totalKecamatan, dotColor: '#2563EB', icon: <IconMapPin className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" /> },
          { label: 'Data Lengkap', value: stats.lengkap, dotColor: 'var(--color-status-success)', icon: <IconCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" /> },
          { label: 'Ada Koordinat', value: stats.hasKoordinat, dotColor: 'var(--color-brand-accent)', icon: <IconMap className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" /> },
        ].map(({ label, value, icon }) => (
          <div key={label} className="glass-card rounded-2xl p-5 border border-[var(--border-subtle)]">
            <p className="text-[11px] font-medium mb-1.5 flex items-center gap-1.5"
              style={{ color: 'var(--text-muted)' }}>
              <span>{icon}</span>{label}
            </p>
            <p className="text-2xl font-bold tracking-tight" style={{ color: 'var(--text-primary)' }}>{value?.toLocaleString('id-ID')}</p>
          </div>
        ))}
      </div>

      {/* Kategori & Subkategori Filter */}
      <div className="glass-card rounded-2xl p-5 border border-[var(--border-subtle)]">
        <div className="flex items-center gap-2 mb-3">
          <IconPlant className="w-4 h-4 text-emerald-600" />
          <p className="text-[12px] font-bold" style={{ color: 'var(--text-primary)' }}>
            Filter Komoditas
          </p>
          {selectedSubs.length > 0 && (
            <span className="ml-auto text-[10px] px-2.5 py-0.5 rounded-full font-medium border"
              style={{ background: 'var(--color-surface-muted)', color: 'var(--text-secondary)', borderColor: 'var(--border-subtle)' }}>
              {selectedSubs.length} filter aktif · {filtered.length} kelompok
            </span>
          )}
        </div>

        {/* Kategori chips row */}
        <div className="flex flex-wrap gap-1.5 mb-2">
          <p className="w-full text-[9px] uppercase tracking-widest font-black mb-0.5" style={{ color: 'var(--text-muted)' }}>
            Kategori:
          </p>
          {KATEGORI_KOMODITAS.map(kat => {
            const isExpanded = expandedKategori === kat.nama;
            const hasActiveSubs = selectedSubs.some(s => s.kategori === kat.nama);
            return (
              <button
                key={kat.nama}
                onClick={() => setExpandedKategori(isExpanded ? null : kat.nama)}
                className="px-3 py-1 rounded-full text-[11px] font-semibold transition-all"
                style={{
                  background: isExpanded ? 'var(--color-brand-primary)' : hasActiveSubs ? 'rgba(21, 128, 61, 0.12)' : 'var(--color-surface-muted)',
                  color: isExpanded ? '#fff' : hasActiveSubs ? 'var(--color-brand-secondary)' : 'var(--color-text-secondary)',
                  border: `1px solid ${isExpanded ? 'var(--color-brand-primary)' : hasActiveSubs ? 'rgba(21, 128, 61, 0.35)' : 'var(--color-border-default)'}`,
                }}
              >
                {kat.nama} {isExpanded ? '▾' : '▸'}
                {hasActiveSubs && !isExpanded && (
                  <span className="ml-1 inline-flex items-center justify-center w-4 h-4 rounded-full text-[8px] font-black"
                    style={{ background: '#22c55e', color: '#fff' }}>
                    {selectedSubs.filter(s => s.kategori === kat.nama).length}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Expanded subkategori */}
        {expandedKategori && (() => {
          const kat = KATEGORI_KOMODITAS.find(k => k.nama === expandedKategori);
          if (!kat) return null;
          const allKeys = kat.subkategori.map(s => `${kat.nama}::${s.nama}`);
          const allSelected = allKeys.every(k => selectedSubs.find(s => `${s.kategori}::${s.subNama}` === k));
          return (
            <div className="mt-2 p-3 rounded-xl border" style={{ background: 'var(--color-surface-muted)', borderColor: 'var(--color-border-default)' }}>
              <div className="flex items-center gap-2 mb-2">
                <p className="text-[9px] uppercase tracking-widest font-black" style={{ color: 'var(--text-muted)' }}>
                  Subkategori — {kat.nama}
                </p>
                <button
                  onClick={() => toggleKategoriAll(kat)}
                  className="ml-auto text-[9px] font-bold px-2 py-0.5 rounded-full transition-all"
                  style={{ background: allSelected ? 'rgba(239,68,68,0.1)' : 'rgba(34,197,94,0.1)', color: allSelected ? '#ef4444' : '#22c55e', border: `1px solid ${allSelected ? 'rgba(239,68,68,0.3)' : 'rgba(34,197,94,0.3)'}` }}>
                  {allSelected ? 'Hapus Semua' : 'Pilih Semua'}
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {kat.subkategori.map(sub => {
                  const isActive = selectedSubs.some(s => s.kategori === kat.nama && s.subNama === sub.nama);
                  return (
                    <button
                      key={sub.nama}
                      onClick={() => toggleSub(kat.nama, sub)}
                      className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-all"
                      style={{
                        background: isActive ? 'var(--color-brand-primary)' : 'var(--color-surface-base)',
                        color: isActive ? '#fff' : 'var(--color-text-secondary)',
                        border: `1px solid ${isActive ? 'var(--color-brand-primary)' : 'var(--color-border-default)'}`,
                      }}
                    >
                      {sub.nama}
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })()}

        {/* Active filter tags */}
        {selectedSubs.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1 items-center">
            <span className="text-[10px] font-semibold mr-1" style={{ color: 'var(--text-muted)' }}>Aktif:</span>
            {selectedSubs.map(s => (
              <span key={`${s.kategori}::${s.subNama}`}
                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-medium border"
                style={{ background: 'var(--color-surface-muted)', color: 'var(--color-text-primary)', borderColor: 'var(--color-border-default)' }}>
                {s.subNama}
                <button onClick={() => toggleSub(s.kategori, { nama: s.subNama, keywords: s.keywords })}
                  className="hover:opacity-70" style={{ lineHeight: 1 }}>✕</button>
              </span>
            ))}
            <button onClick={() => { setSelectedSubs([]); setPage(0); }}
              className="text-[9px] font-bold px-2 py-0.5 rounded-full ml-1"
              style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)' }}>
              Reset Filter
            </button>
          </div>
        )}
      </div>

      {/* Unified Search & Filters */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex flex-col md:flex-row gap-3 items-start md:items-center flex-wrap">
          {/* Unified search — nama/lokasi/komoditas */}
          <div className="relative flex-1 min-w-[200px]">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
              style={{ color: 'var(--text-muted)' }}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(0); }}
              placeholder="Cari nama kelompok, kecamatan, penyuluh, komoditas..."
              className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl focus:outline-none"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>

          {/* Kecamatan filter */}
          <select
            value={filterKec}
            onChange={e => { setFilterKec(e.target.value); setPage(0); }}
            className="px-3 py-2.5 text-sm rounded-xl focus:outline-none cursor-pointer"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <option value="">Semua Kecamatan</option>
            {kecamatanList.map(k => <option key={k} value={k}>{k}</option>)}
          </select>

          {/* Status filter */}
          <select
            value={filterStatus}
            onChange={e => { setFilterStatus(e.target.value); setPage(0); }}
            className="px-3 py-2.5 text-sm rounded-xl focus:outline-none cursor-pointer"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            {statusOptions.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>

          {/* Reset semua filter */}
          {hasAnyFilter && (
            <button onClick={() => { setSearch(''); setFilterKec(''); setFilterStatus(''); setSelectedSubs([]); setExpandedKategori(null); setPage(0); }}
              className="px-4 py-2.5 text-xs font-bold rounded-xl transition-all"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
              Reset Semua
            </button>
          )}

          <p className="text-[11px] ml-auto" style={{ color: 'var(--text-muted)' }}>
            {sorted.length} dari {buruanData.length} kelompok
          </p>
        </div>
      </div>

      {/* Tabel */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'rgba(34,197,94,0.06)', borderBottom: '2px solid rgba(34,197,94,0.2)' }}>
                {[
                  { key: 'no', label: 'No', w: '50px' },
                  { key: 'namaKelom', label: 'Nama Kelompok', w: '200px' },
                  { key: 'kecamatan', label: 'Kecamatan', w: '130px' },
                  { key: 'kelurahan', label: 'Kelurahan', w: '140px' },
                  { key: 'rw', label: 'RW', w: '70px' },
                  { key: 'tahun', label: 'Tahun', w: '70px' },
                  { key: 'penyuluh', label: 'Penyuluh', w: '130px' },
                  { key: 'komoditas', label: 'Komoditas Utama', w: '220px' },
                  { key: 'keterangan', label: 'Status', w: '140px' },
                  { key: 'koordinat', label: 'Koordinat', w: '140px', noSort: true },
                ].map(({ key, label, noSort }) => (
                  <th key={key}
                    onClick={!noSort ? () => handleSort(key) : undefined}
                    className={`py-3 px-3 text-left text-[10px] uppercase tracking-wider font-black whitespace-nowrap ${!noSort ? 'cursor-pointer hover:opacity-80' : ''}`}
                    style={{ color: '#22c55e' }}>
                    <span className="flex items-center gap-1">
                      {label}
                      {!noSort && <SortIcon k={key} />}
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {/* Empty state */}
              {pageData.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-14 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] flex items-center justify-center">
                        {selectedSubs.length > 0 ? <IconSearch className="w-6 h-6" /> : <IconPlant className="w-6 h-6" />}
                      </div>
                      <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                        {selectedSubs.length > 0
                          ? `Tidak ada kelompok yang menghasilkan komoditas terpilih`
                          : 'Tidak ada data yang cocok dengan filter'}
                      </p>
                      <p className="text-xs max-w-xs leading-relaxed">
                        Coba ubah atau hapus filter untuk melihat lebih banyak data.
                      </p>
                      {hasAnyFilter && (
                        <button
                          onClick={() => { setSearch(''); setFilterKec(''); setFilterStatus(''); setSelectedSubs([]); setExpandedKategori(null); setPage(0); }}
                          className="mt-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all flex items-center gap-1.5 border"
                          style={{ background: 'var(--color-surface-muted)', borderColor: 'var(--color-border-default)', color: 'var(--color-text-secondary)' }}>
                          <IconRefresh className="w-3.5 h-3.5" />
                          <span>Reset Semua Filter</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : pageData.map((d, i) => {
                const badge = getStatusBadge(d.keterangan);
                const hasCoord = d.lat && d.lng && !isNaN(d.lat) && !isNaN(d.lng) && Math.abs(d.lat) > 1;
                const rowBg = i % 2 === 0 ? 'transparent' : 'rgba(34,197,94,0.02)';
                return (
                  <tr key={d.id || i}
                    className="border-b hover:bg-green-500/5 transition-colors"
                    style={{ borderColor: 'var(--border-subtle)', background: rowBg }}>
                    <td className="py-3 px-3 text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                      {d.no && d.no !== '-' ? d.no : (page * PAGE_SIZE + i + 1)}
                    </td>
                    <td className="py-3 px-3 font-semibold max-w-[200px]" style={{ color: 'var(--text-primary)' }}>
                      <span className="block truncate" title={d.namaKelom}>{d.namaKelom}</span>
                    </td>
                    <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-secondary)' }}>{d.kecamatan}</td>
                    <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{d.kelurahan}</td>
                    <td className="py-3 px-3 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>{d.rw}</td>
                    <td className="py-3 px-3 text-xs font-bold" style={{ color: '#60A5FA' }}>{d.tahun}</td>
                    <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{d.penyuluh}</td>
                    <td className="py-3 px-3 text-xs max-w-[220px] relative group" style={{ color: 'var(--text-secondary)' }}>
                      <span className="block truncate cursor-pointer font-medium" title={d.komoditas ? "Arahkan kursor untuk melihat detail" : ""}>
                        {d.komoditas ? (
                          d.komoditas
                        ) : (
                          <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>—</span>
                        )}
                      </span>
                      {/* Tooltip Hover Modern untuk Komoditas */}
                      {d.komoditas && (
                        <div className={`absolute left-1/2 -translate-x-1/2 ${i < 2 ? 'top-full mt-2' : 'bottom-full mb-2'} opacity-0 group-hover:opacity-100 transition-opacity duration-150 z-[999] w-max max-w-[280px] p-3 rounded-xl shadow-xl pointer-events-none`}
                          style={{
                            background: 'rgba(255, 255, 255, 0.95)',
                            backdropFilter: 'blur(8px)',
                            border: '1px solid rgba(34,197,94,0.3)',
                            boxShadow: '0 10px 25px -5px rgba(34,197,94,0.1), 0 8px 10px -6px rgba(34,197,94,0.1)'
                          }}>
                          {/* Segitiga Tooltip */}
                          {i < 2 ? (
                            <>
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-[-1px] border-[6px] border-transparent"
                                style={{ borderBottomColor: 'rgba(34,197,94,0.3)' }}></div>
                              <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-[-2px] border-[5px] border-transparent"
                                style={{ borderBottomColor: 'rgba(255,255,255,0.95)' }}></div>
                            </>
                          ) : (
                            <>
                              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-[1px] border-[6px] border-transparent"
                                style={{ borderTopColor: 'rgba(34,197,94,0.3)' }}></div>
                              <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-[2px] border-[5px] border-transparent"
                                style={{ borderTopColor: 'rgba(255,255,255,0.95)' }}></div>
                            </>
                          )}

                          <p className="font-bold text-[10px] uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: '#16a34a' }}>
                            <IconPlant className="w-3.5 h-3.5" /> Komoditas Utama
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {d.komoditas.replace(/(sayuran|buah|tanaman|hasil|lainnya)\s*[:\-]/gi, '').split(/[,/\n]|\s+dan\s+|\s+&\s+/i).map((k, idx) => {
                              const tk = k.trim();
                              if (!tk) return null;
                              return (
                                <span key={idx} className="px-2 py-0.5 rounded-md text-[10px] font-medium whitespace-nowrap border"
                                  style={{ background: 'var(--color-surface-muted)', color: 'var(--color-text-primary)', borderColor: 'var(--color-border-default)' }}>
                                  {tk}
                                </span>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wide whitespace-nowrap"
                        style={{ background: badge.bg, color: badge.text, border: `1px solid ${badge.border}` }}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      {hasCoord
                        ? <span style={{ color: '#22c55e' }}>{d.lat?.toFixed(4)}, {d.lng?.toFixed(4)}</span>
                        : <span style={{ color: 'var(--text-muted)', fontStyle: 'italic' }}>—</span>
                      }
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
              Hal {page + 1} / {totalPages} &nbsp;·&nbsp; {sorted.length} kelompok
            </p>
            <div className="flex gap-1">
              <button disabled={page === 0} onClick={() => setPage(0)}
                className="px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-30"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>«</button>
              <button disabled={page === 0} onClick={() => setPage(p => p - 1)}
                className="px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-30"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>‹</button>
              {Array.from({ length: Math.min(totalPages, 7) }, (_, i) => {
                const pg = page < 4 ? i : page - 3 + i;
                if (pg >= totalPages) return null;
                return (
                  <button key={pg} onClick={() => setPage(pg)}
                    className="px-2.5 py-1 rounded-lg text-[10px] font-bold"
                    style={{
                      background: pg === page ? '#22c55e' : 'var(--bg-elevated)',
                      color: pg === page ? '#FFFFFF' : 'var(--text-primary)',
                    }}>
                    {pg + 1}
                  </button>
                );
              })}
              <button disabled={page >= totalPages - 1} onClick={() => setPage(p => p + 1)}
                className="px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-30"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>›</button>
              <button disabled={page >= totalPages - 1} onClick={() => setPage(totalPages - 1)}
                className="px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-30"
                style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>»</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
