// ImportPreviewModal.jsx — Modal pratinjau data impor Excel sebelum disinkronkan ke database PostgreSQL
// Menampilkan tab lembar kerja (Distribusi, Buruan SAE, Pasar, Koperasi) beserta paginasi dan peringatan validasi

import React, { useState, useMemo, useCallback, useRef, useEffect } from 'react';
import ImportProgressBar from './ImportProgressBar';

// Column definitions per sheet

const DISTRIBUSI_COLS = [
  { key: 'sppg_nama', label: 'Nama SPPG', group: 'sppg', width: 200 },
  { key: 'sppg_nama_yayasan', label: 'Nama Yayasan', group: 'sppg', width: 160 },
  { key: 'sppg_alamat', label: 'Alamat SPPG', group: 'sppg', width: 180 },
  { key: 'sppg_latitude', label: 'Lat SPPG', group: 'sppg', width: 100 },
  { key: 'sppg_longitude', label: 'Lng SPPG', group: 'sppg', width: 100 },
  { key: 'sppg_email_kepala', label: 'Email KA SPPG', group: 'sppg', width: 160 },
  { key: 'sppg_nohp_kepala', label: 'No HP KA SPPG', group: 'sppg', width: 120 },
  { key: 'sppg_kecamatan', label: 'Kecamatan SPPG', group: 'sppg', width: 120 },
  { key: 'sppg_kelurahan', label: 'Kelurahan SPPG', group: 'sppg', width: 140 },
  { key: 'sasaran_nama', label: 'Nama Sekolah', group: 'sasaran', width: 200 },
  { key: 'sasaran_alamat', label: 'Alamat Sekolah', group: 'sasaran', width: 180 },
  { key: 'sasaran_latitude', label: 'Lat Sekolah', group: 'sasaran', width: 100 },
  { key: 'sasaran_longitude', label: 'Lng Sekolah', group: 'sasaran', width: 100 },
  { key: 'sasaran_kecamatan', label: 'Kecamatan Sek.', group: 'sasaran', width: 120 },
  { key: 'sasaran_kelurahan', label: 'Kelurahan Sek.', group: 'sasaran', width: 140 },
  { key: 'sasaran_jumlah_porsi', label: 'Jumlah Siswa', group: 'sasaran', width: 100 },
  { key: 'sppg_total_siswa', label: 'Total Siswa', group: 'sasaran', width: 100 },
  { key: 'sasaran_tanggal_pemberian', label: 'Tgl Pemberian', group: 'sasaran', width: 120 },
  { key: 'sasaran_isactive', label: 'Status Aktif', group: 'sasaran', width: 100 },
];

const BURUAN_COLS = [
  { key: 'nama', label: 'Nama Kelompok', group: 'master', width: 200 },
  { key: 'alamat', label: 'Alamat', group: 'master', width: 200 },
  { key: 'kelurahan', label: 'Kelurahan', group: 'master', width: 140 },
  { key: 'kecamatan', label: 'Kecamatan', group: 'master', width: 140 },
  { key: 'latitude', label: 'Lat', group: 'master', width: 100 },
  { key: 'longitude', label: 'Lng', group: 'master', width: 100 },
  { key: 'jenis', label: 'Jenis', group: 'slave', width: 150 },
  { key: 'komoditi', label: 'Komoditi', group: 'slave', width: 150 },
  { key: 'total', label: 'Total Dihasilkan', group: 'slave', width: 150 },
];

const SIMPLE_COLS = [
  { key: 'nama', label: 'Nama', group: 'main', width: 220 },
  { key: 'alamat', label: 'Alamat', group: 'main', width: 200 },
  { key: 'kecamatan', label: 'Kecamatan', group: 'main', width: 150 },
  { key: 'kelurahan', label: 'Kelurahan', group: 'main', width: 150 },
  { key: 'latitude', label: 'Latitude', group: 'main', width: 110 },
  { key: 'longitude', label: 'Longitude', group: 'main', width: 110 },
];

const TABS = [
  { id: 'distribusi', label: 'Distribusi', color: '#3B82F6', bgColor: 'rgba(59,130,246,0.12)' },
  { id: 'buruanSae', label: 'Buruan SAE', color: '#10B981', bgColor: 'rgba(16,185,129,0.12)' },
  { id: 'pasar', label: 'Pasar', color: '#F59E0B', bgColor: 'rgba(245,158,11,0.12)' },
  { id: 'koperasi', label: 'Koperasi', color: '#8B5CF6', bgColor: 'rgba(139,92,246,0.12)' },
];

// Editable cell component

function EditableCell({ value, onChange, colKey }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');

  const startEdit = () => {
    setDraft(value === null || value === undefined ? '' : String(value));
    setEditing(true);
  };

  const commitEdit = () => {
    let finalVal = draft.trim() === '' ? null : draft.trim();
    if (['latitude', 'longitude', 'sppg_latitude', 'sppg_longitude', 'sasaran_latitude', 'sasaran_longitude'].includes(colKey)) {
      finalVal = finalVal !== null ? parseFloat(finalVal) : null;
    }
    if (['sasaran_jumlah_porsi', 'sppg_total_siswa', 'total'].includes(colKey)) {
      finalVal = finalVal !== null ? parseFloat(finalVal) : null;
    }
    onChange(finalVal);
    setEditing(false);
  };

  if (editing) {
    return (
      <input
        autoFocus
        value={draft}
        onChange={e => setDraft(e.target.value)}
        onBlur={commitEdit}
        onKeyDown={e => { if (e.key === 'Enter') commitEdit(); if (e.key === 'Escape') setEditing(false); }}
        style={{
          width: '100%', padding: '2px 6px', fontSize: 11,
          border: '1.5px solid #3B82F6', borderRadius: 4,
          background: 'var(--bg-elevated, #fff)',
          color: 'var(--text-primary, #111)',
          outline: 'none',
        }}
      />
    );
  }

  const displayVal = value === null || value === undefined ? '' : String(value);
  const isEmpty = displayVal === '';

  // Untuk tanggal, bisa diformat
  let formatted = displayVal;
  if (!isEmpty && colKey === 'sasaran_tanggal_pemberian' && displayVal.length > 10) {
    formatted = displayVal.substring(0, 10);
  }

  return (
    <span
      onClick={startEdit}
      title="Klik untuk edit"
      style={{
        display: 'block', width: '100%', cursor: 'text',
        color: isEmpty ? '#9CA3AF' : 'inherit',
        fontStyle: isEmpty ? 'italic' : 'normal',
        minHeight: 16,
        userSelect: 'none',
      }}
    >
      {isEmpty ? '—' : formatted}
    </span>
  );
}

// Data table for a single tab
const PAGE_SIZE = 50;

function DataTable({ rows, cols, tabId, tabColor, page = 0, onPageChange, onUpdateRow }) {
  const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(0, page), totalPages - 1);

  // Jika data berkurang sehingga page melebihi batas, sinkronkan ke safePage
  useEffect(() => {
    if (page !== safePage && onPageChange) {
      onPageChange(safePage);
    }
  }, [page, safePage, onPageChange]);

  const pageRows = rows.slice(safePage * PAGE_SIZE, (safePage + 1) * PAGE_SIZE);

  const isDistrib = tabId === 'distribusi';
  const isBuruan = tabId === 'buruanSae';
  const sppgCols = cols.filter(c => c.group === 'sppg');
  const sasaranCols = cols.filter(c => c.group === 'sasaran');
  const masterCols = cols.filter(c => c.group === 'master');
  const slaveCols = cols.filter(c => c.group === 'slave');

  // Menghitung rowSpan untuk penggabungan sel visual (Buruan SAE & Distribusi)
  const rowSpans = useMemo(() => {
    const spans = new Array(pageRows.length).fill(1);
    const skipMaster = new Array(pageRows.length).fill(false);
    const masterIndices = new Array(pageRows.length).fill(1);

    if (!isBuruan && !isDistrib) {
      return { spans, skipMaster, masterIndices: pageRows.map((_, i) => safePage * PAGE_SIZE + i + 1) };
    }

    const getGroupKey = (r) => {
      if (!r) return '';
      if (isBuruan) {
        const n = String(r.nama || '').trim().toLowerCase();
        const a = String(r.alamat || '').trim().toLowerCase();
        const kel = String(r.kelurahan || '').trim().toLowerCase();
        const kec = String(r.kecamatan || '').trim().toLowerCase();
        return `${n}:::${a}:::${kel}:::${kec}`;
      }
      if (isDistrib) return String(r.sppg_nama || '').trim().toLowerCase();
      return '';
    };

    // Hitung nomor urut kelompok global (untuk #)
    let groupCounter = 1;
    for (let i = 0; i < safePage * PAGE_SIZE; i++) {
      if (i === 0 || getGroupKey(rows[i]) !== getGroupKey(rows[i - 1])) {
        groupCounter++;
      }
    }

    let i = 0;
    while (i < pageRows.length) {
      const currentKey = getGroupKey(pageRows[i]);
      let count = 1;
      while (i + count < pageRows.length && getGroupKey(pageRows[i + count]) === currentKey) {
        count++;
      }
      spans[i] = count;
      masterIndices[i] = groupCounter++;
      for (let j = 1; j < count; j++) {
        skipMaster[i + j] = true;
      }
      i += count;
    }

    return { spans, skipMaster, masterIndices };
  }, [pageRows, rows, safePage, isBuruan, isDistrib]);

  return (
    <div style={{ overflow: 'auto', maxHeight: '55vh' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11, minWidth: cols.reduce((s, c) => s + (c.width || 120), 0) }}>
        <thead style={{ position: 'sticky', top: 0, zIndex: 2 }}>
          {isDistrib && (
            <tr>
              <th colSpan={sppgCols.length + 1} style={{ padding: '4px 8px', background: 'rgba(59,130,246,0.8)', color: '#fff', fontSize: 10, fontWeight: 700, textAlign: 'center', border: '1px solid rgba(255,255,255,0.2)' }}>
                📦 Data SPPG / Dapur
              </th>
              <th colSpan={sasaranCols.length} style={{ padding: '4px 8px', background: 'rgba(16,185,129,0.8)', color: '#fff', fontSize: 10, fontWeight: 700, textAlign: 'center', border: '1px solid rgba(255,255,255,0.2)' }}>
                🏫 Data Sekolah / Sasaran
              </th>
            </tr>
          )}
          {isBuruan && (
            <tr>
              <th colSpan={masterCols.length + 1} style={{ padding: '4px 8px', background: 'rgba(59,130,246,0.8)', color: '#fff', fontSize: 10, fontWeight: 700, textAlign: 'center', border: '1px solid rgba(255,255,255,0.2)' }}>
                🌱 Data Kelompok
              </th>
              <th colSpan={slaveCols.length} style={{ padding: '4px 8px', background: 'rgba(16,185,129,0.8)', color: '#fff', fontSize: 10, fontWeight: 700, textAlign: 'center', border: '1px solid rgba(255,255,255,0.2)' }}>
                🥕 Data Komoditi
              </th>
            </tr>
          )}
          <tr>
            <th style={{ padding: '3px 6px', fontSize: 9, background: 'var(--bg-elevated)', color: 'var(--text-muted)', width: 40, textAlign: 'center', border: '1px solid var(--border-subtle)' }}>#</th>
            {cols.map(col => {
              let bg = 'var(--bg-elevated)';
              let color = tabColor;
              if (col.group === 'sppg' || col.group === 'master') { bg = 'rgba(59,130,246,0.08)'; color = '#3B82F6'; }
              if (col.group === 'sasaran' || col.group === 'slave') { bg = 'rgba(16,185,129,0.08)'; color = '#10B981'; }
              return (
                <th key={col.key} style={{
                  padding: '4px 8px', minWidth: col.width, textAlign: 'left', fontWeight: 700,
                  fontSize: 9, textTransform: 'uppercase', letterSpacing: '0.05em',
                  background: bg, color: color,
                  border: '1px solid var(--border-subtle)', whiteSpace: 'nowrap',
                }}>
                  {col.label}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {pageRows.map((row, ri) => {
            const absIdx = safePage * PAGE_SIZE + ri;
            const isMasterStart = !rowSpans.skipMaster[ri];
            const currentSpan = rowSpans.spans[ri] || 1;

            return (
              <tr key={absIdx} style={{ background: row._is_duplicate ? 'rgba(245,158,11,0.1)' : (absIdx % 2 === 0 ? 'transparent' : 'rgba(0,0,0,0.02)') }}>
                {(isBuruan || isDistrib) ? (
                  isMasterStart && (
                    <td rowSpan={currentSpan} style={{
                      padding: '3px 6px', textAlign: 'center', fontSize: 9, fontWeight: 700,
                      color: 'var(--text-muted)', border: '1px solid var(--border-subtle)',
                      verticalAlign: 'middle', background: 'var(--bg-elevated)',
                    }}>
                      {rowSpans.masterIndices[ri]}
                    </td>
                  )
                ) : (
                  <td style={{ padding: '3px 6px', textAlign: 'center', fontSize: 9, color: 'var(--text-muted)', border: '1px solid var(--border-subtle)' }}>
                    {absIdx + 1}
                  </td>
                )}
                {cols.map(col => {
                  const isMasterCol = (isBuruan && col.group === 'master') || (isDistrib && col.group === 'sppg');

                  if (isMasterCol && !isMasterStart) {
                    return null;
                  }

                  let bg = 'transparent';
                  if (col.group === 'sppg' || col.group === 'master') bg = 'rgba(59,130,246,0.03)';
                  if (col.group === 'sasaran' || col.group === 'slave') bg = 'rgba(16,185,129,0.03)';
                  return (
                    <td key={col.key} rowSpan={isMasterCol ? currentSpan : 1} style={{
                      padding: '2px 6px', border: '1px solid var(--border-subtle)', background: bg,
                      verticalAlign: isMasterCol ? 'middle' : 'top',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <EditableCell
                            value={row[col.key]}
                            colKey={col.key}
                            onChange={val => onUpdateRow(absIdx, col.key, val)}
                          />
                        </div>
                        {col.key === 'sasaran_nama' && row._is_duplicate && (
                          <span
                            title={row._dup_reason || 'Sekolah terdaftar di lebih dari satu SPPG atau baris duplikat'}
                            style={{
                              flexShrink: 0,
                              padding: '1px 5px',
                              fontSize: 8.5,
                              fontWeight: 700,
                              borderRadius: 4,
                              background: '#FEF3C7',
                              color: '#B45309',
                              border: '1px solid #FCD34D',
                              cursor: 'help',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            ⚠️ Duplikat
                          </span>
                        )}
                      </div>
                    </td>
                  );
                })}
              </tr>
            );
          })}
          {rows.length === 0 && (
            <tr>
              <td colSpan={cols.length + 1} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
                Tidak ada data di sheet ini
              </td>
            </tr>
          )}
        </tbody>
      </table>

      {totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderTop: '1px solid var(--border-subtle)' }}>
          <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
            Hal {safePage + 1} / {totalPages} ({rows.length} baris total)
          </span>
          <div style={{ display: 'flex', gap: 4 }}>
            <button disabled={safePage === 0} onClick={() => onPageChange(safePage - 1)} style={paginBtnStyle(false, safePage === 0)}>‹</button>
            <button disabled={safePage >= totalPages - 1} onClick={() => onPageChange(safePage + 1)} style={paginBtnStyle(false, safePage >= totalPages - 1)}>›</button>
          </div>
        </div>
      )}
    </div>
  );
}

function paginBtnStyle(active, disabled) {
  return {
    padding: '3px 10px', borderRadius: 6, fontSize: 11, fontWeight: 700, cursor: disabled ? 'not-allowed' : 'pointer',
    background: active ? 'var(--accent-blue)' : 'var(--bg-elevated)',
    color: active ? '#fff' : 'var(--text-primary)',
    border: '1px solid var(--border-subtle)',
    opacity: disabled ? 0.4 : 1,
  };
}

// Main Modal Component

export default function ImportPreviewModal({ payload, warnings, onConfirm, onClose, importing }) {
  const [activeTab, setActiveTab] = useState('distribusi');
  const [importStatus, setImportStatus] = useState('idle'); // 'idle' | 'processing' | 'success' | 'error'
  const [progress, setProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('prep');
  const [importResult, setImportResult] = useState(null);
  const [importError, setImportError] = useState(null);
  const timersRef = useRef([]);

  // Menyimpan posisi halaman terakhir untuk masing-masing tab secara independen
  const [tabPages, setTabPages] = useState({
    distribusi: 0,
    buruanSae: 0,
    pasar: 0,
    koperasi: 0,
  });

  const handlePageChange = useCallback((newPage) => {
    setTabPages(prev => ({
      ...prev,
      [activeTab]: newPage,
    }));
  }, [activeTab]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach(t => clearTimeout(t));
    };
  }, []);

  const [data, setData] = useState(() => ({
    distribusi: [...(payload.distribusi || []).map(r => ({ ...r }))],
    buruanSae: [...(payload.buruanSae || []).map(r => ({ ...r }))],
    pasar: [...(payload.pasar || []).map(r => ({ ...r }))],
    koperasi: [...(payload.koperasi || []).map(r => ({ ...r }))],
  }));

  const handleUpdateRow = useCallback((tabId, rowIdx, colKey, val) => {
    setData(prev => {
      const updated = [...prev[tabId]];
      updated[rowIdx] = { ...updated[rowIdx], [colKey]: val };
      return { ...prev, [tabId]: updated };
    });
  }, []);

  const handleConfirm = useCallback(async () => {
    setImportStatus('processing');
    setProgress(15);
    setCurrentStep('prep');
    setImportError(null);

    timersRef.current.forEach(t => clearTimeout(t));
    timersRef.current = [];

    timersRef.current.push(setTimeout(() => {
      setProgress(35);
      setCurrentStep('distribusi');
    }, 250));

    timersRef.current.push(setTimeout(() => {
      setProgress(60);
      setCurrentStep('buruan');
    }, 550));

    timersRef.current.push(setTimeout(() => {
      setProgress(80);
      setCurrentStep('pasar_kop');
    }, 850));

    timersRef.current.push(setTimeout(() => {
      setProgress(92);
      setCurrentStep('finalize');
    }, 1150));

    try {
      const res = await onConfirm({ ...payload, ...data });
      timersRef.current.forEach(t => clearTimeout(t));
      setProgress(100);
      setCurrentStep('finalize');
      setImportResult(res?.results || null);
      setImportStatus('success');
    } catch (err) {
      timersRef.current.forEach(t => clearTimeout(t));
      setImportStatus('error');
      setImportError(err.message || 'Terjadi kesalahan saat menyimpan data ke database.');
    }
  }, [data, onConfirm, payload]);

  const uniqueBuruanCount = useMemo(() => {
    return new Set(
      (payload?.buruanSae || [])
        .map(r => {
          const n = (r.nama || '').trim().toLowerCase();
          const a = (r.alamat || '').trim().toLowerCase();
          const kel = (r.kelurahan || '').trim().toLowerCase();
          const kec = (r.kecamatan || '').trim().toLowerCase();
          return `${n}:::${a}:::${kel}:::${kec}`;
        })
        .filter(k => k !== '::::::')
    ).size;
  }, [payload?.buruanSae]);

  const uniqueSppgCount = useMemo(() => {
    return new Set((payload?.distribusi || []).map(r => (r.sppg_nama || '').trim().toLowerCase()).filter(Boolean)).size;
  }, [payload?.distribusi]);

  const counts = useMemo(() => ({
    distribusi: data.distribusi.length,
    buruanSae: data.buruanSae.length,
    pasar: data.pasar.length,
    koperasi: data.koperasi.length,
  }), [data]);

  const activeTabDef = TABS.find(t => t.id === activeTab);
  let cols = SIMPLE_COLS;
  if (activeTab === 'distribusi') cols = DISTRIBUSI_COLS;
  if (activeTab === 'buruanSae') cols = BURUAN_COLS;

  const rows = data[activeTab];

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 1000,
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(4px)',
      padding: '16px',
    }}>
      {importStatus !== 'idle' ? (
        <ImportProgressBar
          progress={progress}
          currentStep={currentStep}
          isSuccess={importStatus === 'success'}
          error={importError}
          result={importResult}
          onClose={importStatus === 'success' ? onClose : () => setImportStatus('idle')}
          onRetry={handleConfirm}
        />
      ) : (
        <div style={{
          width: 'min(96vw, 1200px)', maxHeight: '90vh',
          display: 'flex', flexDirection: 'column',
          background: 'var(--bg-surface, #fff)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 20, overflow: 'hidden',
          boxShadow: '0 25px 60px rgba(0,0,0,0.35)',
        }}>

          <div style={{ padding: '16px 24px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: 15, fontWeight: 800, color: 'var(--text-primary)' }}>
                📋 Preview Data Import
              </h2>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: 'var(--text-muted)' }}>
                Periksa dan edit data sebelum disimpan ke database. Klik sel untuk mengedit.
              </p>
            </div>
            <button onClick={onClose} disabled={importing} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18, color: 'var(--text-muted)', padding: '4px 8px' }}>✕</button>
          </div>

          {warnings?.length > 0 && (
            <div style={{ padding: '10px 24px', background: 'rgba(245,158,11,0.08)', borderBottom: '1px solid rgba(245,158,11,0.25)', flexShrink: 0, maxHeight: '110px', overflowY: 'auto' }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: '#B45309', marginBottom: 4, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>⚠️ Peringatan Validasi & Duplikasi Data:</span>
              </div>
              {warnings.map((w, i) => (
                <p key={i} style={{ margin: '2px 0', fontSize: 10.5, color: '#92400E', lineHeight: 1.4 }}>• {w}</p>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 0, borderBottom: '1px solid var(--border-subtle)', flexShrink: 0 }}>
            {TABS.map(tab => {
              const active = activeTab === tab.id;
              return (
                <button key={tab.id} onClick={() => setActiveTab(tab.id)} style={{
                  padding: '10px 18px', fontSize: 12, fontWeight: active ? 800 : 600, cursor: 'pointer',
                  background: active ? tab.bgColor : 'transparent',
                  color: active ? tab.color : 'var(--text-muted)',
                  border: 'none', borderBottom: active ? `2.5px solid ${tab.color}` : '2.5px solid transparent',
                  transition: 'all 0.15s', display: 'flex', alignItems: 'center', gap: 6,
                }}>
                  {tab.label}
                  <span style={{
                    fontSize: 10, fontWeight: 700, padding: '1px 7px', borderRadius: 20,
                    background: active ? tab.color : 'var(--bg-elevated)',
                    color: active ? '#fff' : 'var(--text-muted)',
                  }}>
                    {counts[tab.id]}
                  </span>
                </button>
              );
            })}
          </div>

          <div style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
            <DataTable
              rows={rows}
              cols={cols}
              tabId={activeTab}
              tabColor={activeTabDef?.color}
              page={tabPages[activeTab] || 0}
              onPageChange={handlePageChange}
              onUpdateRow={(rowIdx, colKey, val) => handleUpdateRow(activeTab, rowIdx, colKey, val)}
            />
          </div>

          <div style={{
            padding: '12px 24px', borderTop: '1px solid var(--border-subtle)',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            background: 'var(--bg-surface)', flexShrink: 0,
          }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
              Total: <strong style={{ color: 'var(--text-secondary)' }}>{counts.distribusi}</strong> distribusi ({uniqueSppgCount} SPPG) · <strong>{uniqueBuruanCount}</strong> kelompok buruan SAE ({counts.buruanSae} komoditi) · <strong>{counts.pasar}</strong> pasar · <strong>{counts.koperasi}</strong> koperasi
            </div>
            <div style={{ display: 'flex', gap: 10 }}>
              <button type="button" onClick={onClose} disabled={importing} style={{
                padding: '8px 20px', borderRadius: 10, fontSize: 12, fontWeight: 700, cursor: 'pointer',
                background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)',
                color: 'var(--text-secondary)', opacity: importing ? 0.5 : 1,
              }}>
                Batal
              </button>
              <button type="button" onClick={handleConfirm} disabled={importing} style={{
                padding: '8px 24px', borderRadius: 10, fontSize: 12, fontWeight: 800, cursor: 'pointer',
                background: importing ? 'rgba(59,130,246,0.5)' : '#3B82F6',
                color: '#fff', border: 'none',
                display: 'flex', alignItems: 'center', gap: 8,
                opacity: importing ? 0.75 : 1,
              }}>
                {importing && (
                  <svg style={{ animation: 'spin 1s linear infinite', width: 14, height: 14 }} fill="none" viewBox="0 0 24 24">
                    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" opacity="0.25" />
                    <path fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" opacity="0.75" />
                  </svg>
                )}
                {importing ? 'Mengimpor...' : '✅ Import ke Database'}
              </button>
            </div>
          </div>
        </div>
      )}
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  );
}
