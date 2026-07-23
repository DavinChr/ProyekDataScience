/**
 * BuruanSaePage.jsx — Database & Visualisasi Buruan SAE
 * Menampilkan data Buruan SAE dari CSV dengan:
 *  • Tabel profesional dengan search, filter kecamatan, dan pagination
 *  • Statistik ringkasan (total kelompok, kecamatan, dll.)
 *  • Status badge (LENGKAP, BELUM LENGKAP, TITIK KOORDINAT BELUM, KOMODITAS BELUM)
 */

import React, { useState, useMemo } from 'react';
import { useDataWarehouse } from '../context/DataWarehouse';
import { DAFTAR_KOMODITAS } from '../utils/komoditasList';

// ── Status badge colors ────────────────────────────────────────────────────────
function getStatusBadge(keterangan) {
  const k = (keterangan || '').toUpperCase().trim();
  if (k === 'LENGKAP') {
    return { label: 'LENGKAP', bg: 'rgba(34,197,94,0.15)', text: '#22c55e', border: 'rgba(34,197,94,0.35)' };
  } else if (k.includes('TITIK KOORDINAT')) {
    return { label: 'Koordinat Belum', bg: 'rgba(96,165,250,0.15)', text: '#60A5FA', border: 'rgba(96,165,250,0.35)' };
  } else if (k.includes('KOMODITAS')) {
    return { label: 'Komoditas Belum', bg: 'rgba(245,158,11,0.15)', text: '#F59E0B', border: 'rgba(245,158,11,0.35)' };
  } else {
    return { label: 'Belum Lengkap', bg: 'rgba(239,68,68,0.12)', text: '#ef4444', border: 'rgba(239,68,68,0.3)' };
  }
}

const PAGE_SIZE = 20;

export default function BuruanSaePage() {
  const { buruanSaeData: buruanData } = useDataWarehouse();
  const [search,          setSearch]          = useState('');
  // ── [POIN 4] State pencarian komoditas terpisah ─────────────────────────────
  const [komoditasSearch, setKomoditasSearch] = useState('');
  const [filterKec,       setFilterKec]       = useState('');
  const [filterStatus,    setFilterStatus]    = useState('');
  const [page,            setPage]            = useState(0);
  const [sortKey,         setSortKey]         = useState('no');
  const [sortDir,         setSortDir]         = useState('asc');

  // Unique kecamatan list
  const kecamatanList = useMemo(() =>
    [...new Set(buruanData.map(d => d.kecamatan).filter(Boolean))].sort(),
    [buruanData]
  );

  /**
   * [POIN 4] Ekstrak semua komoditas individual dari seluruh data.
   * Menggunakan DAFTAR_KOMODITAS agar namanya bersih dan valid.
   */
  const allKomoditas = useMemo(() => {
    const komoCounts = {};
    buruanData.forEach(d => {
      if (!d.komoditas) return;
      const str = d.komoditas.toLowerCase();
      DAFTAR_KOMODITAS.forEach(k => {
        if (str.includes(k.toLowerCase())) {
          const titleCased = k.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
          komoCounts[titleCased] = (komoCounts[titleCased] || 0) + 1;
        }
      });
    });
    // Ambil 40 komoditas terpopuler, lalu urut abjad
    const sortedByCount = Object.entries(komoCounts).sort((a, b) => b[1] - a[1]);
    return sortedByCount.slice(0, 40).map(e => e[0]).sort();
  }, [buruanData]);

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
    const totalKelompok   = buruanData.length;
    const totalKecamatan  = new Set(buruanData.map(d => d.kecamatan).filter(Boolean)).size;
    const lengkap         = buruanData.filter(d => d.keterangan?.toUpperCase() === 'LENGKAP').length;
    const hasKoordinat    = buruanData.filter(d => d.lat && d.lng && !isNaN(d.lat) && !isNaN(d.lng) && Math.abs(d.lat) > 1).length;
    return { totalKelompok, totalKecamatan, lengkap, hasKoordinat };
  }, [buruanData]);

  /**
   * [POIN 4] Filter & search — ditambahkan filter komoditas terpisah
   * Jika komoditasSearch terisi, hanya row yang field komoditas-nya mengandung
   * kata kunci yang akan tampil.
   */
  const filtered = useMemo(() => {
    const q  = search.toLowerCase();
    const kq = komoditasSearch.toLowerCase();
    return buruanData.filter(d => {
      if (filterKec && d.kecamatan !== filterKec) return false;
      if (filterStatus) {
        const k = (d.keterangan || '').toUpperCase().trim();
        if (filterStatus === 'LENGKAP'                && k !== 'LENGKAP') return false;
        if (filterStatus === 'TITIK KOORDINAT BELUM'  && !k.includes('TITIK KOORDINAT')) return false;
        if (filterStatus === 'KOMODITAS BELUM'        && !k.includes('KOMODITAS')) return false;
        if (filterStatus === 'BELUM LENGKAP'          && !(k === 'BELUM LENGKAP' || k === '')) return false;
      }
      // Filter komoditas khusus — lebih presisi
      if (kq && !(d.komoditas || '').toLowerCase().includes(kq)) return false;
      // Filter search umum (nama, kecamatan, kelurahan, penyuluh)
      if (!q) return true;
      return (
        d.namaKelom.toLowerCase().includes(q) ||
        d.kecamatan.toLowerCase().includes(q) ||
        d.kelurahan.toLowerCase().includes(q) ||
        d.penyuluh.toLowerCase().includes(q)
      );
    });
  }, [buruanData, search, komoditasSearch, filterKec, filterStatus]);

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

  return (
    <div className="space-y-6">
      {/* === Header Stats === */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Kelompok', value: stats.totalKelompok, color: '#22c55e',  icon: '🌿' },
          { label: 'Kecamatan',      value: stats.totalKecamatan, color: '#60A5FA', icon: '📍' },
          { label: 'Data Lengkap',   value: stats.lengkap,        color: '#34D399', icon: '✅' },
          { label: 'Ada Koordinat',  value: stats.hasKoordinat,   color: '#F59E0B', icon: '🗺️' },
        ].map(({ label, value, color, icon }) => (
          <div key={label} className="glass-card rounded-2xl p-5">
            <p className="text-[9px] font-black uppercase tracking-widest mb-1 flex items-center gap-1.5"
              style={{ color: 'var(--text-muted)' }}>
              <span>{icon}</span>{label}
            </p>
            <p className="text-2xl font-bold" style={{ color }}>{value?.toLocaleString('id-ID')}</p>
          </div>
        ))}
      </div>

      {/* ── [POIN 4] KOMODITAS SEARCH — Dedicated search bar khusus komoditas ─── */}
      <div className="glass-card rounded-2xl p-5"
        style={{ border: '1px solid rgba(34,197,94,0.25)' }}>
        <div className="flex items-center gap-2 mb-3">
          <span className="text-base">🌱</span>
          <p className="text-[10px] font-black uppercase tracking-[0.2em]" style={{ color: '#22c55e' }}>
            Cari Berdasarkan Komoditas
          </p>
          {komoditasSearch && (
            <span className="ml-auto text-[10px] px-2.5 py-0.5 rounded-full font-bold"
              style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.3)' }}>
              {filtered.length} kelompok ditemukan
            </span>
          )}
        </div>

        {/* Komoditas search input */}
        <div className="relative mb-3">
          <svg className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
            style={{ color: '#22c55e' }}>
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"/>
          </svg>
          <input
            value={komoditasSearch}
            onChange={e => { setKomoditasSearch(e.target.value); setPage(0); }}
            placeholder="Ketik nama komoditas (misal: cabai, kangkung, tomat)…"
            className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl focus:outline-none transition-all"
            style={{
              background: 'var(--bg-elevated)',
              border: `1px solid ${komoditasSearch ? 'rgba(34,197,94,0.5)' : 'var(--border-subtle)'}`,
              color: 'var(--text-primary)',
              boxShadow: komoditasSearch ? '0 0 0 3px rgba(34,197,94,0.08)' : 'none',
            }}
          />
          {komoditasSearch && (
            <button onClick={() => { setKomoditasSearch(''); setPage(0); }}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold w-5 h-5 rounded-full flex items-center justify-center transition-all"
              style={{ background: 'rgba(34,197,94,0.15)', color: '#22c55e' }}
              title="Hapus filter komoditas">
              ✕
            </button>
          )}
        </div>

        {/* Quick-filter komoditas chips */}
        <div className="flex flex-wrap gap-1.5">
          <p className="w-full text-[9px] uppercase tracking-widest font-black mb-0.5" style={{ color: 'var(--text-muted)' }}>
            Filter Cepat:
          </p>
          {allKomoditas.map(k => {
            const isActive = komoditasSearch.toLowerCase() === k.toLowerCase();
            return (
              <button
                key={k}
                onClick={() => {
                  setKomoditasSearch(isActive ? '' : k);
                  setPage(0);
                }}
                className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold transition-all"
                style={{
                  background: isActive ? '#22c55e' : 'rgba(34,197,94,0.08)',
                  color: isActive ? '#fff' : '#22c55e',
                  border: `1px solid ${isActive ? '#22c55e' : 'rgba(34,197,94,0.25)'}`,
                  transform: isActive ? 'scale(1.05)' : 'scale(1)',
                }}
              >
                {k}
              </button>
            );
          })}
        </div>
      </div>

      {/* === Filters & Search Umum === */}
      <div className="glass-card rounded-2xl p-5">
        <div className="flex flex-col md:flex-row gap-3 items-start md:items-center flex-wrap">
          {/* Search nama/lokasi */}
          <div className="relative flex-1 min-w-[200px]">
            <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"
              style={{ color: 'var(--text-muted)' }}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <input
              value={search}
              onChange={e => { setSearch(e.target.value); setPage(0); }}
              placeholder="Cari nama kelompok, kecamatan, penyuluh..."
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
          {(search || filterKec || filterStatus || komoditasSearch) && (
            <button onClick={() => { setSearch(''); setFilterKec(''); setFilterStatus(''); setKomoditasSearch(''); setPage(0); }}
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

      {/* === Tabel === */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'rgba(34,197,94,0.06)', borderBottom: '2px solid rgba(34,197,94,0.2)' }}>
                {[
                  { key: 'no',        label: 'No',        w: '50px'  },
                  { key: 'namaKelom', label: 'Nama Kelompok', w: '200px' },
                  { key: 'kecamatan', label: 'Kecamatan', w: '130px' },
                  { key: 'kelurahan', label: 'Kelurahan', w: '140px' },
                  { key: 'rw',        label: 'RW',        w: '70px'  },
                  { key: 'tahun',     label: 'Tahun',     w: '70px'  },
                  { key: 'penyuluh',  label: 'Penyuluh',  w: '130px' },
                  { key: 'komoditas', label: 'Komoditas Utama', w: '220px' },
                  { key: 'keterangan',label: 'Status',    w: '140px' },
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
              {/* [POIN 4] Empty state yang lebih informatif sesuai konteks pencarian */}
              {pageData.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-14 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                    <div className="flex flex-col items-center gap-3">
                      <span className="text-5xl">{komoditasSearch ? '🔍' : '🌿'}</span>
                      <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                        {komoditasSearch
                          ? `Tidak ada kelompok yang menghasilkan "${komoditasSearch}"`
                          : 'Tidak ada data yang cocok dengan filter'}
                      </p>
                      <p className="text-xs max-w-xs leading-relaxed">
                        {komoditasSearch
                          ? `Coba kata kunci komoditas lain, atau klik tombol reset untuk melihat semua data.`
                          : 'Coba ubah atau hapus filter untuk melihat lebih banyak data.'}
                      </p>
                      {(search || filterKec || filterStatus || komoditasSearch) && (
                        <button
                          onClick={() => { setSearch(''); setFilterKec(''); setFilterStatus(''); setKomoditasSearch(''); setPage(0); }}
                          className="mt-2 px-5 py-2 rounded-xl text-xs font-bold transition-all"
                          style={{ background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.3)', color: '#22c55e' }}>
                          🔄 Reset Semua Filter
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
                    <td className="py-3 px-3 text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>{d.no}</td>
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
                        <div className="absolute left-1/2 -translate-x-1/2 bottom-full mb-2 hidden group-hover:block z-[999] w-max max-w-[280px] p-3 rounded-xl shadow-2xl transition-all duration-300 pointer-events-none"
                             style={{ 
                               background: 'rgba(255, 255, 255, 0.95)', 
                               backdropFilter: 'blur(8px)',
                               border: '1px solid rgba(34,197,94,0.3)',
                               boxShadow: '0 10px 25px -5px rgba(34,197,94,0.1), 0 8px 10px -6px rgba(34,197,94,0.1)'
                             }}>
                          {/* Segitiga Tooltip */}
                          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-[1px] border-[6px] border-transparent"
                               style={{ borderTopColor: 'rgba(34,197,94,0.3)' }}></div>
                          <div className="absolute top-full left-1/2 -translate-x-1/2 -mt-[2px] border-[5px] border-transparent"
                               style={{ borderTopColor: 'rgba(255,255,255,0.95)' }}></div>
                               
                          <p className="font-bold text-[10px] uppercase tracking-wider mb-2 flex items-center gap-1" style={{ color: '#16a34a' }}>
                            <span>🌿</span> Komoditas Utama
                          </p>
                          <div className="flex flex-wrap gap-1.5">
                            {d.komoditas.replace(/(sayuran|buah|tanaman|hasil|lainnya)\s*[:\-]/gi, '').split(/[,/\n]|\s+dan\s+|\s+&\s+/i).map((k, idx) => {
                              const tk = k.trim();
                              if (!tk) return null;
                              return (
                                <span key={idx} className="px-2 py-1 rounded-md text-[10px] font-bold shadow-sm whitespace-nowrap"
                                      style={{ background: 'rgba(34,197,94,0.15)', color: '#14532d', border: '1px solid rgba(34,197,94,0.2)' }}>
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
