/**
 * StatusTablePage.jsx — Tabel Status SPPG & Sekolah (dengan Fitur Bulk Delete)
 * ─────────────────────────────────────────────────────────────────────────────
 * Dua tabel status profesional yang menampilkan:
 *   SPPG Table   → Nama, Kepala, Kecamatan, Kelurahan, Koordinat, Status Operasional, Beban Siswa
 *   Sekolah Table→ Nama, SPPG Pengirim, Kecamatan, Siswa, Koordinat, Status Operasional
 *
 * Fitur: Search, Filter status, Sort column, Pagination, Badge berwarna,
 *        DAN BULK DELETE MASSAL untuk Admin / Super Admin.
 * Digunakan oleh: AdminDashboard (case 'Status Data')
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { useState, useMemo } from 'react';
import { useDataWarehouse } from '../context/DataWarehouse';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api/apiClient';

const PAGE_SIZE = 20;

// ── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ active }) {
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider whitespace-nowrap"
      style={
        active
          ? { background: 'rgba(34,197,94,0.15)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.35)' }
          : { background: 'rgba(239,68,68,0.1)',  color: '#ef4444', border: '1px solid rgba(239,68,68,0.3)' }
      }
    >
      <span
        className="w-1.5 h-1.5 rounded-full flex-shrink-0"
        style={{ background: active ? '#22c55e' : '#ef4444' }}
      />
      {active ? 'Aktif' : 'Tidak Aktif'}
    </span>
  );
}

function getDataIssues(row, type = 'sppg') {
  const issues = [];
  const hasCoord  = row.lat && row.lng && !isNaN(row.lat) && !isNaN(row.lng) && Math.abs(row.lat) > 0.001;
  const hasAlamat = row.alamat && String(row.alamat).trim().length > 2;

  if (!hasCoord)  issues.push('Koordinat');
  if (!hasAlamat) issues.push('Alamat');

  if (type === 'sppg') {
    if (!row.namaKa   || String(row.namaKa  ).trim() === '') issues.push('Nama Kepala');
    if (!row.kecamatan || String(row.kecamatan).trim() === '') issues.push('Kecamatan');
    if (!row.kelurahan || String(row.kelurahan).trim() === '') issues.push('Kelurahan');
  } else {
    if (!row.namaSPPG  || String(row.namaSPPG ).trim() === '') issues.push('SPPG Pengirim');
    if (!row.kecamatan || String(row.kecamatan).trim() === '') issues.push('Kecamatan');
    if (!row.kelurahan || String(row.kelurahan).trim() === '') issues.push('Kelurahan');
    if (!row.jumlahSiswa || row.jumlahSiswa <= 0) issues.push('Jml Siswa');
  }

  const maxFields = type === 'sppg' ? 5 : 6;
  const score     = Math.round(((maxFields - issues.length) / maxFields) * 100);
  return { issues, isComplete: issues.length === 0, score };
}

function DataStatusBadges({ row, type }) {
  const { issues, isComplete, score } = getDataIssues(row, type);
  if (isComplete) {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9px] font-black"
        style={{ background: 'rgba(34,197,94,0.12)', color: '#22c55e', border: '1px solid rgba(34,197,94,0.3)' }}>
        <span className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0" />
        Lengkap
      </span>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5">
        <div className="flex-1 h-1 rounded-full" style={{ background: 'var(--border-subtle)' }}>
          <div className="h-1 rounded-full transition-all"
            style={{
              width: `${score}%`,
              background: score >= 70 ? '#f59e0b' : '#ef4444',
            }} />
        </div>
        <span className="text-[9px] font-bold" style={{ color: score >= 70 ? '#f59e0b' : '#ef4444' }}>
          {score}%
        </span>
      </div>
      <div className="flex flex-wrap gap-1">
        {issues.map(issue => (
          <span key={issue}
            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[8px] font-bold whitespace-nowrap"
            style={{ background: 'rgba(239,68,68,0.1)', color: '#ef4444', border: '1px solid rgba(239,68,68,0.25)' }}>
            ! {issue}
          </span>
        ))}
      </div>
    </div>
  );
}

function CoordCell({ lat, lng }) {
  const hasCoord = lat && lng && !isNaN(lat) && !isNaN(lng) && Math.abs(lat) > 0.001;
  if (!hasCoord) return <span className="italic text-[10px]" style={{ color: 'var(--text-muted)' }}>—</span>;
  return (
    <span className="font-mono text-[10px]" style={{ color: '#22c55e' }}>
      {Number(lat).toFixed(5)}, {Number(lng).toFixed(5)}
    </span>
  );
}

function SortIcon({ active, dir }) {
  if (!active) return <span style={{ opacity: 0.3 }}>↕</span>;
  return <span>{dir === 'asc' ? '↑' : '↓'}</span>;
}

function SortTh({ label, sortKey, current, dir, onSort, color }) {
  const isActive = current === sortKey;
  return (
    <th
      className="py-3 px-3 text-left text-[10px] uppercase tracking-wider font-black cursor-pointer select-none whitespace-nowrap"
      style={{ color }}
      onClick={() => onSort(sortKey)}
    >
      <span className="flex items-center gap-1">
        {label}
        <SortIcon active={isActive} dir={dir} />
      </span>
    </th>
  );
}

function Pagination({ page, total, onSet }) {
  if (total <= 1) return null;
  return (
    <div className="flex items-center justify-between px-2 mt-4">
      <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
        Hal {page + 1} / {total}
      </p>
      <div className="flex gap-1">
        <button disabled={page === 0} onClick={() => onSet(0)}
          className="px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-30"
          style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>«</button>
        <button disabled={page === 0} onClick={() => onSet(p => p - 1)}
          className="px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-30"
          style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>‹</button>
        {Array.from({ length: Math.min(total, 7) }, (_, i) => {
          const pg = page < 4 ? i : page - 3 + i;
          if (pg >= total) return null;
          return (
            <button key={pg} onClick={() => onSet(pg)}
              className="px-2.5 py-1 rounded-lg text-[10px] font-bold"
              style={{
                background: pg === page ? 'var(--accent-blue)' : 'var(--bg-elevated)',
                color: pg === page ? '#FFFFFF' : 'var(--text-primary)',
              }}>
              {pg + 1}
            </button>
          );
        })}
        <button disabled={page >= total - 1} onClick={() => onSet(p => p + 1)}
          className="px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-30"
          style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>›</button>
        <button disabled={page >= total - 1} onClick={() => onSet(total - 1)}
          className="px-2.5 py-1 rounded-lg text-[10px] font-bold disabled:opacity-30"
          style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}>»</button>
      </div>
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TABEL STATUS SPPG
// ══════════════════════════════════════════════════════════════════════════════
function SPPGStatusTable({ sppgData = [], sppgBebanMap = {} }) {
  const { user } = useAuth();
  const { refetch, addToast } = useDataWarehouse();
  const canBulkDelete = user?.role === 'Admin' || user?.role === 'Super Admin';

  const [search, setSearch]           = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterKec, setFilterKec]     = useState('');
  const [filterKelengkapan, setFilterKelengkapan] = useState('');
  const [sortKey, setSortKey]         = useState('nama');
  const [sortDir, setSortDir]         = useState('asc');
  const [page, setPage]               = useState(0);

  // Bulk Delete selection
  const [selectedIds, setSelectedIds] = useState([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const accentColor = '#D4AF37'; // SPPG: emas

  const kecList = useMemo(() =>
    [...new Set(sppgData.map(s => s.kecamatan).filter(Boolean))].sort(),
    [sppgData]
  );

  const stats = useMemo(() => ({
    total:     sppgData.length,
    aktif:     sppgData.filter(s => s.isActive !== false).length,
    hasCoord:  sppgData.filter(s => !isNaN(s.lat) && !isNaN(s.lng) && Math.abs(s.lat) > 0.001).length,
    kecamatan: new Set(sppgData.map(s => s.kecamatan).filter(Boolean)).size,
    noKoord:   sppgData.filter(s => !s.lat || !s.lng || isNaN(s.lat) || Math.abs(s.lat) < 0.001).length,
    noAlamat:  sppgData.filter(s => !s.alamat || String(s.alamat).trim().length < 3).length,
    noKepala:  sppgData.filter(s => !s.namaKa  || String(s.namaKa ).trim() === '').length,
    lengkap:   sppgData.filter(s => getDataIssues(s, 'sppg').isComplete).length,
  }), [sppgData]);

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
    setPage(0);
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return sppgData.filter(s => {
      if (filterKec && s.kecamatan !== filterKec) return false;
      if (filterStatus === 'aktif'       && s.isActive === false) return false;
      if (filterStatus === 'tidak_aktif' && s.isActive !== false) return false;
      if (filterKelengkapan) {
        const { issues } = getDataIssues(s, 'sppg');
        if (filterKelengkapan === 'lengkap'    && issues.length > 0) return false;
        if (filterKelengkapan === 'no_koord'   && !issues.includes('Koordinat'))  return false;
        if (filterKelengkapan === 'no_alamat'  && !issues.includes('Alamat'))     return false;
        if (filterKelengkapan === 'no_kepala'  && !issues.includes('Nama Kepala')) return false;
        if (filterKelengkapan === 'ada_masalah' && issues.length === 0) return false;
      }
      if (!q) return true;
      return (
        s.nama?.toLowerCase().includes(q) ||
        (s.kecamatan || '').toLowerCase().includes(q) ||
        (s.namaKa || '').toLowerCase().includes(q) ||
        (s.kelurahan || '').toLowerCase().includes(q)
      );
    });
  }, [sppgData, search, filterKec, filterStatus, filterKelengkapan]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let va = a[sortKey] ?? '', vb = b[sortKey] ?? '';
      if (sortKey === 'beban') {
        va = sppgBebanMap[a.nama] || 0;
        vb = sppgBebanMap[b.nama] || 0;
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      if (sortKey === 'isActive') {
        va = a.isActive === false ? 0 : 1;
        vb = b.isActive === false ? 0 : 1;
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      return sortDir === 'asc'
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
  }, [filtered, sortKey, sortDir, sppgBebanMap]);

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const pageData   = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const colProps   = { current: sortKey, dir: sortDir, onSort: handleSort, color: accentColor };

  // Checkbox handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const idsOnPage = pageData.map(s => s.id);
      setSelectedIds(prev => [...new Set([...prev, ...idsOnPage])]);
    } else {
      const idsOnPage = new Set(pageData.map(s => s.id));
      setSelectedIds(prev => prev.filter(id => !idsOnPage.has(id)));
    }
  };

  const handleSelectRow = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setDeleting(true);
    try {
      const res = await apiFetch('/sppg/bulk', {
        method: 'DELETE',
        body: JSON.stringify({ ids: selectedIds }),
      });
      if (addToast) addToast(`Berhasil menghapus ${res.deleted} data SPPG.`, 'success');
      setSelectedIds([]);
      setShowConfirmModal(false);
      refetch();
    } catch (err) {
      if (addToast) addToast(`Gagal bulk delete: ${err.message}`, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const allPageSelected = pageData.length > 0 && pageData.every(s => selectedIds.includes(s.id));

  return (
    <div className="space-y-4">
      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total SPPG',        value: stats.total,     icon: '🏭', color: accentColor },
          { label: 'Data Lengkap',      value: stats.lengkap,   icon: '✅', color: '#22c55e'  },
          { label: 'Tanpa Koordinat',   value: stats.noKoord,   icon: '📍', color: '#ef4444'  },
          { label: 'Tanpa Alamat',      value: stats.noAlamat,  icon: '🏠', color: '#f59e0b'  },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className="glass-card rounded-2xl p-4">
            <p className="text-[9px] font-black uppercase tracking-widest mb-1 flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <span>{icon}</span>{label}
            </p>
            <p className="text-xl font-bold" style={{ color }}>{value}</p>
          </div>
        ))}
      </div>

      {/* Bulk Action Bar (tampil jika ada baris di-centang) */}
      {canBulkDelete && selectedIds.length > 0 && (
        <div className="flex items-center justify-between px-5 py-3 rounded-2xl border"
          style={{ background: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.3)', color: '#ef4444' }}>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span>⚠️ Terpilih <strong className="font-extrabold">{selectedIds.length}</strong> SPPG</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-current opacity-70 hover:opacity-100">
              Batal
            </button>
            <button
              onClick={() => setShowConfirmModal(true)}
              className="px-4 py-1.5 rounded-xl text-xs font-bold text-white shadow-lg bg-red-500 hover:bg-red-600 transition-all flex items-center gap-1.5">
              🚨 Hapus Massal ({selectedIds.length})
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="glass-card rounded-2xl p-4">
        <div className="flex flex-col md:flex-row gap-3 items-start md:items-center flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(0); }}
              placeholder="Cari nama SPPG, kepala, kecamatan..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl focus:outline-none"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
          </div>
          <select value={filterKec} onChange={e => { setFilterKec(e.target.value); setPage(0); }}
            className="px-3 py-2 text-xs rounded-xl focus:outline-none cursor-pointer"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
            <option value="">Semua Kecamatan</option>
            {kecList.map(k => <option key={k} value={k}>{k}</option>)}
          </select>
          <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(0); }}
            className="px-3 py-2 text-xs rounded-xl focus:outline-none cursor-pointer"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
            <option value="">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="tidak_aktif">Tidak Aktif</option>
          </select>
          <select value={filterKelengkapan} onChange={e => { setFilterKelengkapan(e.target.value); setPage(0); }}
            className="px-3 py-2 text-xs rounded-xl focus:outline-none cursor-pointer"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
            <option value="">Semua Kelengkapan</option>
            <option value="lengkap">✅ Data Lengkap</option>
            <option value="ada_masalah">⚠️ Ada Masalah</option>
            <option value="no_koord">📍 Tanpa Koordinat</option>
            <option value="no_alamat">🏠 Tanpa Alamat</option>
            <option value="no_kepala">👤 Tanpa Nama Kepala</option>
          </select>
          {(search || filterKec || filterStatus || filterKelengkapan) && (
            <button onClick={() => { setSearch(''); setFilterKec(''); setFilterStatus(''); setFilterKelengkapan(''); setPage(0); }}
              className="px-4 py-2 text-xs font-bold rounded-xl transition-all"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
              Reset
            </button>
          )}
          <p className="text-[11px] ml-auto" style={{ color: 'var(--text-muted)' }}>
            {sorted.length} dari {sppgData.length} SPPG
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: `rgba(212,175,55,0.07)`, borderBottom: `2px solid rgba(212,175,55,0.25)` }}>
                {canBulkDelete && (
                  <th className="py-3 px-3 text-center w-10">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={handleSelectAll}
                      className="rounded cursor-pointer"
                    />
                  </th>
                )}
                <SortTh label="No"              sortKey="id"       {...colProps} />
                <SortTh label="Nama SPPG"       sortKey="nama"     {...colProps} />
                <SortTh label="Kepala SPPG"     sortKey="namaKa"   {...colProps} />
                <SortTh label="Kecamatan"       sortKey="kecamatan" {...colProps} />
                <SortTh label="Kelurahan"       sortKey="kelurahan" {...colProps} />
                <SortTh label="Status"          sortKey="isActive" {...colProps} />
                <SortTh label="Beban Siswa"     sortKey="beban"    {...colProps} />
                <th className="py-3 px-3 text-left text-[10px] uppercase tracking-wider font-black whitespace-nowrap" style={{ color: accentColor }}>
                  Koordinat (Lat, Lng)
                </th>
                <th className="py-3 px-3 text-left text-[10px] uppercase tracking-wider font-black" style={{ color: accentColor }}>
                  Alamat
                </th>
                <th className="py-3 px-3 text-left text-[10px] uppercase tracking-wider font-black whitespace-nowrap"
                  style={{ color: '#ef4444', minWidth: '140px' }}>
                  ⚠️ Kelengkapan Data
                </th>
              </tr>
            </thead>
            <tbody>
              {pageData.length === 0 ? (
                <tr>
                  <td colSpan={canBulkDelete ? 11 : 10} className="py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-3xl">🏭</span>
                      <span>Tidak ada data yang cocok</span>
                    </div>
                  </td>
                </tr>
              ) : pageData.map((s, i) => {
                const beban = sppgBebanMap[s.nama] || 0;
                const isSelected = selectedIds.includes(s.id);
                const rowBg = isSelected ? 'rgba(239,68,68,0.08)' : (i % 2 === 0 ? 'transparent' : 'rgba(212,175,55,0.02)');
                const isAktif = s.isActive !== false;
                return (
                  <tr key={s.id}
                    className="border-b transition-colors"
                    style={{ borderColor: 'var(--border-subtle)', background: rowBg }}>
                    {canBulkDelete && (
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectRow(s.id)}
                          className="rounded cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="py-3 px-3 text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                      {page * PAGE_SIZE + i + 1}
                    </td>
                    <td className="py-3 px-3 max-w-[220px]">
                      <p className="font-semibold text-xs leading-snug truncate" title={s.nama} style={{ color: 'var(--text-primary)' }}>
                        {s.nama}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {s.namaKa || <span className="italic opacity-50">—</span>}
                    </td>
                    <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{s.kecamatan}</td>
                    <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{s.kelurahan || '—'}</td>
                    <td className="py-3 px-3">
                      <StatusBadge active={isAktif} />
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-xs font-bold" style={{ color: accentColor }}>
                        {beban.toLocaleString('id-ID')}
                        <span className="font-normal text-[10px] ml-1" style={{ color: 'var(--text-muted)' }}>porsi</span>
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <CoordCell lat={s.lat} lng={s.lng} />
                    </td>
                    <td className="py-3 px-3 text-xs max-w-[160px]" style={{ color: 'var(--text-muted)' }}>
                      {s.alamat
                        ? <span className="truncate block" title={s.alamat}>{s.alamat}</span>
                        : <span className="italic opacity-50">—</span>}
                    </td>
                    <td className="py-3 px-3" style={{ minWidth: '150px' }}>
                      <DataStatusBadges row={s} type="sppg" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 pb-4">
          <Pagination page={page} total={totalPages} onSet={setPage} />
        </div>
      </div>

      {/* Confirmation Modal Bulk Delete SPPG */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border border-red-500/30 shadow-2xl" style={{ background: 'var(--bg-surface)' }}>
            <h3 className="text-sm font-bold text-red-500 flex items-center gap-2">
              🚨 Konfirmasi Hapus Massal SPPG
            </h3>
            <p className="text-xs text-gray-300 leading-relaxed">
              Apakah Anda yakin ingin menghapus <strong className="text-red-400 font-extrabold">{selectedIds.length} SPPG</strong> yang dipilih?
              Data akan di-soft-delete dan dapat dipulihkan melalui fitur PITR Backup.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="w-1/2 py-2.5 rounded-xl text-xs font-bold border"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                Batal
              </button>
              <button
                onClick={handleBulkDelete}
                disabled={deleting}
                className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-white bg-red-500 hover:bg-red-600 transition-all shadow-lg">
                {deleting ? 'Menghapus...' : 'Ya, Hapus Massal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// TABEL STATUS SEKOLAH / SASARAN
// ══════════════════════════════════════════════════════════════════════════════
function SekolahStatusTable({ sekolahData = [], sppgData = [] }) {
  const { user } = useAuth();
  const { refetch, addToast } = useDataWarehouse();
  const canBulkDelete = user?.role === 'Admin' || user?.role === 'Super Admin';

  const [search, setSearch]             = useState('');
  const [filterSPPG, setFilterSPPG]     = useState('');
  const [filterKec, setFilterKec]       = useState('');
  const [filterStatus, setFilterStatus]   = useState('');
  const [filterKelengkapan, setFilterKelengkapan] = useState('');
  const [sortKey, setSortKey]           = useState('nama');
  const [sortDir, setSortDir]           = useState('asc');
  const [page, setPage]                 = useState(0);

  // Bulk Delete selection
  const [selectedIds, setSelectedIds]   = useState([]);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [deleting, setDeleting]         = useState(false);

  const accentColor = '#60A5FA'; // Sekolah: biru

  const kecList = useMemo(() =>
    [...new Set(sekolahData.map(s => s.kecamatan).filter(Boolean))].sort(),
    [sekolahData]
  );

  const sppgNames = useMemo(() =>
    [...new Set(sekolahData.map(s => s.namaSPPG).filter(Boolean))].sort(),
    [sekolahData]
  );

  const stats = useMemo(() => ({
    total:    sekolahData.length,
    aktif:    sekolahData.filter(s => s.isActive !== false).length,
    hasCoord: sekolahData.filter(s => !isNaN(s.lat) && !isNaN(s.lng) && Math.abs(s.lat) > 0.001).length,
    noKoord:  sekolahData.filter(s => !s.lat || !s.lng || isNaN(s.lat) || Math.abs(s.lat) < 0.001).length,
    noAlamat: sekolahData.filter(s => !s.alamat || String(s.alamat).trim().length < 3).length,
    noSiswa:  sekolahData.filter(s => !s.jumlahSiswa || s.jumlahSiswa <= 0).length,
    noSPPG:   sekolahData.filter(s => !s.namaSPPG || String(s.namaSPPG).trim() === '').length,
    lengkap:  sekolahData.filter(s => getDataIssues(s, 'sekolah').isComplete).length,
  }), [sekolahData]);

  const handleSort = (key) => {
    if (sortKey === key) setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    else { setSortKey(key); setSortDir('asc'); }
    setPage(0);
  };

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return sekolahData.filter(s => {
      if (filterSPPG && s.namaSPPG !== filterSPPG) return false;
      if (filterKec  && s.kecamatan !== filterKec)  return false;
      if (filterStatus === 'aktif'       && s.isActive === false) return false;
      if (filterStatus === 'tidak_aktif' && s.isActive !== false) return false;
      if (filterKelengkapan) {
        const { issues } = getDataIssues(s, 'sekolah');
        if (filterKelengkapan === 'lengkap'     && issues.length > 0) return false;
        if (filterKelengkapan === 'no_koord'    && !issues.includes('Koordinat'))    return false;
        if (filterKelengkapan === 'no_alamat'   && !issues.includes('Alamat'))       return false;
        if (filterKelengkapan === 'no_siswa'    && !issues.includes('Jml Siswa'))    return false;
        if (filterKelengkapan === 'no_sppg'     && !issues.includes('SPPG Pengirim')) return false;
        if (filterKelengkapan === 'ada_masalah' && issues.length === 0) return false;
      }
      if (!q) return true;
      return (
        s.nama?.toLowerCase().includes(q) ||
        (s.namaSPPG || '').toLowerCase().includes(q) ||
        (s.kecamatan || '').toLowerCase().includes(q) ||
        (s.kelurahan || '').toLowerCase().includes(q)
      );
    });
  }, [sekolahData, search, filterSPPG, filterKec, filterStatus, filterKelengkapan]);

  const sorted = useMemo(() => {
    return [...filtered].sort((a, b) => {
      let va = a[sortKey] ?? '', vb = b[sortKey] ?? '';
      if (sortKey === 'jumlahSiswa') {
        va = a.jumlahSiswa || 0;
        vb = b.jumlahSiswa || 0;
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      if (sortKey === 'isActive') {
        va = a.isActive === false ? 0 : 1;
        vb = b.isActive === false ? 0 : 1;
        return sortDir === 'asc' ? va - vb : vb - va;
      }
      return sortDir === 'asc'
        ? String(va).localeCompare(String(vb))
        : String(vb).localeCompare(String(va));
    });
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.ceil(sorted.length / PAGE_SIZE);
  const pageData   = sorted.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
  const colProps   = { current: sortKey, dir: sortDir, onSort: handleSort, color: accentColor };

  // Checkbox handlers
  const handleSelectAll = (e) => {
    if (e.target.checked) {
      const idsOnPage = pageData.map(s => s.id);
      setSelectedIds(prev => [...new Set([...prev, ...idsOnPage])]);
    } else {
      const idsOnPage = new Set(pageData.map(s => s.id));
      setSelectedIds(prev => prev.filter(id => !idsOnPage.has(id)));
    }
  };

  const handleSelectRow = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return;
    setDeleting(true);
    try {
      const res = await apiFetch('/sasaran/bulk', {
        method: 'DELETE',
        body: JSON.stringify({ ids: selectedIds }),
      });
      if (addToast) addToast(`Berhasil menghapus ${res.deleted} data Sasaran.`, 'success');
      setSelectedIds([]);
      setShowConfirmModal(false);
      refetch();
    } catch (err) {
      if (addToast) addToast(`Gagal bulk delete: ${err.message}`, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const allPageSelected = pageData.length > 0 && pageData.every(s => selectedIds.includes(s.id));

  return (
    <div className="space-y-4">
      {/* Stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: 'Total Sekolah',    value: stats.total,    icon: '🏫', color: accentColor },
          { label: 'Data Lengkap',     value: stats.lengkap,  icon: '✅', color: '#22c55e'  },
          { label: 'Tanpa Koordinat',  value: stats.noKoord,  icon: '📍', color: '#ef4444'  },
          { label: 'Tanpa Jml Siswa',  value: stats.noSiswa,  icon: '👨‍🎓', color: '#f59e0b'  },
        ].map(({ label, value, icon, color }) => (
          <div key={label} className="glass-card rounded-2xl p-4">
            <p className="text-[9px] font-black uppercase tracking-widest mb-1 flex items-center gap-1.5" style={{ color: 'var(--text-muted)' }}>
              <span>{icon}</span>{label}
            </p>
            <p className="text-xl font-bold" style={{ color }}>{value}</p>
          </div>
        ))}
      </div>

      {/* Bulk Action Bar */}
      {canBulkDelete && selectedIds.length > 0 && (
        <div className="flex items-center justify-between px-5 py-3 rounded-2xl border"
          style={{ background: 'rgba(239,68,68,0.08)', borderColor: 'rgba(239,68,68,0.3)', color: '#ef4444' }}>
          <div className="flex items-center gap-2 text-xs font-bold">
            <span>⚠️ Terpilih <strong className="font-extrabold">{selectedIds.length}</strong> Sekolah</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setSelectedIds([])}
              className="px-3 py-1.5 rounded-xl text-xs font-bold border border-current opacity-70 hover:opacity-100">
              Batal
            </button>
            <button
              onClick={() => setShowConfirmModal(true)}
              className="px-4 py-1.5 rounded-xl text-xs font-bold text-white shadow-lg bg-red-500 hover:bg-red-600 transition-all flex items-center gap-1.5">
              🚨 Hapus Massal ({selectedIds.length})
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="glass-card rounded-2xl p-4">
        <div className="flex flex-col md:flex-row gap-3 items-start md:items-center flex-wrap">
          <div className="relative flex-1 min-w-[200px]">
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(0); }}
              placeholder="Cari nama sekolah, SPPG, kecamatan..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-xl focus:outline-none"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }} />
          </div>
          <select value={filterSPPG} onChange={e => { setFilterSPPG(e.target.value); setPage(0); }}
            className="px-3 py-2 text-xs rounded-xl focus:outline-none cursor-pointer max-w-[200px]"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
            <option value="">Semua SPPG</option>
            {sppgNames.map(n => (
              <option key={n} value={n}>{n.replace('SPPG Kota Bandung ', '')}</option>
            ))}
          </select>
          <select value={filterKec} onChange={e => { setFilterKec(e.target.value); setPage(0); }}
            className="px-3 py-2 text-xs rounded-xl focus:outline-none cursor-pointer"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
            <option value="">Semua Kecamatan</option>
            {kecList.map(k => <option key={k} value={k}>{k}</option>)}
          </select>
          <select value={filterStatus} onChange={e => { setFilterStatus(e.target.value); setPage(0); }}
            className="px-3 py-2 text-xs rounded-xl focus:outline-none cursor-pointer"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
            <option value="">Semua Status</option>
            <option value="aktif">Aktif</option>
            <option value="tidak_aktif">Tidak Aktif</option>
          </select>
          <select value={filterKelengkapan} onChange={e => { setFilterKelengkapan(e.target.value); setPage(0); }}
            className="px-3 py-2 text-xs rounded-xl focus:outline-none cursor-pointer"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}>
            <option value="">Semua Kelengkapan</option>
            <option value="lengkap">✅ Data Lengkap</option>
            <option value="ada_masalah">⚠️ Ada Masalah</option>
            <option value="no_koord">📍 Tanpa Koordinat</option>
            <option value="no_alamat">🏠 Tanpa Alamat</option>
            <option value="no_siswa">👨‍🎓 Tanpa Jml Siswa</option>
            <option value="no_sppg">🏭 Tanpa SPPG Pengirim</option>
          </select>
          {(search || filterSPPG || filterKec || filterStatus || filterKelengkapan) && (
            <button onClick={() => { setSearch(''); setFilterSPPG(''); setFilterKec(''); setFilterStatus(''); setFilterKelengkapan(''); setPage(0); }}
              className="px-4 py-2 text-xs font-bold rounded-xl transition-all"
              style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
              Reset
            </button>
          )}
          <p className="text-[11px] ml-auto" style={{ color: 'var(--text-muted)' }}>
            {sorted.length} dari {sekolahData.length} sekolah
          </p>
        </div>
      </div>

      {/* Table */}
      <div className="glass-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ background: 'rgba(96,165,250,0.07)', borderBottom: '2px solid rgba(96,165,250,0.25)' }}>
                {canBulkDelete && (
                  <th className="py-3 px-3 text-center w-10">
                    <input
                      type="checkbox"
                      checked={allPageSelected}
                      onChange={handleSelectAll}
                      className="rounded cursor-pointer"
                    />
                  </th>
                )}
                <SortTh label="No"           sortKey="id"          {...colProps} />
                <SortTh label="Nama Sekolah" sortKey="nama"        {...colProps} />
                <SortTh label="SPPG Pengirim" sortKey="namaSPPG"   {...colProps} />
                <SortTh label="Kecamatan"    sortKey="kecamatan"   {...colProps} />
                <SortTh label="Kelurahan"    sortKey="kelurahan"   {...colProps} />
                <SortTh label="Status"       sortKey="isActive"    {...colProps} />
                <SortTh label="Jml Siswa"    sortKey="jumlahSiswa" {...colProps} />
                <th className="py-3 px-3 text-left text-[10px] uppercase tracking-wider font-black whitespace-nowrap" style={{ color: accentColor }}>
                  Koordinat (Lat, Lng)
                </th>
                <th className="py-3 px-3 text-left text-[10px] uppercase tracking-wider font-black" style={{ color: accentColor }}>
                  Alamat
                </th>
                <th className="py-3 px-3 text-left text-[10px] uppercase tracking-wider font-black whitespace-nowrap"
                  style={{ color: '#ef4444', minWidth: '150px' }}>
                  ⚠️ Kelengkapan Data
                </th>
              </tr>
            </thead>
            <tbody>
              {pageData.length === 0 ? (
                <tr>
                  <td colSpan={canBulkDelete ? 11 : 10} className="py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-3xl">🏫</span>
                      <span>Tidak ada data yang cocok</span>
                    </div>
                  </td>
                </tr>
              ) : pageData.map((s, i) => {
                const isSelected = selectedIds.includes(s.id);
                const rowBg = isSelected ? 'rgba(239,68,68,0.08)' : (i % 2 === 0 ? 'transparent' : 'rgba(96,165,250,0.02)');
                const isAktif = s.isActive !== false;
                return (
                  <tr key={s.id}
                    className="border-b transition-colors"
                    style={{ borderColor: 'var(--border-subtle)', background: rowBg }}>
                    {canBulkDelete && (
                      <td className="py-3 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => handleSelectRow(s.id)}
                          className="rounded cursor-pointer"
                        />
                      </td>
                    )}
                    <td className="py-3 px-3 text-[11px] font-mono" style={{ color: 'var(--text-muted)' }}>
                      {page * PAGE_SIZE + i + 1}
                    </td>
                    <td className="py-3 px-3 max-w-[200px]">
                      <p className="font-semibold text-xs leading-snug truncate" title={s.nama} style={{ color: 'var(--text-primary)' }}>
                        {s.nama}
                      </p>
                    </td>
                    <td className="py-3 px-3 text-xs max-w-[180px]" style={{ color: 'var(--text-secondary)' }}>
                      {s.namaSPPG ? (
                        <span className="truncate block" title={s.namaSPPG}>{s.namaSPPG.replace('SPPG Kota Bandung ', '')}</span>
                      ) : (
                        <span className="italic opacity-50 text-red-400">— Tanpa SPPG —</span>
                      )}
                    </td>
                    <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{s.kecamatan}</td>
                    <td className="py-3 px-3 text-xs" style={{ color: 'var(--text-muted)' }}>{s.kelurahan || '—'}</td>
                    <td className="py-3 px-3">
                      <StatusBadge active={isAktif} />
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-xs font-bold" style={{ color: accentColor }}>
                        {(s.jumlahSiswa || 0).toLocaleString('id-ID')}
                        <span className="font-normal text-[10px] ml-1" style={{ color: 'var(--text-muted)' }}>siswa</span>
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <CoordCell lat={s.lat} lng={s.lng} />
                    </td>
                    <td className="py-3 px-3 text-xs max-w-[160px]" style={{ color: 'var(--text-muted)' }}>
                      {s.alamat
                        ? <span className="truncate block" title={s.alamat}>{s.alamat}</span>
                        : <span className="italic opacity-50">—</span>}
                    </td>
                    <td className="py-3 px-3" style={{ minWidth: '150px' }}>
                      <DataStatusBadges row={s} type="sekolah" />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <div className="px-4 pb-4">
          <Pagination page={page} total={totalPages} onSet={setPage} />
        </div>
      </div>

      {/* Confirmation Modal Bulk Delete Sekolah */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(4px)' }}>
          <div className="glass-card rounded-2xl p-6 max-w-md w-full relative space-y-4 border border-red-500/30 shadow-2xl" style={{ background: 'var(--bg-surface)' }}>
            <h3 className="text-sm font-bold text-red-500 flex items-center gap-2">
              🚨 Konfirmasi Hapus Massal Sekolah / Sasaran
            </h3>
            <p className="text-xs text-gray-300 leading-relaxed">
              Apakah Anda yakin ingin menghapus <strong className="text-red-400 font-extrabold">{selectedIds.length} Sekolah</strong> yang dipilih?
              Data akan di-soft-delete dan dapat dipulihkan melalui fitur PITR Backup.
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setShowConfirmModal(false)}
                className="w-1/2 py-2.5 rounded-xl text-xs font-bold border"
                style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                Batal
              </button>
              <button
                onClick={handleBulkDelete}
                disabled={deleting}
                className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-white bg-red-500 hover:bg-red-600 transition-all shadow-lg">
                {deleting ? 'Menghapus...' : 'Ya, Hapus Massal'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT: StatusTablePage
// ══════════════════════════════════════════════════════════════════════════════
export default function StatusTablePage() {
  const { sppgData = [], sekolahData = [], sppgBebanMap = {} } = useDataWarehouse();
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('SPPG');

  const isKepala = user?.role === 'Kepala SPPG';

  const visibleSPPGForTable = useMemo(() => {
    if (!sppgData) return [];
    if (isKepala && user?.username) {
      const q = user.username.toLowerCase();
      return sppgData.filter(s => (s.namaKa || '').toLowerCase().includes(q));
    }
    return sppgData;
  }, [sppgData, isKepala, user]);

  const visibleSekolahForTable = useMemo(() => {
    if (!sekolahData) return [];
    if (isKepala && visibleSPPGForTable.length > 0) {
      const sppgNames = new Set(visibleSPPGForTable.map(s => s.nama));
      return sekolahData.filter(s => sppgNames.has(s.namaSPPG));
    }
    return sekolahData;
  }, [sekolahData, visibleSPPGForTable, isKepala]);

  return (
    <div className="space-y-5">
      {/* Kepala SPPG restricted view banner */}
      {isKepala && (
        <div className="flex items-start gap-3 px-4 py-3 rounded-2xl text-sm"
          style={{ background: 'rgba(245,158,11,0.08)', border: '1px solid rgba(245,158,11,0.25)', color: '#F59E0B' }}>
          <svg className="w-4 h-4 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
          </svg>
          <div>
            <p className="font-bold text-xs">Mode Kepala SPPG — Tampilan Terbatas</p>
            <p className="text-[11px] mt-0.5 opacity-80">
              Anda hanya dapat melihat data SPPG yang Anda kepalai ({visibleSPPGForTable.length} SPPG)
              dan {visibleSekolahForTable.length} sekolah yang dinaunginya.
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
            Status Data Operasional
          </h3>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Pantau status kelengkapan data, hapus massal, dan operasional{' '}
            {isKepala ? 'SPPG Anda' : 'seluruh SPPG dan Sekolah'}
          </p>
        </div>
        {/* Tab toggle */}
        <div className="flex rounded-xl overflow-hidden" style={{ border: '1px solid var(--border-subtle)' }}>
          {['SPPG', 'Sekolah'].map(tab => (
            <button key={tab} onClick={() => setActiveTab(tab)}
              className="px-5 py-2 text-xs font-bold transition-all"
              style={{
                background: activeTab === tab
                  ? (tab === 'SPPG' ? 'rgba(212,175,55,0.2)' : 'rgba(96,165,250,0.2)')
                  : 'transparent',
                color: activeTab === tab
                  ? (tab === 'SPPG' ? '#D4AF37' : '#60A5FA')
                  : 'var(--text-muted)',
                borderRight: tab === 'SPPG' ? '1px solid var(--border-subtle)' : 'none',
              }}>
              {tab === 'SPPG'
                ? `🏭 SPPG${isKepala ? ` (${visibleSPPGForTable.length})` : ''}`
                : `🏫 Sekolah${isKepala ? ` (${visibleSekolahForTable.length})` : ''}`}
            </button>
          ))}
        </div>
      </div>

      {/* Empty state untuk Kepala SPPG yang belum ter-assign */}
      {isKepala && visibleSPPGForTable.length === 0 && (
        <div className="glass-card rounded-2xl p-10 text-center">
          <p className="text-4xl mb-3">🔒</p>
          <p className="font-bold text-sm mb-1" style={{ color: 'var(--text-primary)' }}>
            SPPG Belum Ter-assign
          </p>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Akun Anda ({user?.username}) belum dikaitkan dengan SPPG manapun.
            Hubungi Admin untuk pengaturan akses.
          </p>
        </div>
      )}

      {/* Tab content */}
      {!(isKepala && visibleSPPGForTable.length === 0) && (
        activeTab === 'SPPG'
          ? <SPPGStatusTable    sppgData={visibleSPPGForTable}       sppgBebanMap={sppgBebanMap} />
          : <SekolahStatusTable sekolahData={visibleSekolahForTable} sppgData={visibleSPPGForTable} />
      )}
    </div>
  );
}
