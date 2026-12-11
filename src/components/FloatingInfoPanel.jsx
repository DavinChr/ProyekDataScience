// FloatingInfoPanel.jsx — Side Panel saat memilih marker di peta interaktif
// Menampilkan detail alamat, kapasitas/beban porsi, penanggung jawab, status operasional, serta rute distribusi

import React, { useEffect, useRef, useState } from 'react';
import { useDataWarehouse } from '../context/DataWarehouse';
import { getMediaUrl } from '../api/apiClient';
import { formatIndoDate } from '../utils/dateFormatter';
import { IconFood, IconWarning, IconPlant, IconCamera, IconVideo, IconLightbulb, IconStore, IconBuilding } from './common/Icons';

// Badge colours per category — quiet neutral pills with subtle indicator dots
const CAT_COLOR = {
  SPPG: { bg: 'bg-[var(--color-surface-muted)] border border-[var(--color-border-default)]', text: 'text-[var(--color-text-primary)]', dot: 'bg-amber-600' },
  Sekolah: { bg: 'bg-[var(--color-surface-muted)] border border-[var(--color-border-default)]', text: 'text-[var(--color-text-primary)]', dot: 'bg-blue-600' },
  BuruanSAE: { bg: 'bg-[var(--color-surface-muted)] border border-[var(--color-border-default)]', text: 'text-[var(--color-text-primary)]', dot: 'bg-emerald-600' },
  Pasar: { bg: 'bg-[var(--color-surface-muted)] border border-[var(--color-border-default)]', text: 'text-[var(--color-text-primary)]', dot: 'bg-orange-600' },
  Koperasi: { bg: 'bg-[var(--color-surface-muted)] border border-[var(--color-border-default)]', text: 'text-[var(--color-text-primary)]', dot: 'bg-red-600' },
};

// Status pill
const StatusPill = ({ active }) => (
  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border"
    style={{
      background: 'var(--color-surface-muted)',
      borderColor: 'var(--color-border-default)',
      color: 'var(--color-text-secondary)',
    }}>
    <span
      className="w-1.5 h-1.5 rounded-full flex-shrink-0"
      style={{ background: active ? 'var(--color-status-success)' : 'var(--color-status-error)' }}
    />
    {active ? 'Aktif' : 'Tidak Aktif'}
  </span>
);

// Info row
const InfoRow = ({ icon, label, value, valueClass = '' }) => (
  <div className="flex items-start gap-3 py-2.5 border-b last:border-0" style={{ borderColor: 'var(--border-subtle)' }}>
    <span className="mt-0.5 text-[var(--accent-blue)] flex-shrink-0">{icon}</span>
    <div className="min-w-0 flex-1">
      <p className="text-[9px] font-black uppercase tracking-[0.18em]" style={{ color: 'var(--text-muted)' }}>{label}</p>
      <p className={`text-sm font-semibold leading-snug mt-0.5 ${valueClass}`} style={!valueClass ? { color: 'var(--text-primary)' } : {}}>{value || '—'}</p>
    </div>
  </div>
);

// Icons
const icons = {
  location: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
  person: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" /></svg>,
  food: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" /></svg>,
  capacity: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>,
  school: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l9-5-9-5-9 5 9 5z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 14l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z" /></svg>,
  route: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" /></svg>,
  clock: <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>,
  close: <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>,
};

export default function FloatingInfoPanel({ onDismiss, isAdmin = false }) {
  const { selectedEntity, clearSelected, relationsData, metrikSPPG, sppgBebanMap, sppgSummaryMap } = useDataWarehouse();
  const panelRef = useRef(null);
  const [fullscreenMedia, setFullscreenMedia] = useState(null); // { type: 'image' | 'video', url: string, title?: string }

  // Close on Escape
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') clearSelected(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [clearSelected]);

  if (!selectedEntity) return null;

  const { type, data, lineCount } = selectedEntity;
  const catStyle = CAT_COLOR[type] || CAT_COLOR.Sekolah;

  // Enrich data per type
  let metrik = null;
  if (type === 'SPPG') {
    metrik = metrikSPPG.find(m => m.namaSPPG === data.nama);
  }

  // Sekolah: find the relation for extra info
  let relInfo = null;
  if (type === 'Sekolah') {
    relInfo = relationsData.find(r => r.namaSekolah === data.nama);
  }

  // Beban siswa / porsi (SPPG only)
  const beban = type === 'SPPG' ? (sppgBebanMap[data.nama] || 0) : 0;

  return (
    <>
      {/* Panel - Bottom sheet on mobile, anchored top-left on desktop */}
      <div
        ref={panelRef}
        onMouseDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className={`panel-enter floating-panel safe-pb absolute z-30 flex flex-col left-3 right-3 bottom-3 max-h-[65%] rounded-2xl md:left-4 md:right-auto md:bottom-auto md:w-[320px] md:rounded-[24px] ${
          isAdmin ? 'md:top-16 md:max-h-[calc(100%-80px)]' : 'md:top-4 md:max-h-[calc(100%-32px)]'
        }`}
        style={{
          overflow: 'hidden',
          background: 'var(--bg-surface)',
          border: '1px solid var(--border-subtle)',
          boxShadow: '0 20px 48px rgba(0, 0, 0, 0.22), 0 2px 8px rgba(0, 0, 0, 0.08)',
        }}
      >
        {/* Compact header strip */}
        <div className="relative flex-shrink-0 px-4 pt-2.5 md:pt-4 pb-3 border-b" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
          {/* Mobile sheet indicator pill */}
          <div className="md:hidden w-9 h-1 rounded-full mx-auto mb-2.5 opacity-40" style={{ background: 'var(--text-muted)' }} aria-hidden="true" />
          {/* Category badge */}
          <div className="flex items-center justify-between mb-2">
            <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${catStyle.bg} ${catStyle.text}`}>
              <span className={`w-1.5 h-1.5 rounded-full ${catStyle.dot}`} />
              {type}
            </span>
            {/* Close button */}
            <button
              type="button"
              onClick={() => { clearSelected(); onDismiss?.(); }}
              aria-label="Tutup panel detail"
              className="w-10 h-10 md:w-7 md:h-7 rounded-full flex items-center justify-center active:scale-95 transition-transform"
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
          {lineCount > 0 ? (
            <div className="mt-2 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5 text-[11px] font-medium border"
              style={{ background: 'var(--color-surface-muted)', borderColor: 'var(--color-border-default)', color: 'var(--color-text-secondary)' }}>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 flex-shrink-0" />
              {lineCount} jalur distribusi aktif
            </div>
          ) : (isAdmin && (type === 'SPPG' || type === 'Sekolah')) ? (
            <div className="mt-2 px-2.5 py-0.5 rounded-full inline-flex items-center gap-1.5 text-[11px] font-medium border"
              style={{ background: 'var(--color-surface-muted)', borderColor: 'var(--color-border-default)', color: 'var(--color-status-error)' }}>
              <IconWarning className="w-3 h-3 text-[var(--color-status-error)] flex-shrink-0" />
              Belum ada jalur distribusi
            </div>
          ) : null}
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-0.5" style={{ background: 'var(--bg-surface)' }}>

          {/* Info rows */}
          {data.alamat && type !== 'Pasar' && type !== 'Koperasi' && (
            <InfoRow icon={icons.location} label="Alamat" value={data.alamat} />
          )}
          {data.kecamatan && (
            <InfoRow icon={icons.location} label="Kecamatan" value={data.kecamatan} />
          )}

          {/* SPPG specific */}
          {type === 'SPPG' && (() => {
            const sppgReport = sppgSummaryMap
              ? (sppgSummaryMap[data.id] || sppgSummaryMap[data.id_sppg] || sppgSummaryMap[data.nama])
              : null;

            return (
              <>
                <InfoRow
                  icon={icons.food}
                  label="Total Porsi Dilayani"
                  value={beban.toLocaleString('id-ID') + ' porsi/hari'}
                  valueClass="text-amber-700 dark:text-amber-400 font-bold"
                />
                {metrik && (
                  <InfoRow icon={icons.school} label="Jumlah Sekolah" value={`${metrik.jumlahSekolah} sekolah`} />
                )}

                {/* Status Kelayakan Operasional BGN (Transparansi Publik) */}
                {(() => {
                  const hasChecklist = sppgReport?.total_score != null || (sppgReport?.fulfilled_count != null && sppgReport.fulfilled_count > 0);
                  const isVerified = Boolean(sppgReport?.is_verified);
                  const fulfilledCount = sppgReport?.fulfilled_count ?? 0;
                  const totalIndicators = sppgReport?.total_indicators ?? (hasChecklist ? 14 : 0);
                  const totalScore = sppgReport?.total_score != null ? Math.round(Number(sppgReport.total_score)) : 0;

                  return (
                    <div className="mt-3.5 p-3.5 rounded-2xl border transition-all"
                      style={{
                        background: isVerified ? 'rgba(16, 185, 129, 0.06)' : 'rgba(245, 158, 11, 0.06)',
                        borderColor: isVerified ? 'rgba(16, 185, 129, 0.25)' : 'rgba(245, 158, 11, 0.25)',
                      }}>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className={`text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 ${isVerified ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                          </svg>
                          Kelayakan BGN
                        </span>
                        {isVerified ? (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-500/15 text-blue-700 dark:text-blue-400 border border-blue-500/30 flex items-center gap-1">
                            <svg className="w-2.5 h-2.5" fill="currentColor" viewBox="0 0 20 20">
                              <path fillRule="evenodd" d="M6.267 3.455a3.066 3.066 0 001.745-.723 3.066 3.066 0 013.976 0 3.066 3.066 0 001.745.723 3.066 3.066 0 012.812 2.812c.051.643.304 1.254.723 1.745a3.066 3.066 0 010 3.976 3.066 3.066 0 00-.723 1.745 3.066 3.066 0 01-2.812 2.812 3.066 3.066 0 00-1.745.723 3.066 3.066 0 01-3.976 0 3.066 3.066 0 00-1.745-.723 3.066 3.066 0 01-2.812-2.812 3.066 3.066 0 00-.723-1.745 3.066 3.066 0 012.812-2.812zm7.44 5.252a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                            Terverifikasi Satgas
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-400 border border-amber-500/30 flex items-center gap-1">
                            Belum Diverifikasi
                          </span>
                        )}
                      </div>

                      <p className="text-xs font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                        {hasChecklist
                          ? `${fulfilledCount}/${totalIndicators} Indikator Terpenuhi`
                          : '0 / 0 Indikator Terpenuhi'}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className={`text-[11px] font-semibold ${isVerified ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                          Skor: {totalScore}%
                        </span>
                        <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>•</span>
                        <span className="text-[10px] font-medium" style={{ color: 'var(--text-secondary)' }}>
                          {isVerified
                            ? (sppgReport?.recommendation || 'Layak Dilanjutkan')
                            : (hasChecklist ? 'Menunggu Verifikasi Satgas' : 'Belum Ada Checklist')}
                        </span>
                      </div>
                      {isVerified && sppgReport?.verified_by && (
                        <p className="text-[9px] mt-1.5 leading-tight" style={{ color: 'var(--text-muted)' }}>
                          Auditor: {sppgReport.verified_by}
                        </p>
                      )}
                    </div>
                  );
                })()}

                {/* Menu MBG Hari Ini (Laporan Live SPPG) */}
                {sppgReport?.latest_menu_name ? (
                  <div className="mt-3 p-3.5 rounded-2xl border transition-all"
                    style={{
                      background: 'rgba(59, 130, 246, 0.05)',
                      borderColor: 'rgba(59, 130, 246, 0.22)',
                    }}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[10px] font-bold text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
                        <IconFood className="w-3.5 h-3.5" /> Menu MBG Hari Ini
                      </span>
                      {sppgReport.latest_distribution_time && (
                        <span className="text-[10px] font-bold text-blue-700 dark:text-blue-300">
                          {sppgReport.latest_distribution_time.slice(0, 5)} WIB
                        </span>
                      )}
                    </div>

                    {/* Waktu Pembaruan Menu (Indonesian Date) */}
                    {(sppgReport.latest_menu_date || sppgReport.latest_menu_updated_at || sppgReport.date) && (
                      <div className="flex items-center gap-1.5 text-[10px] font-medium mb-2.5" style={{ color: 'var(--text-muted)' }}>
                        <svg className="w-3 h-3 flex-shrink-0 opacity-70" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Terakhir diperbarui: {formatIndoDate(sppgReport.latest_menu_date || sppgReport.latest_menu_updated_at || sppgReport.date)}</span>
                      </div>
                    )}

                    {/* Video or Photo Preview */}
                    {sppgReport.latest_video_url ? (
                      <div className="rounded-xl overflow-hidden mb-2.5 border border-blue-500/20 bg-black/40 aspect-video flex items-center justify-center relative group">
                        <video
                          src={getMediaUrl(sppgReport.latest_video_url)}
                          controls
                          className="w-full h-full object-contain"
                          preload="metadata"
                        />
                        <button
                          type="button"
                          onClick={() => setFullscreenMedia({
                            type: 'video',
                            url: getMediaUrl(sppgReport.latest_video_url),
                            title: sppgReport.latest_menu_name || 'Dokumentasi Menu'
                          })}
                          className="absolute top-2 right-2 px-2 py-1 rounded-lg bg-black/75 hover:bg-black/90 text-white text-[10px] font-bold opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1 shadow-lg"
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
                          <span>Perbesar</span>
                        </button>
                      </div>
                    ) : sppgReport.latest_photo_url ? (
                      <div
                        onClick={() => setFullscreenMedia({
                          type: 'image',
                          url: getMediaUrl(sppgReport.latest_photo_url),
                          title: sppgReport.latest_menu_name || 'Dokumentasi Menu'
                        })}
                        className="rounded-xl overflow-hidden mb-2.5 border border-blue-500/20 aspect-video bg-black/40 relative group flex items-center justify-center cursor-zoom-in hover:border-blue-400/50 transition-all"
                        title="Klik untuk memperbesar gambar"
                      >
                        <img
                          src={getMediaUrl(sppgReport.latest_photo_url)}
                          alt={sppgReport.latest_menu_name}
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-200"
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                            const fallback = e.currentTarget.nextElementSibling;
                            if (fallback) fallback.style.display = 'flex';
                            if (e.currentTarget.parentElement) {
                              e.currentTarget.parentElement.style.cursor = 'default';
                              e.currentTarget.parentElement.onclick = (evt) => evt.stopPropagation();
                            }
                          }}
                        />
                        <div
                          style={{ display: 'none' }}
                          className="w-full h-full min-h-[140px] flex flex-col items-center justify-center p-4 bg-zinc-900/60 text-zinc-400 text-center"
                        >
                          <IconFood className="w-8 h-8 mb-2 text-zinc-400" />
                          <span className="text-xs font-bold text-zinc-200">{sppgReport.latest_menu_name}</span>
                          <span className="text-[10px] text-zinc-400 mt-1">Dokumentasi foto sedang diproses / telah diarsipkan</span>
                        </div>
                        {/* Hover Overlay Hint */}
                        <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                          <span className="px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md text-white text-[11px] font-bold flex items-center gap-1.5 shadow-xl">
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v6m3-3H7" /></svg>
                            Klik untuk Mode Penuh
                          </span>
                        </div>
                      </div>
                    ) : null}

                    <p className="text-xs font-bold leading-snug" style={{ color: 'var(--text-primary)' }}>
                      {sppgReport.latest_menu_name}
                    </p>
                    <div className="flex items-center justify-between mt-2 pt-2 border-t border-blue-500/15 text-[11px]">
                      <span style={{ color: 'var(--text-muted)' }}>Porsi Terdistribusi:</span>
                      <span className="font-extrabold text-blue-700 dark:text-blue-400">
                        {Number(sppgReport.latest_portions || 0).toLocaleString('id-ID')} porsi
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 p-3 rounded-2xl border text-xs"
                    style={{
                      background: 'var(--color-surface-muted)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-muted)'
                    }}>
                    <div className="flex items-center gap-2">
                      <IconFood className="w-4 h-4 opacity-50 text-[var(--text-muted)]" />
                      <span className="text-[11px]">Belum ada pelaporan menu harian dari SPPG ini.</span>
                    </div>
                  </div>
                )}
              </>
            );
          })()}

          {/* BuruanSAE specific */}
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

                {/* Komoditas section */}
                {rawKomoditas && (
                  <div className="mt-3">
                    <div className="flex items-center gap-2 mb-2">
                      <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24" style={{ color: '#10b981' }}>
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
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
                                  className="px-2 py-0.5 rounded-full text-[10px] font-medium leading-snug flex items-center gap-1 border"
                                  style={{ background: 'var(--color-surface-muted)', color: 'var(--color-text-secondary)', borderColor: 'var(--color-border-default)' }}>
                                  <IconPlant className="w-2.5 h-2.5 text-emerald-600 flex-shrink-0" /> {k}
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
                            className="px-2 py-0.5 rounded-full text-[10px] font-medium leading-snug flex items-center gap-1 border"
                            style={{ background: 'var(--color-surface-muted)', color: 'var(--color-text-secondary)', borderColor: 'var(--color-border-default)' }}>
                            <IconPlant className="w-2.5 h-2.5 text-emerald-600 flex-shrink-0" /> {k}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Program info footer — neutral card */}
                <div className="mt-3 p-3 rounded-xl border" style={{ background: 'var(--color-surface-muted)', borderColor: 'var(--color-border-default)' }}>
                  <p className="text-[11px] font-semibold mb-0.5 flex items-center gap-1" style={{ color: 'var(--color-text-primary)' }}>
                    <IconPlant className="w-3.5 h-3.5 text-emerald-600" /> Program Buruan SAE
                  </p>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    Kebun pangan perkotaan berbasis komunitas yang menghasilkan produk pertanian langsung dari lingkungan permukiman.
                  </p>
                </div>
              </>
            );
          })()}

          {/* Pasar / Koperasi */}
          {(type === 'Pasar' || type === 'Koperasi') && (
            <>
              <InfoRow
                icon={icons.location}
                label="Alamat"
                value={data.alamat || 'Alamat belum diatur'}
              />
              {data.kelurahan && (
                <InfoRow
                  icon={icons.location}
                  label="Kelurahan"
                  value={data.kelurahan}
                />
              )}
              <InfoRow
                icon={icons.location}
                label="Koordinat"
                value={
                  data.lat && data.lng && !isNaN(data.lat) && !isNaN(data.lng)
                    ? `${Number(data.lat).toFixed(6)}, ${Number(data.lng).toFixed(6)}`
                    : 'Belum diatur'
                }
              />
              <div className="mt-2 p-3 rounded-xl border" style={{ background: 'var(--color-surface-muted)', borderColor: 'var(--color-border-default)' }}>
                <p className="text-[11px] font-semibold mb-0.5 flex items-center gap-1.5" style={{ color: 'var(--color-text-primary)' }}>
                  {type === 'Pasar' ? <><IconStore className="w-3.5 h-3.5 text-amber-600" /> Pasar Tradisional</> : <><IconBuilding className="w-3.5 h-3.5 text-blue-600" /> Koperasi Merah Putih</>}
                </p>
                <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                  {type === 'Pasar' ? 'Pusat distribusi bahan pangan lokal.' : 'Mendukung penyediaan bahan baku bergizi bagi SPPG.'}
                </p>
              </div>
            </>
          )}

          {/* Sekolah */}
          {type === 'Sekolah' && (
            <>
              <InfoRow
                icon={icons.food}
                label="Jumlah Penerima"
                value={(data.jumlahSiswa || relInfo?.jumlahSiswa || 0).toLocaleString('id-ID') + ' siswa'}
                valueClass="text-blue-700 dark:text-blue-400 font-bold"
              />
              {relInfo?.namaSPPG ? (
                <InfoRow icon={icons.food} label="Disuplai oleh SPPG" value={relInfo.namaSPPG} />
              ) : (
                <InfoRow
                  icon={icons.food}
                  label="Disuplai oleh SPPG"
                  value={data.namaSPPG || 'Belum ditugaskan'}
                  valueClass={!data.namaSPPG ? 'text-red-400' : ''}
                />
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

        {/* Footer action */}
        <div className="flex-shrink-0 p-4 border-t" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
          <button
            onClick={() => { clearSelected(); onDismiss?.(); }}
            className="w-full py-2.5 rounded-xl text-xs font-bold transition-all hover:brightness-95 active:scale-[0.98]"
            style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', border: '1px solid var(--border-subtle)' }}
          >
            Tutup Panel
          </button>
        </div>
      </div>

      {/* Lightbox / Modal Overview Besar Foto & Video */}
      {fullscreenMedia && (
        <div
          className="fixed inset-0 z-[9999] bg-black/85 backdrop-blur-md flex flex-col items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setFullscreenMedia(null)}
        >
          {/* Top Bar Modal */}
          <div
            className="w-full max-w-4xl flex items-center justify-between pb-3 mb-2 border-b border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2 text-white">
              <span className="text-sm">{fullscreenMedia.type === 'video' ? <IconVideo className="w-4 h-4 text-white" /> : <IconCamera className="w-4 h-4 text-white" />}</span>
              <span className="text-sm font-bold truncate max-w-md">{fullscreenMedia.title}</span>
            </div>
            <button
              onClick={() => setFullscreenMedia(null)}
              className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
              title="Tutup (Esc)"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
            </button>
          </div>

          {/* Media Container */}
          <div
            className="relative max-w-4xl w-full max-h-[80vh] flex items-center justify-center overflow-hidden rounded-2xl bg-black/60 border border-white/10 shadow-2xl p-2"
            onClick={(e) => e.stopPropagation()}
          >
            {fullscreenMedia.type === 'video' ? (
              <video
                src={fullscreenMedia.url}
                controls
                autoPlay
                className="max-w-full max-h-[75vh] w-auto h-auto object-contain rounded-xl"
              />
            ) : (
              <img
                src={fullscreenMedia.url}
                alt={fullscreenMedia.title || 'Foto Menu'}
                className="max-w-full max-h-[75vh] w-auto h-auto object-contain rounded-xl select-none"
              />
            )}
          </div>

          <p className="text-[11px] text-zinc-400 mt-3 flex items-center gap-1.5 select-none">
            <IconLightbulb className="w-3.5 h-3.5 text-zinc-400" />
            <span>Klik area luar atau tombol silang untuk menutup</span>
          </p>
        </div>
      )}
    </>
  );
}
