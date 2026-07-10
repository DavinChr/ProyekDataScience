/**
 * FloatingInfoPanel.jsx
 * ─────────────────────────────────────────────────────────────────────────────
 * Glassmorphism side panel yang tampil saat user klik/hover marker di peta.
 * Menampilkan:  Foto • Nama & Alamat • Detail Kapasitas/Siswa
 *               Status Operasional • Nama PJ • Garis distribusi info
 * ─────────────────────────────────────────────────────────────────────────────
 */

import React, { useEffect, useRef } from 'react';
import { useDataWarehouse } from '../context/DataWarehouse';

// ── Badge colours per category ─────────────────────────────────────────────
const CAT_COLOR = {
  SPPG:      { bg: 'bg-amber-500/20',   text: 'text-amber-400',   dot: 'bg-amber-400'   },
  Sekolah:   { bg: 'bg-blue-500/20',    text: 'text-blue-400',    dot: 'bg-blue-400'    },
  BuruanSAE: { bg: 'bg-emerald-500/20', text: 'text-emerald-400', dot: 'bg-emerald-400' },
  Pasar:     { bg: 'bg-orange-500/20',  text: 'text-orange-400',  dot: 'bg-orange-400' },
  Koperasi:  { bg: 'bg-red-500/20',     text: 'text-red-400',     dot: 'bg-red-400' },
};

// ── Status pill ────────────────────────────────────────────────────────────
const StatusPill = ({ active }) => (
  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
    active ? 'bg-green-500/15 text-green-400' : 'bg-red-500/15 text-red-400'
  }`}>
    <span className={`w-1.5 h-1.5 rounded-full ${active ? 'bg-green-400 animate-pulse' : 'bg-red-400'}`} />
    {active ? 'Aktif' : 'Tidak Aktif'}
  </span>
);

// ── Info row ───────────────────────────────────────────────────────────────
const InfoRow = ({ icon, label, value, valueClass = '' }) => (
  <div className="flex items-start gap-3 py-2.5 border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
    <span className="mt-0.5 text-[var(--accent-blue)] flex-shrink-0">{icon}</span>
    <div className="min-w-0 flex-1">
      <p className="text-[9px] font-black uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>{label}</p>
      <p className={`text-sm font-semibold leading-snug mt-0.5 ${valueClass}`} style={!valueClass ? { color: 'var(--text-primary)' } : {}}>{value || '—'}</p>
    </div>
  </div>
);

// ── Icons ──────────────────────────────────────────────────────────────────
const icons = {
  location: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg>,
  person:   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/></svg>,
  food:     <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/></svg>,
  capacity: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"/></svg>,
  school:   <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z"/><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"/></svg>,
  route:    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"/></svg>,
  clock:    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>,
  close:    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12"/></svg>,
};

// ─────────────────────────────────────────────────────────────────────────────
export default function FloatingInfoPanel({ onDismiss }) {
  const { selectedEntity, clearSelected, relationsData, metrikSPPG, sppgBebanMap, getSPPGSisaKapasitas } = useDataWarehouse();
  const panelRef = useRef(null);

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') clearSelected(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [clearSelected]);

  if (!selectedEntity) return null;

  const { type, data, lineCount } = selectedEntity;
  const catStyle = CAT_COLOR[type] || CAT_COLOR.Sekolah;

  // ── Enrich data per type ─────────────────────────────────────────────────
  let metrik = null;
  if (type === 'SPPG') {
    metrik = metrikSPPG.find(m => m.namaSPPG === data.nama);
  }

  // Sekolah: find the relation for extra info
  let relInfo = null;
  if (type === 'Sekolah') {
    relInfo = relationsData.find(r => r.namaSekolah === data.nama);
  }

  // ── Capacity progress (SPPG only) ────────────────────────────────────────
  const beban  = type === 'SPPG' ? (sppgBebanMap[data.nama] || 0) : 0;
  const maxKap = type === 'SPPG' ? 4000 : 0;
  const pct    = maxKap > 0 ? Math.min((beban / maxKap) * 100, 100) : 0;

  return (
    <>
      {/* Backdrop (click to close) */}
      <div
        className="fixed inset-0 z-[900]"
        onClick={() => { clearSelected(); onDismiss?.(); }}
        style={{ background: 'transparent' }}
      />

      {/* Panel - LEFT side, anchored top so it never overflows bottom */}
      <div
        ref={panelRef}
        className="panel-enter floating-panel fixed z-[901] flex flex-col"
        style={{
          left: 16,
          top: 90,
          width: 300,
          maxHeight: 'calc(100vh - 100px)',
          borderRadius: 24,
          overflow: 'hidden',
        }}
      >
        {/* ── Compact header strip ─────────────────────────────────────────── */}
        <div className="relative flex-shrink-0 px-4 pt-4 pb-3" style={{ background: 'var(--bg-elevated)' }}>
          {/* Category badge */}
          <div className="flex items-center justify-between mb-2">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${catStyle.bg} ${catStyle.text}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${catStyle.dot}`} />
              {type}
            </span>
            {/* Close button */}
            <button
              onClick={() => { clearSelected(); onDismiss?.(); }}
              className="w-7 h-7 rounded-full flex items-center justify-center transition-all"
              style={{ background: 'rgba(0,0,0,0.12)', color: 'var(--text-primary)' }}
            >
              {icons.close}
            </button>
          </div>
          {/* Name */}
          <h2 className="text-sm font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
            {data.nama}
          </h2>
          {type === 'SPPG' && data.namaKa && (
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>PJ: <span style={{ color: 'var(--text-secondary)' }}>{data.namaKa}</span></p>
          )}
          <div className="mt-2">
            <StatusPill active={data.isActive !== false} />
          </div>
          {lineCount > 0 && (
            <div className="mt-2 px-2.5 py-1 rounded-full inline-flex items-center gap-1.5 text-[10px] font-bold"
              style={{ background: 'rgba(52,211,153,0.18)', color: '#34D399', border: '1px solid rgba(52,211,153,0.35)' }}>
              {lineCount} jalur distribusi aktif
            </div>
          )}
        </div>

        {/* ── Scrollable content ───────────────────────────────────────────── */}
        <div className="flex-1 overflow-y-auto p-4 space-y-0.5">

          {/* Info rows */}
          {data.alamat && (
            <InfoRow icon={icons.location} label="Alamat" value={data.alamat} />
          )}
          {data.kecamatan && (
            <InfoRow icon={icons.location} label="Kecamatan" value={data.kecamatan} />
          )}

          {/* ── SPPG specific ─────────────────────────────────────── */}
          {type === 'SPPG' && (
            <>
              <InfoRow
                icon={icons.food}
                label="Total Porsi Dilayani"
                value={beban.toLocaleString('id-ID') + ' porsi/hari'}
                valueClass="text-amber-400 font-bold"
              />
              {metrik && (
                <>
                  <InfoRow icon={icons.school} label="Jumlah Sekolah" value={`${metrik.jumlahSekolah} sekolah`} />
                  <InfoRow icon={icons.route}  label="Jarak Rute Optimal" value={`${metrik.jarakOptimalKm.toFixed(2)} km`} />
                  <InfoRow icon={icons.clock}  label="Estimasi Waktu" value={`${metrik.estimasiWaktuMenit.toFixed(0)} menit`} />
                </>
              )}

              {/* Capacity progress bar */}
              {maxKap > 0 && (
                <div className="mt-4 p-4 rounded-2xl" style={{ background: 'var(--bg-elevated)' }}>
                  <div className="flex justify-between items-center mb-2">
                    <p className="text-[10px] font-black uppercase tracking-widest" style={{ color: 'var(--text-muted)' }}>Utilisasi Kapasitas</p>
                    <p className="text-sm font-bold" style={{ color: pct > 90 ? '#10b981' : pct > 70 ? '#f59e0b' : '#ef4444' }}>
                      {pct.toFixed(1)}%
                    </p>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--border-subtle)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${pct}%`,
                        background: pct > 90 ? '#10b981' : pct > 70 ? '#f59e0b' : '#ef4444',
                      }}
                    />
                  </div>
                  <div className="flex justify-between mt-1.5">
                    <p className="text-[9px]" style={{ color: 'var(--text-muted)' }}>Diisi: {beban.toLocaleString('id-ID')}</p>
                    <p className="text-[9px]" style={{ color: 'var(--text-muted)' }}>Maks: {maxKap.toLocaleString('id-ID')}</p>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── BuruanSAE specific ──────────────────────── */}
          {type === 'BuruanSAE' && (() => {
            // Parse komoditas string menjadi list individual
            // Format CSV: "Seledri, Kucai, Cabai Rawit" atau multi-line seperti "Sayuran: ...\nBuah: ..."
            const rawKomoditas = data.komoditas || '';
            const komoditasList = rawKomoditas
              .split(/[,\n]/)
              .map(k => k.trim())
              .filter(k => k.length > 0 && !k.match(/^(sayuran|buah|tanaman|hasil)\s*:/i));

            // Prefix categories (e.g. "Sayuran :" or "Buah :") menjadi section header
            const sections = [];
            let currentSection = { header: null, items: [] };
            rawKomoditas.split('\n').forEach(line => {
              const sectionMatch = line.match(/^(sayuran|buah|tanaman|hasil|lainnya)\s*[:\-]/i);
              if (sectionMatch) {
                if (currentSection.items.length > 0 || currentSection.header) {
                  sections.push(currentSection);
                }
                const sectionItems = line.replace(sectionMatch[0], '').split(',').map(k => k.trim()).filter(Boolean);
                currentSection = { header: sectionMatch[1], items: sectionItems };
              } else {
                line.split(',').map(k => k.trim()).filter(Boolean).forEach(k => {
                  currentSection.items.push(k);
                });
              }
            });
            if (currentSection.items.length > 0 || currentSection.header) {
              sections.push(currentSection);
            }

            // Jika tidak ada section structure, tampilkan flat list
            const isSectionized = sections.some(s => s.header);

            return (
              <>
                {data.kelurahan && (
                  <InfoRow icon={icons.location} label="Kelurahan / RW" value={`${data.kelurahan}${data.rw ? ' — ' + data.rw : ''}`} />
                )}
                {data.tahun && (
                  <InfoRow icon={icons.clock} label="Tahun Berdiri" value={data.tahun} />
                )}
                {data.pendamping && (
                  <InfoRow icon={icons.person} label="Pendamping" value={data.pendamping} />
                )}

                {/* ── Komoditas section ─────────────────── */}
                {rawKomoditas && (
                  <div className="mt-3">
                    <div className="flex items-center gap-2 mb-2">
                      <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: '#10b981' }}>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z"/>
                      </svg>
                      <p className="text-[9px] font-black uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>
                        Daftar Komoditas
                        <span className="ml-2 px-1.5 py-0.5 rounded-full text-[8px] font-bold" style={{ background: 'rgba(16,185,129,0.15)', color: '#10b981' }}>
                          {komoditasList.length} item
                        </span>
                      </p>
                    </div>

                    {isSectionized ? (
                      /* Tampilan per-section jika data punya header kategori */
                      <div className="space-y-2">
                        {sections.map((sec, si) => (
                          <div key={si}>
                            {sec.header && (
                              <p className="text-[9px] font-bold uppercase tracking-wider mb-1.5 px-1" style={{ color: '#10b981', opacity: 0.7 }}>
                                {sec.header}
                              </p>
                            )}
                            <div className="flex flex-wrap gap-1.5">
                              {sec.items.map((k, ki) => (
                                <span key={ki}
                                  className="px-2 py-0.5 rounded-full text-[10px] font-semibold leading-snug"
                                  style={{ background: 'rgba(16,185,129,0.13)', color: '#34d399', border: '1px solid rgba(16,185,129,0.3)' }}>
                                  🌱 {k}
                                </span>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      /* Tampilan flat pill untuk komoditas sederhana */
                      <div className="flex flex-wrap gap-1.5">
                        {komoditasList.map((k, ki) => (
                          <span key={ki}
                            className="px-2 py-0.5 rounded-full text-[10px] font-semibold leading-snug"
                            style={{ background: 'rgba(16,185,129,0.13)', color: '#34d399', border: '1px solid rgba(16,185,129,0.3)' }}>
                            🌱 {k}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Program info footer */}
                <div className="mt-3 p-3 rounded-xl" style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}>
                  <p className="text-[10px] font-black uppercase tracking-wider mb-0.5" style={{ color: '#10b981' }}>🌿 Program Buruan SAE</p>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    Kebun pangan perkotaan berbasis komunitas yang menghasilkan produk pertanian langsung dari lingkungan permukiman.
                  </p>
                </div>
              </>
            );
          })()}

          {/* ── Pasar / Koperasi specific ────────────────────── */}
          {(type === 'Pasar' || type === 'Koperasi') && (
            <div className="mt-2 p-3 rounded-xl" style={{ background: type === 'Pasar' ? 'rgba(249,115,22,0.08)' : 'rgba(239,68,68,0.08)', border: `1px solid ${type === 'Pasar' ? 'rgba(249,115,22,0.2)' : 'rgba(239,68,68,0.2)'}` }}>
              <p className="text-[10px] font-black uppercase tracking-wider mb-0.5" style={{ color: type === 'Pasar' ? '#f97316' : '#ef4444' }}>
                {type === 'Pasar' ? '🧺 Pasar' : '🏢 Koperasi Merah Putih'}
              </p>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                {type === 'Pasar' ? 'Pusat distribusi bahan pangan lokal.' : 'Mendukung penyediaan bahan baku bergizi bagi SPPG.'}
              </p>
            </div>
          )}

          {/* ── Sekolah specific ────────────────────── */}
          {type === 'Sekolah' && (
            <>
              <InfoRow
                icon={icons.food}
                label="Jumlah Penerima"
                value={(data.jumlahSiswa || relInfo?.jumlahSiswa || 0).toLocaleString('id-ID') + ' siswa'}
                valueClass="text-blue-400 font-bold"
              />
              {relInfo?.namaSPPG && (
                <InfoRow icon={icons.food} label="Disuplai oleh SPPG" value={relInfo.namaSPPG} />
              )}
              {relInfo?.jarakRuteKm != null && (
                <InfoRow icon={icons.route} label="Jarak dari SPPG" value={`${relInfo.jarakRuteKm.toFixed(2)} km`} />
              )}
              {relInfo?.estimasiMenit != null && (
                <InfoRow icon={icons.clock} label="Estimasi Waktu Antar" value={`${relInfo.estimasiMenit.toFixed(0)} menit`} />
              )}
              {relInfo?.jamMakan && (
                <InfoRow icon={icons.clock} label="Jam Makan" value={`${relInfo.jamMakan} WIB`} />
              )}
              {relInfo?.keterangan && (
                <InfoRow icon={icons.school} label="Keterangan" value={relInfo.keterangan} />
              )}
            </>
          )}
        </div>

        {/* ── Footer action ────────────────────────────────────────────────── */}
        <div className="flex-shrink-0 p-4 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <button
            onClick={() => { clearSelected(); onDismiss?.(); }}
            className="w-full py-2.5 rounded-xl text-xs font-bold transition-all"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)' }}
          >
            Tutup Panel
          </button>
        </div>
      </div>
    </>
  );
}
