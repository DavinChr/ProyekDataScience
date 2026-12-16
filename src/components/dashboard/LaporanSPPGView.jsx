/**
 * @file LaporanSPPGView.jsx
 * @description Modul Laporan Harian Menu SPPG & Form Checklist Kelayakan Operasional BGN (14 Indikator).
 * Memungkinkan SPPG langsung mempublikasikan menu harian secara live serta mengelola transparansi kelayakan.
 * Dilengkapi pencarian SPPG real-time (searchable combobox) dan isolasi ketat hak akses Kepala SPPG.
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useDataWarehouse } from '../../context/DataWarehouse';
import { useAuth } from '../../context/AuthContext';
import {
  getSPPGDailyReports,
  getAllSPPGDailyReports,
  getSPPGChecklist,
  getSPPGReportingStats,
  submitDailyReport,
  submitChecklist,
  uploadChecklistMedia,
} from '../../api/sppgReport.api';
import { getMediaUrl } from '../../api/apiClient';
import { compressImageClient } from '../../utils/imageCompressor';
import { ReportImagePreview, ReportVideoPlayer } from './ReportMediaViewer';
import { IconFood, IconClipboard, IconCamera, IconVideo, IconPublish, IconRefresh, IconCalendar, IconSave, IconMapPin, IconWarning, IconCheck } from '../common/Icons';

// Helper tanggal hari ini dalam zona waktu WIB (Asia/Jakarta)
function getTodayWIB() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch (_) {
    return new Date().toISOString().slice(0, 10);
  }
}

// Normalisasi string tanggal laporan ke format YYYY-MM-DD (kompatibel untuk DATE maupun ISO timestamp)
function normalizeReportDateStr(dateVal) {
  if (!dateVal) return '';
  const str = String(dateVal).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  if (Number.isNaN(parsed.getTime())) return str.slice(0, 10);
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(parsed);
  } catch (_) {
    return str.slice(0, 10);
  }
}

// 14 Indikator Bobot Resmi BGN
const BGN_INDICATORS = [
  { id: 'ind1', no: '01', title: 'Legalitas Dokumen', weight: '12%', desc: 'Sertifikat Laik Higiene Sanitasi (SLHS) dan Sertifikat Halal asli.' },
  { id: 'ind2', no: '02', title: 'Staff di SPPG', weight: '5%', desc: 'Kehadiran Kepala SPPG, Ahli Gizi / Tekpang, dan Pengawas Keuangan.' },
  { id: 'ind3', no: '03', title: 'Chef Profesional', weight: '6%', desc: 'Kehadiran Chef di lokasi dan bukti pengalaman kerja/paklaring ≥ 1 tahun.' },
  { id: 'ind4', no: '04', title: 'Sumber Air Minum', weight: '7%', desc: 'Air filtrasi RO, Galon AMDK berizin edar, atau PDAM higienis.' },
  { id: 'ind5', no: '05', title: 'Sumber Air Masak', weight: '9%', desc: 'Air RO, Galon izin edar, atau PDAM bersih untuk proses memasak.' },
  { id: 'ind6', no: '06', title: 'Rantai Dingin (Cold Chain)', weight: '11%', desc: 'Chiller (suhu display ≤ 5°C) dan Freezer (suhu display ≤ -18°C).' },
  { id: 'ind7', no: '07', title: 'Kompor High/Low Pressure', weight: '4%', desc: 'Kecukupan tungku kompor bertekanan tinggi terhadap rasio porsi.' },
  { id: 'ind8', no: '08', title: 'Sanitasi Dasar & Limbah', weight: '12%', desc: 'Wastafel cuci tangan di 5 titik kritis, saluran IPAL terbuka, dan Grease Trap.' },
  { id: 'ind9', no: '09', title: 'APAR (Alat Pemadam Api)', weight: '5%', desc: 'Ketersediaan unit APAR powder dengan masa berlaku aktif.' },
  { id: 'ind10', no: '10', title: 'Label Kemasan Ompreng', weight: '3%', desc: 'Label batas waktu konsumsi dan larangan membawa pulang makanan.' },
  { id: 'ind11', no: '11', title: 'Jenis & Luasan SPPG', weight: '7%', desc: 'Standar luasan ruang produksi terhadap kapasitas porsi harian.' },
  { id: 'ind12', no: '12', title: 'Gudang Kering & Basah', weight: '8%', desc: 'Pemisahan gudang basah/kering dengan rak & palet anti-kayu (Stainless/Besi).' },
  { id: 'ind13', no: '13', title: 'Video Alur Produksi', weight: '8%', desc: 'Video alur rekaman proses dari penerimaan bahan baku hingga pemorsian.' },
  { id: 'ind14', no: '14', title: 'CCTV & Speedtest Internet', weight: '3%', desc: 'CCTV di 10 titik kritis dapur dan bukti uji kecepatan internet (speed test).' },
];

/**
 * Searchable Combobox Component untuk memilih Unit SPPG
 */
function SPPGSearchableSelect({ sppgList, selectedId, onSelect, reportedSppgIds, allowAll = false }) {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapperRef = useRef(null);

  const isAllSelected = allowAll && selectedId === 'all';
  const selectedSPPG = useMemo(() => {
    if (isAllSelected) return null;
    return sppgList.find((s) => (s.id || s.id_sppg) === Number(selectedId));
  }, [sppgList, selectedId, isAllSelected]);

  // Filter daftar SPPG secara real-time berdasarkan input teks
  const filteredList = useMemo(() => {
    if (!search.trim()) return sppgList;
    const q = search.toLowerCase();
    return sppgList.filter(
      (s) =>
        (s.nama && s.nama.toLowerCase().includes(q)) ||
        (s.namaKa && s.namaKa.toLowerCase().includes(q)) ||
        (s.alamat && s.alamat.toLowerCase().includes(q)) ||
        (s.kecamatan && s.kecamatan.toLowerCase().includes(q))
    );
  }, [sppgList, search]);

  // Tutup dropdown otomatis jika klik di luar komponen
  useEffect(() => {
    function handleClickOutside(e) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div ref={wrapperRef} className="relative min-w-[280px] sm:min-w-[340px]">
      {/* Tombol Pemilih / Dropdown Trigger */}
      <div
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center justify-between gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer border transition-all hover:border-blue-500/50"
        style={{
          background: 'var(--bg-elevated)',
          color: 'var(--text-primary)',
          borderColor: isOpen ? '#3b82f6' : 'var(--border-subtle)',
          boxShadow: isOpen ? '0 0 0 2px rgba(59, 130, 246, 0.2)' : 'none',
        }}
      >
        <span className="truncate flex-1">
          {isAllSelected ? (
            <span>
              <strong className="font-semibold text-blue-600 dark:text-blue-400">Semua Unit SPPG</strong>
              <span className="ml-1.5 font-normal" style={{ color: 'var(--text-muted)' }}>({sppgList.length} unit gabungan)</span>
            </span>
          ) : selectedSPPG ? (
            <span>
              <strong className="font-semibold" style={{ color: 'var(--text-primary)' }}>{selectedSPPG.nama}</strong>
              {selectedSPPG.namaKa ? <span className="ml-1.5 font-normal" style={{ color: 'var(--text-muted)' }}>({selectedSPPG.namaKa})</span> : ''}
            </span>
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>Pilih Unit SPPG...</span>
          )}
        </span>
        <svg
          className={`w-4 h-4 transition-transform duration-200 flex-shrink-0 ${isOpen ? 'rotate-180' : ''}`}
          style={{ color: 'var(--text-muted)' }}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </div>

      {/* Floating Popover Dropdown */}
      {isOpen && (
        <div
          className="absolute right-0 top-full mt-2 w-full max-w-[420px] rounded-2xl border shadow-2xl z-50 overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-150"
          style={{
            background: 'var(--bg-surface)',
            borderColor: 'var(--border-subtle)',
            boxShadow: '0 20px 48px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(255, 255, 255, 0.05)',
            maxHeight: '380px',
          }}
        >
          {/* Kolom Pencarian Teks */}
          <div className="p-2.5 border-b sticky top-0" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
            <div className="relative flex items-center">
              <svg className="w-3.5 h-3.5 absolute left-3 pointer-events-none" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                autoFocus
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ketik nama SPPG, wilayah, atau penanggung jawab..."
                className="w-full pl-8 pr-7 py-2 rounded-xl text-xs font-medium outline-none border transition-all"
                style={{
                  background: 'var(--bg-surface)',
                  color: 'var(--text-primary)',
                  borderColor: 'var(--border-subtle)',
                }}
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 text-xs font-bold w-4 h-4 rounded-full flex items-center justify-center transition-colors"
                  style={{ color: 'var(--text-muted)' }}
                >
                  ✕
                </button>
              )}
            </div>
            <div className="flex items-center justify-between mt-1.5 px-1 text-[10px]" style={{ color: 'var(--text-muted)' }}>
              <span>Ditemukan {filteredList.length} SPPG</span>
              <span>Ketik untuk menyaring</span>
            </div>
          </div>

          {/* Daftar Hasil Pencarian */}
          <div className="overflow-y-auto p-1.5 space-y-1">
            {allowAll && !search.trim() && (
              <button
                type="button"
                onClick={() => {
                  onSelect('all');
                  setIsOpen(false);
                  setSearch('');
                }}
                className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-center justify-between gap-2 border ${
                  isAllSelected
                    ? 'bg-blue-500/10 dark:bg-blue-500/20 border-blue-500/40 shadow-sm'
                    : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60'
                }`}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className={`text-xs font-bold ${isAllSelected ? 'text-blue-600 dark:text-blue-400' : ''}`} style={{ color: isAllSelected ? undefined : 'var(--text-primary)' }}>
                      Semua Unit SPPG (Gabungan)
                    </span>
                    <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-blue-500/15 text-blue-600 dark:text-blue-400">
                      {sppgList.length} Unit
                    </span>
                  </div>
                  <div className="text-[10px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Lihat seluruh laporan menu harian dari semua SPPG sekaligus
                  </div>
                </div>
              </button>
            )}
            {filteredList.length === 0 ? (
              <div className="py-6 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                Tidak ada SPPG yang cocok dengan "{search}"
              </div>
            ) : (
              filteredList.map((s) => {
                const id = s.id || s.id_sppg;
                const isSelected = id === Number(selectedId);
                const hasReported = reportedSppgIds?.has(Number(id));
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => {
                      onSelect(id);
                      setIsOpen(false);
                      setSearch('');
                    }}
                    className={`w-full text-left px-3 py-2.5 rounded-xl transition-all flex items-start justify-between gap-2 border ${
                      isSelected
                        ? 'bg-blue-500/10 dark:bg-blue-500/20 border-blue-500/40 shadow-sm'
                        : 'border-transparent hover:bg-slate-100 dark:hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-bold leading-snug ${
                            isSelected ? 'text-blue-600 dark:text-blue-400' : ''
                          }`}
                          style={{
                            color: isSelected ? undefined : 'var(--text-primary)'
                          }}
                        >
                          {s.nama}
                        </span>
                        {hasReported && (
                          <span className="px-1.5 py-0.5 rounded-md text-[9px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25 flex-shrink-0">
                            Melapor
                          </span>
                        )}
                        {isSelected && (
                          <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-blue-600 dark:bg-blue-400" />
                        )}
                      </div>
                      <div
                        className="flex items-center gap-2 text-[10px] mt-0.5 line-clamp-1"
                        style={{ color: isSelected ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                      >
                        {s.namaKa && <span className="font-medium">PJ: {s.namaKa}</span>}
                        {s.namaKa && s.alamat && <span>•</span>}
                        {s.alamat && <span className="truncate">{s.alamat}</span>}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function LaporanSPPGView() {
  const { sppgData, refetch, addToast } = useDataWarehouse();
  const { user, isKepala } = useAuth();

  // Mode tab: 'daily' (Laporan Harian) vs 'checklist' (Checklist Kelayakan BGN)
  const [subTab, setSubTab] = useState('daily');

  // SPPG yang dipilih
  const [selectedSPPGId, setSelectedSPPGId] = useState(null);

  // ISOLASI KEPALA SPPG: Jika user adalah Kepala SPPG, kunci langsung ke SPPG milik mereka.
  // Untuk Admin & Super Admin, default-nya menampilkan 'all' (semua SPPG sekaligus).
  useEffect(() => {
    if (isKepala) {
      if (user?.sppgId) {
        setSelectedSPPGId(user.sppgId);
      }
    } else if (!selectedSPPGId) {
      setSelectedSPPGId('all');
    }
  }, [isKepala, user?.sppgId, selectedSPPGId]);

  const isAllSPPG = !isKepala && selectedSPPGId === 'all';

  // Current selected SPPG entity
  const currentSPPG = useMemo(() => {
    if (isAllSPPG) return null;
    return sppgData.find((s) => (s.id || s.id_sppg) === Number(selectedSPPGId));
  }, [sppgData, selectedSPPGId, isAllSPPG]);

  // State Riwayat Laporan Harian
  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(false);

  // State Indikator Kepatuhan Pelaporan (Jumlah SPPG Unik Melapor)
  const [statsPeriod, setStatsPeriod] = useState('today'); // 'today' | 'this-month' | 'all' | 'YYYY-MM' | 'date'
  const [statsDate, setStatsDate] = useState(() => getTodayWIB());
  const [reportingStats, setReportingStats] = useState(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // State Manajemen Galeri & Arsip Riwayat Foto & Menu (Solusi agar tidak menumpuk dalam hitungan minggu/tahun)
  const [reportViewMode, setReportViewMode] = useState('gallery'); // 'gallery' | 'list'
  const [reportSearch, setReportSearch] = useState('');
  const [selectedPeriod, setSelectedPeriod] = useState('all'); // 'all' | 'today' | 'this-month' | 'YYYY-MM'
  const [collapsedMonths, setCollapsedMonths] = useState(new Set());
  const [lightboxReport, setLightboxReport] = useState(null);
  const [lightboxMediaTab, setLightboxMediaTab] = useState('photo'); // 'photo' | 'video'

  const openReportLightbox = useCallback((report, preferredTab = null) => {
    if (!report) return;
    setLightboxReport(report);
    if (preferredTab === 'video' && report.video_url) {
      setLightboxMediaTab('video');
    } else if (preferredTab === 'photo' && report.photo_url) {
      setLightboxMediaTab('photo');
    } else if (report.photo_url) {
      setLightboxMediaTab('photo');
    } else if (report.video_url) {
      setLightboxMediaTab('video');
    } else {
      setLightboxMediaTab('photo');
    }
  }, []);

  const formatIndoMonth = useCallback((ym) => {
    if (!ym || ym === 'Lainnya') return 'Lainnya';
    const [y, m] = ym.split('-');
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const idx = parseInt(m, 10) - 1;
    return `${months[idx] || m} ${y}`;
  }, []);

  const formatIndoDate = useCallback((dateStr) => {
    if (!dateStr) return '';
    try {
      const normalized = normalizeReportDateStr(dateStr);
      const [y, m, day] = normalized.split('-').map(Number);
      const d = (y && m && day) ? new Date(y, m - 1, day) : new Date(dateStr);
      return d.toLocaleDateString('id-ID', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch (_) {
      return dateStr;
    }
  }, []);

  // State Form Laporan Harian
  const [formDate, setFormDate] = useState(() => getTodayWIB());
  const [menuName, setMenuName] = useState('');
  const [menuDesc, setMenuDesc] = useState('');
  const [portions, setPortions] = useState('');
  const [distTime, setDistTime] = useState('08:00');
  const [notes, setNotes] = useState('');
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState(null);
  const [videoFile, setVideoFile] = useState(null);
  const [videoPreview, setVideoPreview] = useState(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  // Buat dan bersihkan URL preview saat pengguna memilih file foto/video
  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview(null);
      return;
    }
    const url = URL.createObjectURL(photoFile);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photoFile]);

  useEffect(() => {
    if (!videoFile) {
      setVideoPreview(null);
      return;
    }
    const url = URL.createObjectURL(videoFile);
    setVideoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [videoFile]);

  // State Form Checklist BGN
  const [checklist, setChecklist] = useState({});
  const [loadingChecklist, setLoadingChecklist] = useState(false);
  const [savingChecklist, setSavingChecklist] = useState(false);
  const [isVerified, setIsVerified] = useState(false);
  const [verifiedBy, setVerifiedBy] = useState('');

  // Fetch statistik kepatuhan pelaporan (distinct SPPG yang sudah melapor)
  const fetchReportingStats = useCallback(async (periodParam = statsPeriod, dateParam = statsDate) => {
    setLoadingStats(true);
    try {
      const res = await getSPPGReportingStats(
        periodParam === 'date'
          ? { period: 'date', date: dateParam }
          : { period: periodParam }
      );
      setReportingStats(res.data || null);
    } catch (err) {
      console.error('Gagal mengambil statistik kepatuhan pelaporan SPPG:', err);
    } finally {
      setLoadingStats(false);
    }
  }, [statsPeriod, statsDate]);

  useEffect(() => {
    fetchReportingStats(statsPeriod, statsDate);
  }, [statsPeriod, statsDate, fetchReportingStats]);

  // Set ID SPPG unik yang sudah melapor pada periode aktif
  const reportedSppgIds = useMemo(() => {
    const ids = reportingStats?.reported_sppg_ids;
    return new Set(Array.isArray(ids) ? ids.map(Number) : []);
  }, [reportingStats]);

  // Fetch riwayat laporan (mendukung mode gabungan 'all' untuk Admin/Super Admin, dengan fallback jika backend belum redeploy)
  const fetchReports = useCallback(async (sppgId) => {
    if (!sppgId) return;
    setLoadingReports(true);
    try {
      if (sppgId === 'all') {
        try {
          const res = await getAllSPPGDailyReports(300);
          setReports(res.data || []);
          return;
        } catch (primaryErr) {
          console.warn('Endpoint /sppg/daily-reports belum tersedia, memakai fallback per-SPPG:', primaryErr);
          const statsRes = await getSPPGReportingStats({ period: 'all' });
          const ids = Array.isArray(statsRes?.data?.reported_sppg_ids) ? statsRes.data.reported_sppg_ids : [];
          const combined = [];
          const BATCH_SIZE = 6;
          for (let i = 0; i < ids.length; i += BATCH_SIZE) {
            const batch = ids.slice(i, i + BATCH_SIZE);
            const results = await Promise.allSettled(batch.map((id) => getSPPGDailyReports(id)));
            results.forEach((r) => {
              if (r.status === 'fulfilled' && Array.isArray(r.value?.data)) {
                combined.push(...r.value.data);
              }
            });
          }
          combined.sort((a, b) => {
            const dA = normalizeReportDateStr(a.date);
            const dB = normalizeReportDateStr(b.date);
            if (dB !== dA) return dB.localeCompare(dA);
            return String(b.updated_at || '').localeCompare(String(a.updated_at || ''));
          });
          setReports(combined);
          return;
        }
      }
      const res = await getSPPGDailyReports(sppgId);
      setReports(res.data || []);
    } catch (err) {
      console.error('Gagal mengambil laporan harian:', err);
    } finally {
      setLoadingReports(false);
    }
  }, []);

  // Fetch checklist BGN
  const fetchChecklist = useCallback(async (sppgId) => {
    if (!sppgId || sppgId === 'all') {
      setChecklist({});
      setIsVerified(false);
      setVerifiedBy('');
      return;
    }
    setLoadingChecklist(true);
    try {
      const res = await getSPPGChecklist(sppgId);
      if (res.data) {
        setChecklist(res.data.checklist_data || {});
        setIsVerified(Boolean(res.data.is_verified));
        setVerifiedBy(res.data.verified_by || '');
      } else {
        setChecklist({});
        setIsVerified(false);
        setVerifiedBy('');
      }
    } catch (err) {
      console.error('Gagal mengambil checklist:', err);
    } finally {
      setLoadingChecklist(false);
    }
  }, []);

  useEffect(() => {
    if (selectedSPPGId) {
      fetchReports(selectedSPPGId);
      fetchChecklist(selectedSPPGId);
    }
  }, [selectedSPPGId, fetchReports, fetchChecklist]);

  // Sinkronisasi filter periode antara bilah kepatuhan & filter arsip riwayat
  const handleSelectArchivePeriod = useCallback((nextPeriod) => {
    setSelectedPeriod(nextPeriod);
    if (nextPeriod === 'today' || nextPeriod === 'this-month' || nextPeriod === 'all' || /^\d{4}-\d{2}$/.test(nextPeriod)) {
      setStatsPeriod(nextPeriod);
    }
  }, []);

  const handleSelectStatsPeriod = useCallback((nextPeriod) => {
    setStatsPeriod(nextPeriod);
    if (nextPeriod === 'today' || nextPeriod === 'this-month' || nextPeriod === 'all' || /^\d{4}-\d{2}$/.test(nextPeriod)) {
      setSelectedPeriod(nextPeriod);
    }
  }, []);

  // Seluruh periode bulan yang tersedia di data laporan (misal: '2026-12', '2026-11')
  const availablePeriods = useMemo(() => {
    const set = new Set();
    reports.forEach((r) => {
      const d = normalizeReportDateStr(r.date);
      if (d.length >= 7) set.add(d.slice(0, 7));
    });
    return Array.from(set).sort().reverse();
  }, [reports]);

  // Pengelompokan laporan per bulan setelah difilter pencarian & periode
  const { groupedReports, totalFiltered, totalPortionsFiltered } = useMemo(() => {
    const todayWIB = getTodayWIB();
    const thisMonthWIB = todayWIB.slice(0, 7);

    let list = reports;
    if (reportSearch.trim()) {
      const q = reportSearch.toLowerCase();
      list = list.filter((r) => {
        const normDate = normalizeReportDateStr(r.date);
        return (
          (r.sppg_nama && r.sppg_nama.toLowerCase().includes(q)) ||
          (r.sppg_kecamatan && r.sppg_kecamatan.toLowerCase().includes(q)) ||
          (r.menu_name && r.menu_name.toLowerCase().includes(q)) ||
          (normDate && normDate.includes(q)) ||
          (r.menu_description && r.menu_description.toLowerCase().includes(q))
        );
      });
    }

    if (selectedPeriod !== 'all') {
      if (selectedPeriod === 'today') {
        list = list.filter((r) => normalizeReportDateStr(r.date) === todayWIB);
      } else if (selectedPeriod === 'this-month') {
        list = list.filter((r) => normalizeReportDateStr(r.date).startsWith(thisMonthWIB));
      } else {
        list = list.filter((r) => normalizeReportDateStr(r.date).startsWith(selectedPeriod));
      }
    }

    const groups = {};
    let totalPortions = 0;

    list.forEach((r) => {
      const normDate = normalizeReportDateStr(r.date);
      const monthKey = normDate.length >= 7 ? normDate.slice(0, 7) : 'Lainnya';
      if (!groups[monthKey]) groups[monthKey] = [];
      groups[monthKey].push(r);
      totalPortions += Number(r.portions_sent || 0);
    });

    return {
      groupedReports: groups,
      totalFiltered: list.length,
      totalPortionsFiltered: totalPortions,
    };
  }, [reports, reportSearch, selectedPeriod]);

  // Daftar seluruh laporan yang memiliki media untuk navigasi Lightbox
  const mediaReports = useMemo(() => {
    return reports.filter((r) => r.photo_url || r.video_url);
  }, [reports]);

  const toggleCollapseMonth = useCallback((monthKey) => {
    setCollapsedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(monthKey)) {
        next.delete(monthKey);
      } else {
        next.add(monthKey);
      }
      return next;
    });
  }, []);

  const handleNextLightbox = useCallback(() => {
    if (!lightboxReport || mediaReports.length === 0) return;
    const currentIndex = mediaReports.findIndex((r) => r.id === lightboxReport.id);
    const nextReport = currentIndex !== -1 && currentIndex < mediaReports.length - 1
      ? mediaReports[currentIndex + 1]
      : mediaReports[0];
    openReportLightbox(nextReport);
  }, [lightboxReport, mediaReports, openReportLightbox]);

  const handlePrevLightbox = useCallback(() => {
    if (!lightboxReport || mediaReports.length === 0) return;
    const currentIndex = mediaReports.findIndex((r) => r.id === lightboxReport.id);
    const prevReport = currentIndex > 0
      ? mediaReports[currentIndex - 1]
      : mediaReports[mediaReports.length - 1];
    openReportLightbox(prevReport);
  }, [lightboxReport, mediaReports, openReportLightbox]);

  // Keyboard navigation untuk Lightbox
  useEffect(() => {
    if (!lightboxReport) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxReport(null);
      if (e.key === 'ArrowRight') handleNextLightbox();
      if (e.key === 'ArrowLeft') handlePrevLightbox();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxReport, handleNextLightbox, handlePrevLightbox]);

  // Cek apakah tanggal yang dipilih adalah hari Sabtu / Minggu
  const isWeekend = useMemo(() => {
    if (!formDate) return false;
    const day = new Date(formDate).getUTCDay();
    return day === 0 || day === 6;
  }, [formDate]);

  // Handle Submit Laporan Harian
  const handleDailySubmit = async (e) => {
    e.preventDefault();
    if (!selectedSPPGId || selectedSPPGId === 'all') return;

    if (isWeekend) {
      addToast('Distribusi MBG hanya beroperasi pada hari kerja (Senin - Jumat).', 'error');
      return;
    }

    if (!menuName.trim()) {
      addToast('Nama menu makanan wajib diisi.', 'error');
      return;
    }

    const p = parseInt(portions, 10);
    if (isNaN(p) || p <= 0) {
      addToast('Jumlah porsi harus berupa angka lebih besar dari 0.', 'error');
      return;
    }

    setSubmittingReport(true);
    try {
      const formData = new FormData();
      formData.append('sppg_id', selectedSPPGId);
      formData.append('date', formDate);
      formData.append('menu_name', menuName.trim());
      formData.append('menu_description', menuDesc.trim());
      formData.append('portions_sent', p);
      formData.append('distribution_time', distTime);
      formData.append('notes', notes.trim());

      if (photoFile) formData.append('photo', photoFile);
      if (videoFile) formData.append('video', videoFile);

      const res = await submitDailyReport(formData);
      addToast(res.message || 'Laporan menu harian berhasil dipublikasikan!', 'success');

      // Reset form media & reload
      setPhotoFile(null);
      setVideoFile(null);
      setMenuName('');
      setMenuDesc('');
      setPortions('');
      setNotes('');
      fetchReports(selectedSPPGId);
      fetchReportingStats(statsPeriod, statsDate);
      refetch();
    } catch (err) {
      addToast(err.message || 'Gagal menyimpan laporan menu harian.', 'error');
    } finally {
      setSubmittingReport(false);
    }
  };

  // Kalkulasi Skor Live Checklist BGN
  const liveChecklistScore = useMemo(() => {
    let score = 0;
    let fulfilled = 0;

    // 1. Legalitas (12%)
    let i1 = 0;
    if (checklist.slhs_ada) i1 += 6;
    if (checklist.halal_ada) i1 += 6;
    if (i1 > 0) fulfilled++;
    score += i1;

    // 2. Staff (5%)
    let i2 = 0;
    if (checklist.staff_kepala_ada) i2 += 2;
    if (checklist.staff_gizi === 'gizi') i2 += 2;
    else if (checklist.staff_gizi === 'tekpang') i2 += 1;
    if (checklist.staff_keuangan_ada) i2 += 1;
    if (i2 > 0) fulfilled++;
    score += i2;

    // 3. Chef (6%)
    let i3 = 0;
    if (checklist.chef_hadir) i3 += 3;
    if (checklist.chef_paklaring) i3 += 3;
    if (i3 > 0) fulfilled++;
    score += i3;

    // 4. Air Minum (7%)
    let i4 = 0;
    if (checklist.air_minum === 'ro') i4 = 7;
    else if (checklist.air_minum === 'galon') i4 = 6;
    else if (checklist.air_minum === 'pdam') i4 = 4;
    if (i4 > 0) fulfilled++;
    score += i4;

    // 5. Air Masak (9%)
    let i5 = 0;
    if (checklist.air_masak === 'ro') i5 = 9;
    else if (checklist.air_masak === 'galon') i5 = 8;
    else if (checklist.air_masak === 'pdam') i5 = 6;
    else if (checklist.air_masak === 'sumur') i5 = 2;
    if (i5 > 0) fulfilled++;
    score += i5;

    // 6. Rantai Dingin (11%)
    let i6 = 0;
    if (checklist.chiller_suhu_ok) i6 += 5;
    else if (checklist.chiller_ada) i6 += 3;
    if (checklist.freezer_suhu_ok) i6 += 6;
    else if (checklist.freezer_ada) i6 += 3;
    if (i6 > 0) fulfilled++;
    score += i6;

    // 7. Kompor (4%)
    let i7 = 0;
    if (checklist.kompor_high_pressure_rasio_ok) i7 = 4;
    else if (checklist.kompor_ada_high_pressure) i7 = 2;
    else if (checklist.kompor_low_pressure_ok) i7 = 1;
    if (i7 > 0) fulfilled++;
    score += i7;

    // 8. Sanitasi (12%)
    let i8 = 0;
    const wCount = parseInt(checklist.wastafel_lokasi_count || 0, 10);
    i8 += Math.min(5, wCount) * 1.2;
    if (checklist.ipal_berfungsi) i8 += 4;
    if (checklist.grease_trap_berfungsi) i8 += 2;
    if (i8 > 0) fulfilled++;
    score += i8;

    // 9. APAR (5%)
    let i9 = 0;
    if (checklist.apar_tersedia_aktif) i9 = 5;
    if (i9 > 0) fulfilled++;
    score += i9;

    // 10. Label Ompreng (3%)
    let i10 = 0;
    if (checklist.label_batas_waktu) i10 += 1.5;
    if (checklist.label_larangan_bawa_pulang) i10 += 1.5;
    if (i10 > 0) fulfilled++;
    score += i10;

    // 11. Jenis Luasan (7%)
    let i11 = 0;
    if (checklist.luas_sesuai_pm) i11 = 7;
    else if (checklist.luas_bawah_standar) i11 = 3;
    if (i11 > 0) fulfilled++;
    score += i11;

    // 12. Gudang (8%)
    let i12 = 0;
    if (checklist.rak_stainless) i12 += 2;
    else if (checklist.rak_besi_plastik) i12 += 1.75;
    if (checklist.palet_stainless) i12 += 2;
    else if (checklist.palet_besi_plastik) i12 += 1.75;
    if (checklist.gudang_kering_basah_pisah) i12 += 4;
    if (i12 > 0) fulfilled++;
    score += Math.min(8, i12);

    // 13. Video Alur (8%)
    let i13 = 0;
    if (checklist.video_alur_tanpa_sekat_bocor) i13 = 8;
    else if (checklist.video_alur_ada_catatan) i13 = 6;
    else if (checklist.video_alur_url) i13 = 4;
    if (i13 > 0) fulfilled++;
    score += i13;

    // 14. CCTV (3%)
    let i14 = 0;
    if (checklist.cctv_semua_titik_kritis) i14 += 1.5;
    if (checklist.speedtest_ada) i14 += 1.5;
    if (i14 > 0) fulfilled++;
    score += i14;

    const total = Math.min(100, Math.round(score * 10) / 10);
    let rec = 'Tidak Layak Dilanjutkan';
    if (total >= 80) rec = 'Layak Dilanjutkan';
    else if (total >= 60) rec = 'Layak Dilanjutkan dengan Perbaikan';

    return { total, fulfilled, rec };
  }, [checklist]);

  // Handle Save Checklist
  const handleSaveChecklist = async () => {
    if (!selectedSPPGId || selectedSPPGId === 'all') return;
    setSavingChecklist(true);
    try {
      const payload = {
        checklist_data: checklist,
        is_verified: isVerified,
        verified_by: verifiedBy.trim() || null,
        verified_at: isVerified ? new Date().toISOString().slice(0, 10) : null,
      };
      await submitChecklist(selectedSPPGId, payload);
      addToast('Instrumen checklist kelayakan BGN berhasil diperbarui!', 'success');
      fetchChecklist(selectedSPPGId);
      refetch();
    } catch (err) {
      addToast(err.message || 'Gagal menyimpan checklist kelayakan.', 'error');
    } finally {
      setSavingChecklist(false);
    }
  };

  // Upload file media bukti checklist (dengan kompresi foto otomatis)
  const handleUploadMedia = async (key, file) => {
    if (!file) return;
    try {
      const processedFile = file.type?.startsWith('image/')
        ? await compressImageClient(file)
        : file;
      addToast(`Mengunggah berkas ${processedFile.name}...`, 'info');
      const res = await uploadChecklistMedia(processedFile);
      setChecklist((prev) => ({
        ...prev,
        [key]: res.file_url,
      }));
      addToast('Berkas berhasil diunggah.', 'success');
    } catch (err) {
      addToast(`Gagal unggah: ${err.message}`, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner / SPPG Selector */}
      <div
        className="glass-card rounded-2xl p-5 lg:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 border"
        style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <h3 className="text-base font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
              Pusat Pelaporan & Transparansi SPPG
            </h3>
          </div>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
            Laporan menu harian langsung dipublikasikan ke peta interaktif warga, terintegrasi dengan instrumen 14 indikator BGN.
          </p>
        </div>

        {/* Pengendali Akses SPPG (Isolasi Kepala SPPG vs Searchable Selector Admin) */}
        <div>
          {isKepala ? (
            <div
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border shadow-sm"
              style={{
                background: 'rgba(59, 130, 246, 0.08)',
                borderColor: 'rgba(59, 130, 246, 0.28)',
              }}
            >
              <svg className="w-4 h-4 text-blue-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 block">
                  Dapur SPPG Anda (Terkunci)
                </span>
                <span className="text-xs font-semibold block" style={{ color: 'var(--text-primary)' }}>
                  {currentSPPG?.nama || (user?.sppgId ? `SPPG #${user.sppgId}` : 'Belum Ditautkan')}
                </span>
                {currentSPPG?.alamat && (
                  <span className="text-[10px] truncate max-w-[280px] flex items-center gap-1" style={{ color: 'var(--text-muted)' }}>
                    <IconMapPin className="w-3 h-3 flex-shrink-0" style={{ color: 'var(--text-muted)' }} /> {currentSPPG.alamat}
                  </span>
                )}
              </div>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                Unit SPPG:
              </label>
              <SPPGSearchableSelect
                sppgList={sppgData}
                selectedId={selectedSPPGId}
                onSelect={(id) => setSelectedSPPGId(id)}
                reportedSppgIds={reportedSppgIds}
                allowAll={!isKepala}
              />
            </div>
          )}
        </div>
      </div>

      {/* Indikator Kepatuhan Pelaporan SPPG (Ringkasan SPPG Unik Melapor untuk Pemantauan Pimpinan) */}
      {(() => {
        const totalSppg = reportingStats?.total_sppg ?? sppgData.filter((s) => s.isActive !== false).length;
        const reportedCount = reportingStats?.reported_period_sppg ?? 0;
        const totalReportsPeriod = reportingStats?.total_reports_period ?? 0;
        const reportedToday = reportingStats?.reported_today_sppg ?? 0;
        const reportedAllTime = reportingStats?.reported_all_time_sppg ?? 0;
        const unreportedCount = Math.max(0, totalSppg - reportedCount);
        const complianceRate = reportingStats?.compliance_rate ?? (totalSppg > 0 ? Math.round((reportedCount / totalSppg) * 1000) / 10 : 0);
        const clampedProgress = Math.min(100, Math.max(0, complianceRate));
        const statsMonths = reportingStats?.available_months || availablePeriods;

        let periodTitle = 'SPPG Melapor Hari Ini';
        let periodSubtitle = `Unit SPPG unik yang telah mengirim laporan (${formatIndoDate(reportingStats?.today_date || getTodayWIB())})`;

        if (statsPeriod === 'this-month') {
          periodTitle = 'SPPG Melapor Bulan Ini';
          periodSubtitle = `${reportedCount} SPPG unik dari ${totalReportsPeriod} laporan masuk (${formatIndoMonth(reportingStats?.current_month || getTodayWIB().slice(0, 7))})`;
        } else if (statsPeriod === 'all') {
          periodTitle = 'Total SPPG Sudah Melapor';
          periodSubtitle = `${reportedCount} SPPG unik dari ${totalReportsPeriod} total laporan tersimpan`;
        } else if (statsPeriod === 'date') {
          periodTitle = `SPPG Melapor (${formatIndoDate(statsDate)})`;
          periodSubtitle = `${reportedCount} SPPG unik mengirim laporan pada tanggal terpilih`;
        } else if (/^\d{4}-\d{2}$/.test(statsPeriod)) {
          periodTitle = `SPPG Melapor (${formatIndoMonth(statsPeriod)})`;
          periodSubtitle = `${reportedCount} SPPG unik dari ${totalReportsPeriod} laporan masuk`;
        }

        const progressColor = complianceRate >= 75
          ? '#10b981'
          : complianceRate >= 40
            ? '#f59e0b'
            : '#2563eb';

        return (
          <div
            className="glass-card rounded-2xl p-4 lg:p-5 border space-y-4"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            {/* Baris Atas: Judul & Filter Periode Kepatuhan */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center gap-2.5">
                <div
                  className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0 border"
                  style={{
                    background: 'rgba(16, 185, 129, 0.12)',
                    borderColor: 'rgba(16, 185, 129, 0.28)',
                    color: '#10b981',
                  }}
                >
                  <IconCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-extrabold tracking-tight flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
                    <span>Pemantauan Kepatuhan Pelaporan SPPG</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25">
                      SPPG Unik
                    </span>
                  </h4>
                  <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                    {periodSubtitle}
                  </p>
                </div>
              </div>

              {/* Kontrol Periode & Tanggal */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="p-0.5 rounded-xl border inline-flex items-center gap-0.5"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                >
                  {[
                    { key: 'today', label: 'Hari Ini' },
                    { key: 'this-month', label: 'Bulan Ini' },
                    { key: 'all', label: 'Semua' },
                  ].map((opt) => {
                    const active = statsPeriod === opt.key;
                    return (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleSelectStatsPeriod(opt.key)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                          active ? 'bg-blue-600 text-white shadow-sm' : 'hover:text-blue-500'
                        }`}
                        style={{ color: active ? '#ffffff' : 'var(--text-secondary)' }}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {statsMonths.length > 0 && (
                  <select
                    aria-label="Filter bulan kepatuhan"
                    value={/^\d{4}-\d{2}$/.test(statsPeriod) ? statsPeriod : ''}
                    onChange={(e) => {
                      if (e.target.value) handleSelectStatsPeriod(e.target.value);
                    }}
                    className="px-2.5 py-1.5 rounded-xl text-[11px] font-semibold outline-none border cursor-pointer"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: /^\d{4}-\d{2}$/.test(statsPeriod) ? '#3b82f6' : 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="">Pilih Bulan...</option>
                    {statsMonths.map((ym) => (
                      <option key={ym} value={ym}>
                        {formatIndoMonth(ym)}
                      </option>
                    ))}
                  </select>
                )}

                <input
                  type="date"
                  aria-label="Filter tanggal spesifik kepatuhan"
                  value={statsPeriod === 'date' ? statsDate : ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val) {
                      setStatsDate(val);
                      setStatsPeriod('date');
                    } else {
                      handleSelectStatsPeriod('today');
                    }
                  }}
                  className="px-2.5 py-1 rounded-xl text-[11px] font-semibold outline-none border cursor-pointer"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: statsPeriod === 'date' ? '#3b82f6' : 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  title="Pilih tanggal spesifik untuk cek jumlah SPPG yang melapor"
                />

                <button
                  type="button"
                  onClick={() => fetchReportingStats(statsPeriod, statsDate)}
                  disabled={loadingStats}
                  className="p-1.5 rounded-xl border transition-all hover:border-blue-500/50 cursor-pointer disabled:opacity-50"
                  style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                  title="Segarkan statistik kepatuhan"
                >
                  <IconRefresh className={`w-3.5 h-3.5 ${loadingStats ? 'animate-spin' : ''}`} />
                </button>
              </div>
            </div>

            {/* Baris Statistik Utama */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Kartu 1: Jumlah SPPG Unik Melapor pada Periode Aktif (Metrik Utama) */}
              <div
                className="sm:col-span-2 rounded-xl p-3.5 border flex flex-col justify-between gap-2.5"
                style={{
                  background: 'rgba(16, 185, 129, 0.06)',
                  borderColor: 'rgba(16, 185, 129, 0.25)',
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
                      {periodTitle}
                    </span>
                    <div className="flex items-baseline gap-1.5 mt-1 tabular-nums">
                      <span className="text-2xl font-black tracking-tight" style={{ color: 'var(--text-primary)' }}>
                        {loadingStats && !reportingStats ? '—' : reportedCount.toLocaleString('id-ID')}
                      </span>
                      <span className="text-sm font-bold" style={{ color: 'var(--text-muted)' }}>
                        / {totalSppg.toLocaleString('id-ID')} SPPG
                      </span>
                    </div>
                  </div>

                  <span
                    className="px-2.5 py-1 rounded-xl text-xs font-black tabular-nums border"
                    style={{
                      background: 'var(--bg-surface)',
                      borderColor: 'rgba(16, 185, 129, 0.3)',
                      color: progressColor,
                    }}
                  >
                    {complianceRate.toLocaleString('id-ID', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%
                  </span>
                </div>

                {/* Progress Bar Kepatuhan */}
                <div className="space-y-1">
                  <div className="w-full h-2 rounded-full overflow-hidden" style={{ background: 'var(--bg-elevated)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{
                        width: `${clampedProgress}%`,
                        background: progressColor,
                      }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[10px] font-medium" style={{ color: 'var(--text-muted)' }}>
                    <span>Tingkat kepatuhan pelaporan</span>
                    <span className="tabular-nums">{totalReportsPeriod.toLocaleString('id-ID')} entri laporan pada periode ini</span>
                  </div>
                </div>
              </div>

              {/* Kartu 2: SPPG Belum Melapor pada Periode Aktif */}
              <div
                className="rounded-xl p-3.5 border flex flex-col justify-between"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  Belum Melapor (Periode Ini)
                </span>
                <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-xl font-black text-amber-600 dark:text-amber-400">
                    {loadingStats && !reportingStats ? '—' : unreportedCount.toLocaleString('id-ID')}
                  </span>
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>SPPG</span>
                </div>
                <span className="text-[10px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                  Dari {totalSppg.toLocaleString('id-ID')} unit SPPG aktif
                </span>
              </div>

              {/* Kartu 3: Referensi Cepat (Hari Ini atau Total Pernah Melapor) */}
              <div
                className="rounded-xl p-3.5 border flex flex-col justify-between"
                style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                  {statsPeriod === 'today' ? 'Total SPPG Pernah Melapor' : 'SPPG Melapor Hari Ini'}
                </span>
                <div className="mt-1.5 flex items-baseline gap-1.5 tabular-nums">
                  <span className="text-xl font-black text-blue-600 dark:text-blue-400">
                    {loadingStats && !reportingStats
                      ? '—'
                      : (statsPeriod === 'today' ? reportedAllTime : reportedToday).toLocaleString('id-ID')}
                  </span>
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>
                    / {totalSppg.toLocaleString('id-ID')} SPPG
                  </span>
                </div>
                <span className="text-[10px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                  {statsPeriod === 'today'
                    ? 'Akumulasi unit unik seluruh periode'
                    : `Tanggal ${formatIndoDate(reportingStats?.today_date || getTodayWIB())}`}
                </span>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Warning jika akun Kepala SPPG belum ditautkan ke SPPG di database */}
      {isKepala && !user?.sppgId && (
        <div className="p-4 rounded-xl border text-xs leading-relaxed flex items-start gap-3 bg-red-500/10 border-red-500/25 text-red-300">
          <svg className="w-5 h-5 flex-shrink-0 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
          <div>
            <p className="font-bold mb-0.5">Akun Belum Ditautkan ke Dapur SPPG</p>
            <p className="text-[11px] text-red-200">
              Akun Anda berstatus sebagai Kepala SPPG, namun belum memiliki penugasan unit dapur spesifik. Silakan hubungi Administrator untuk menghubungkan akun Anda ke dapur SPPG yang bersangkutan.
            </p>
          </div>
        </div>
      )}

      {/* Sub-Tab Navigation */}
      <div className="flex items-center gap-2 border-b pb-3" style={{ borderColor: 'var(--border-subtle)' }}>
        <button
          onClick={() => setSubTab('daily')}
          className="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2"
          style={{
            background: subTab === 'daily' ? 'rgba(59, 130, 246, 0.15)' : 'transparent',
            color: subTab === 'daily' ? '#60a5fa' : 'var(--text-muted)',
            border: subTab === 'daily' ? '1px solid rgba(59, 130, 246, 0.3)' : '1px solid transparent',
          }}
        >
          <IconFood className="w-4 h-4" /> Laporan Menu Harian (Live)
        </button>

        <button
          onClick={() => setSubTab('checklist')}
          className="px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2"
          style={{
            background: subTab === 'checklist' ? 'rgba(16, 185, 129, 0.15)' : 'transparent',
            color: subTab === 'checklist' ? '#34d399' : 'var(--text-muted)',
            border: subTab === 'checklist' ? '1px solid rgba(16, 185, 129, 0.3)' : '1px solid transparent',
          }}
        >
          <IconClipboard className="w-4 h-4" /> Checklist Kelayakan BGN (14 Indikator)
          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-500/20 text-emerald-300">
            {liveChecklistScore.total}%
          </span>
        </button>
      </div>

      {/* VIEW 1: LAPORAN MENU HARIAN */}
      {subTab === 'daily' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Kolom Kiri: Form Input Laporan Harian (disembunyikan saat mode Semua Unit SPPG) */}
          {!isAllSPPG && (
          <div className="lg:col-span-5 space-y-4">
            <div
              className="glass-card rounded-2xl p-5 border"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <h4 className="text-sm font-bold mb-1" style={{ color: 'var(--text-primary)' }}>
                Input Menu MBG Hari Ini
              </h4>
              <p className="text-[11px] mb-4" style={{ color: 'var(--text-muted)' }}>
                Unggah dokumentasi menu yang dimasak dan disajikan hari ini. Data langsung tayang di portal peta publik.
              </p>

              <form onSubmit={handleDailySubmit} className="space-y-3.5">
                {/* Tanggal & Jam Distribusi */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-muted)' }}>
                      Tanggal Distribusi
                    </label>
                    <input
                      type="date"
                      value={formDate}
                      onChange={(e) => setFormDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs font-semibold outline-none border"
                      style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-muted)' }}>
                      Jam Distribusi
                    </label>
                    <input
                      type="time"
                      value={distTime}
                      onChange={(e) => setDistTime(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl text-xs font-semibold outline-none border"
                      style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                      required
                    />
                  </div>
                </div>

                {isWeekend && (
                  <div className="p-2.5 rounded-xl text-[11px] font-medium bg-amber-500/10 border border-amber-500/20 text-amber-300 flex items-start gap-2">
                    <IconWarning className="w-4 h-4 flex-shrink-0 text-amber-400 mt-0.5" />
                    <span>Tanggal ini jatuh pada akhir pekan (Sabtu/Minggu). Program MBG sekolah hanya beroperasi pada hari kerja aktif.</span>
                  </div>
                )}

                {/* Nama Menu */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-muted)' }}>
                    Nama Menu Hidangan
                  </label>
                  <input
                    type="text"
                    value={menuName}
                    onChange={(e) => setMenuName(e.target.value)}
                    placeholder="Contoh: Ayam Fillet Teriyaki & Sayur Capcay"
                    className="w-full px-3 py-2 rounded-xl text-xs font-medium outline-none border"
                    style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                    required
                  />
                </div>

                {/* Jumlah Porsi */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-muted)' }}>
                    Jumlah Porsi Terdistribusi
                  </label>
                  <input
                    type="number"
                    value={portions}
                    onChange={(e) => setPortions(e.target.value)}
                    placeholder="Contoh: 1250"
                    className="w-full px-3 py-2 rounded-xl text-xs font-medium outline-none border"
                    style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                    required
                  />
                </div>

                {/* Deskripsi Menu & Gizi */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-muted)' }}>
                    Rincian Komposisi / Lauk Gizi
                  </label>
                  <textarea
                    rows={2}
                    value={menuDesc}
                    onChange={(e) => setMenuDesc(e.target.value)}
                    placeholder="Nasi pulen, ayam saus teriyaki, tumis sayur wortel brokoli, pisang barangan, susu UHT..."
                    className="w-full px-3 py-2 rounded-xl text-xs font-medium outline-none border resize-none"
                    style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>

                {/* Upload Foto Menu */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      Foto Menu Masakan (JPG/PNG/WEBP)
                    </label>
                    {photoFile && (
                      <button
                        type="button"
                        onClick={() => setPhotoFile(null)}
                        className="text-[10px] text-red-400 hover:text-red-300 font-bold"
                      >
                        Batal Pilih Foto
                      </button>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files[0] || null;
                      if (!file) {
                        setPhotoFile(null);
                        return;
                      }
                      const compressed = await compressImageClient(file);
                      setPhotoFile(compressed);
                    }}
                    className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-500 cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  />
                  {photoPreview && (
                    <div className="mt-2.5 relative rounded-xl overflow-hidden border border-blue-500/30 bg-black/40 aspect-video max-h-48 group flex items-center justify-center">
                      <img
                        src={photoPreview}
                        alt="Preview Foto Menu"
                        className="w-full h-full object-contain"
                      />
                      <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md text-[10px] font-bold text-white flex items-center gap-1.5">
                        <IconCamera className="w-3.5 h-3.5" />
                        <span>Pratinjau Foto ({((photoFile?.size || 0) / (1024 * 1024)).toFixed(2)} MB)</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Upload Video Alur/Masakan */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      Video Dokumentasi Sajian / Pemorsian (MP4/WEBM/MOV)
                    </label>
                    {videoFile && (
                      <button
                        type="button"
                        onClick={() => setVideoFile(null)}
                        className="text-[10px] text-red-400 hover:text-red-300 font-bold"
                      >
                        Batal Pilih Video
                      </button>
                    )}
                  </div>
                  <input
                    type="file"
                    accept="video/*"
                    onChange={(e) => setVideoFile(e.target.files[0] || null)}
                    className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-emerald-600 file:text-white hover:file:bg-emerald-500 cursor-pointer"
                    style={{ color: 'var(--text-secondary)' }}
                  />
                  {videoPreview && (
                    <div className="mt-2.5 relative rounded-xl overflow-hidden border border-emerald-500/30 bg-black/40 aspect-video max-h-48 group flex items-center justify-center">
                      <video
                        src={videoPreview}
                        controls
                        className="w-full h-full object-contain"
                      />
                      <div className="absolute top-2 left-2 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md text-[10px] font-bold text-white flex items-center gap-1.5 pointer-events-none">
                        <IconVideo className="w-3.5 h-3.5" />
                        <span>Pratinjau Video ({((videoFile?.size || 0) / (1024 * 1024)).toFixed(2)} MB)</span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Catatan Tambahan */}
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: 'var(--text-muted)' }}>
                    Catatan Operasional Dapur
                  </label>
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Contoh: Pengiriman lancar, tiba 15 menit sebelum jam istirahat"
                    className="w-full px-3 py-2 rounded-xl text-xs font-medium outline-none border"
                    style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={submittingReport || isWeekend}
                  className="w-full py-2.5 rounded-xl text-xs font-bold transition-all shadow-md active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                  style={{
                    background: '#2563eb',
                    color: '#ffffff',
                  }}
                >
                  <IconPublish className="w-4 h-4" />
                  <span>{submittingReport ? 'Menyimpan & Mempublikasikan...' : 'Publikasikan Menu Hari Ini (Live)'}</span>
                </button>
              </form>
            </div>
          </div>
          )}

          {/* Kolom Kanan: Riwayat Laporan & Galeri Foto Terpublikasi */}
          <div className={`${isAllSPPG ? 'lg:col-span-12' : 'lg:col-span-7'} space-y-4`}>
            <div
              className="glass-card rounded-2xl p-5 border space-y-4"
              style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              {/* Header Kartu & Segmented View Switcher */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                      Arsip & Galeri Menu Terpublikasi ({reports.length})
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 text-emerald-600 dark:text-emerald-400">
                      Tersimpan Permanen
                    </span>
                  </div>
                  <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-muted)' }}>
                    Dokumentasi visual sajian makanan bergizi gratis untuk {isAllSPPG ? 'seluruh unit SPPG aktif' : (currentSPPG?.nama || 'SPPG terpilih')}.
                  </p>
                </div>

                <div className="flex items-center gap-2 self-start sm:self-auto">
                  {/* Segmented Button: Galeri vs Daftar */}
                  <div className="p-0.5 rounded-xl border flex items-center gap-1" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <button
                      type="button"
                      onClick={() => setReportViewMode('gallery')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        reportViewMode === 'gallery'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'hover:text-blue-500'
                      }`}
                      style={{ color: reportViewMode === 'gallery' ? '#ffffff' : 'var(--text-secondary)' }}
                      title="Tampilan Galeri Foto"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                        <rect x="3" y="3" width="7" height="7" rx="1" />
                        <rect x="14" y="3" width="7" height="7" rx="1" />
                        <rect x="14" y="14" width="7" height="7" rx="1" />
                        <rect x="3" y="14" width="7" height="7" rx="1" />
                      </svg>
                      <span>Galeri</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportViewMode('list')}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                        reportViewMode === 'list'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'hover:text-blue-500'
                      }`}
                      style={{ color: reportViewMode === 'list' ? '#ffffff' : 'var(--text-secondary)' }}
                      title="Tampilan Daftar Rinci"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth={2}>
                        <line x1="8" y1="6" x2="21" y2="6" />
                        <line x1="8" y1="12" x2="21" y2="12" />
                        <line x1="8" y1="18" x2="21" y2="18" />
                        <line x1="3" y1="6" x2="3.01" y2="6" />
                        <line x1="3" y1="12" x2="3.01" y2="12" />
                        <line x1="3" y1="18" x2="3.01" y2="18" />
                      </svg>
                      <span>Daftar</span>
                    </button>
                  </div>

                  <button
                    onClick={() => fetchReports(selectedSPPGId)}
                    className="p-1.5 rounded-xl border transition-all hover:border-blue-500/50"
                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                    title="Segarkan Riwayat Data"
                  >
                    <IconRefresh className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Bilah Filter Waktu & Pencarian Cepat */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
                {/* Search Input */}
                <div className="relative flex-1">
                  <svg className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: 'var(--text-muted)' }} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  <input
                    type="text"
                    value={reportSearch}
                    onChange={(e) => setReportSearch(e.target.value)}
                    placeholder={isAllSPPG ? 'Cari nama SPPG, menu makanan, atau tanggal...' : 'Cari nama menu makanan atau tanggal...'}
                    className="w-full pl-8 pr-7 py-2 rounded-xl text-xs font-medium outline-none border transition-all"
                    style={{
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-primary)',
                      borderColor: 'var(--border-subtle)',
                    }}
                  />
                  {reportSearch && (
                    <button
                      type="button"
                      onClick={() => setReportSearch('')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold w-4 h-4 rounded-full flex items-center justify-center"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      ✕
                    </button>
                  )}
                </div>

                {/* Periode Dropdown */}
                <div className="flex items-center gap-2">
                  <select
                    value={selectedPeriod}
                    onChange={(e) => handleSelectArchivePeriod(e.target.value)}
                    className="px-3 py-2 rounded-xl text-xs font-semibold outline-none border cursor-pointer"
                    style={{
                      background: 'var(--bg-elevated)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    <option value="all">Semua Periode ({reports.length})</option>
                    <option value="today">Hari Ini</option>
                    <option value="this-month">Bulan Ini</option>
                    {availablePeriods.map((p) => (
                      <option key={p} value={p}>
                        {formatIndoMonth(p)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Status Ringkasan Filter */}
              {(reportSearch || selectedPeriod !== 'all') && (
                <div className="flex items-center justify-between text-[11px] px-1" style={{ color: 'var(--text-secondary)' }}>
                  <span>
                    Menampilkan <strong>{totalFiltered}</strong> menu • <strong>{Number(totalPortionsFiltered).toLocaleString('id-ID')}</strong> porsi
                  </span>
                  <button
                    onClick={() => { setReportSearch(''); handleSelectArchivePeriod('all'); }}
                    className="text-blue-600 dark:text-blue-400 font-bold hover:underline"
                  >
                    Reset Filter
                  </button>
                </div>
              )}

              {/* Konten Utama Riwayat Menu */}
              {loadingReports ? (
                <div className="py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
                  Memuat arsip riwayat menu...
                </div>
              ) : totalFiltered === 0 ? (
                <div className="py-12 text-center rounded-xl border border-dashed text-xs space-y-1" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <IconFood className="w-8 h-8 mx-auto mb-2 opacity-40 text-blue-500" />
                  <p className="font-semibold" style={{ color: 'var(--text-primary)' }}>Tidak Ada Menu yang Ditemukan</p>
                  <p className="text-[11px]">
                    {reportSearch || selectedPeriod !== 'all'
                      ? 'Coba ubah kata kunci pencarian atau pilih filter periode lain.'
                      : 'Belum ada menu harian yang dipublikasikan untuk unit SPPG ini.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4 max-h-[68vh] overflow-y-auto pr-1">
                  {Object.entries(groupedReports).map(([monthKey, list]) => {
                    const isCollapsed = collapsedMonths.has(monthKey);
                    const totalMonthPortions = list.reduce((acc, cur) => acc + Number(cur.portions_sent || 0), 0);

                    return (
                      <div
                        key={monthKey}
                        className="rounded-2xl border overflow-hidden transition-all shadow-sm"
                        style={{
                          background: 'var(--bg-elevated)',
                          borderColor: 'var(--border-subtle)',
                        }}
                      >
                        {/* Header Grup Bulan (Akordion Lipat Otomatis) */}
                        <div
                          onClick={() => toggleCollapseMonth(monthKey)}
                          className="px-4 py-3 flex items-center justify-between cursor-pointer select-none transition-colors hover:bg-black/5 dark:hover:bg-white/5"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0">
                              <IconCalendar className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                              <h5 className="text-xs font-bold leading-tight" style={{ color: 'var(--text-primary)' }}>
                                {formatIndoMonth(monthKey)}
                              </h5>
                              <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                                {list.length} sajian menu • {Number(totalMonthPortions).toLocaleString('id-ID')} porsi terkirim
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className="text-[10px] px-2 py-0.5 rounded-full font-semibold border"
                              style={{
                                background: 'var(--bg-surface)',
                                borderColor: 'var(--border-subtle)',
                                color: 'var(--text-secondary)',
                              }}
                            >
                              {isCollapsed ? 'Buka' : 'Lipat'}
                            </span>
                            <svg
                              className={`w-4 h-4 transition-transform duration-200 ${isCollapsed ? '' : 'rotate-180'}`}
                              style={{ color: 'var(--text-muted)' }}
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                          </div>
                        </div>

                        {/* Konten Menu di Bulan Terpilih */}
                        {!isCollapsed && (
                          <div className="p-3 border-t" style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}>
                            {reportViewMode === 'gallery' ? (
                              /* TAMPILAN GALERI GRID FOTO (Foto Tidak Menumpuk) */
                              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
                                {list.map((r) => (
                                  <div
                                    key={r.id}
                                    onClick={() => openReportLightbox(r)}
                                    className="group rounded-xl border overflow-hidden cursor-pointer transition-all hover:border-blue-500/50 hover:shadow-lg flex flex-col"
                                    style={{
                                      background: 'var(--bg-elevated)',
                                      borderColor: 'var(--border-subtle)',
                                    }}
                                  >
                                    {/* Wadah Foto / Video Thumbnail */}
                                    <div className="relative aspect-[4/3] bg-black/40 overflow-hidden flex items-center justify-center">
                                      <ReportImagePreview
                                        src={r.photo_url}
                                        alt={r.menu_name}
                                        variant="card"
                                        hasVideo={Boolean(r.video_url)}
                                        fallbackTitle={r.menu_name}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                                      />

                                      {/* Badge Tanggal (Kiri Atas) */}
                                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/75 backdrop-blur-md text-[10px] font-bold text-white shadow-md">
                                        {formatIndoDate(r.date)}
                                      </div>

                                      {/* Badge Porsi (Kanan Atas) */}
                                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-blue-600/90 backdrop-blur-md text-[10px] font-bold text-white shadow-md">
                                        {Number(r.portions_sent || 0).toLocaleString('id-ID')} Porsi
                                      </div>

                                      {/* Tombol Putar Video Langsung */}
                                      {r.video_url && (
                                        <button
                                          type="button"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            openReportLightbox(r, 'video');
                                          }}
                                          className="absolute bottom-2 right-2 z-10 px-2.5 py-1 rounded-lg bg-emerald-600/95 hover:bg-emerald-500 backdrop-blur-sm text-[10px] font-bold text-white flex items-center gap-1 shadow-md transition-colors cursor-pointer"
                                          title="Putar video dokumentasi"
                                        >
                                          <IconVideo className="w-3 h-3 text-white" />
                                          <span>Putar Video</span>
                                        </button>
                                      )}

                                      {/* Hover Hint Overlay */}
                                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                        <span className="px-2.5 py-1 rounded-lg bg-black/80 backdrop-blur-md text-white text-[10px] font-bold flex items-center gap-1 shadow-lg">
                                          {r.photo_url && r.video_url
                                            ? 'Lihat Foto & Video'
                                            : r.video_url
                                              ? 'Putar Video'
                                              : 'Perbesar Foto'}
                                        </span>
                                      </div>
                                    </div>

                                    {/* Keterangan Sajian Menu */}
                                    <div className="p-3 flex-1 flex flex-col justify-between">
                                      <div>
                                        {r.sppg_nama && (
                                          <div className="mb-1 flex items-center gap-1.5">
                                            <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 truncate max-w-full">
                                              {r.sppg_nama}
                                            </span>
                                          </div>
                                        )}
                                        <h6 className="text-xs font-bold line-clamp-1 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" style={{ color: 'var(--text-primary)' }}>
                                          {r.menu_name}
                                        </h6>
                                        <p className="text-[11px] mt-1 line-clamp-2 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                                          {r.menu_description || 'Menu gizi seimbang MBG'}
                                        </p>
                                      </div>

                                      <div className="mt-2.5 pt-2 border-t flex items-center justify-between text-[10px]" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}>
                                        <span>{r.distribution_time ? `${r.distribution_time.slice(0, 5)} WIB` : 'Distribusi Pagi'}</span>
                                        <span className="font-semibold text-blue-600 dark:text-blue-400 group-hover:underline">Buka Arsip →</span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              /* TAMPILAN DAFTAR RINCI (LIST VIEW) */
                              <div className="space-y-2">
                                {list.map((r) => (
                                  <div
                                    key={r.id}
                                    onClick={() => openReportLightbox(r)}
                                    className="p-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 transition-all hover:border-blue-500/50 cursor-pointer group"
                                    style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
                                  >
                                    <div className="flex items-start gap-3 min-w-0">
                                      {/* Thumbnail Foto */}
                                      <ReportImagePreview
                                        src={r.photo_url}
                                        alt={r.menu_name}
                                        variant="thumb"
                                        hasVideo={Boolean(r.video_url)}
                                        className="w-14 h-14 rounded-lg object-cover border border-black/10 dark:border-white/10 group-hover:scale-105 transition-transform"
                                      />

                                      <div className="min-w-0">
                                        {r.sppg_nama && (
                                          <div className="mb-0.5">
                                            <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20">
                                              {r.sppg_nama}
                                            </span>
                                          </div>
                                        )}
                                        <div className="flex flex-wrap items-center gap-2">
                                          <span className="text-xs font-bold group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors" style={{ color: 'var(--text-primary)' }}>
                                            {r.menu_name}
                                          </span>
                                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-green-500/15 text-green-600 dark:text-green-400">
                                            Live
                                          </span>
                                          {r.video_url && (
                                            <button
                                              type="button"
                                              onClick={(e) => {
                                                e.stopPropagation();
                                                openReportLightbox(r, 'video');
                                              }}
                                              className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 inline-flex items-center gap-1 cursor-pointer"
                                            >
                                              <IconVideo className="w-2.5 h-2.5" />
                                              <span>Putar Video</span>
                                            </button>
                                          )}
                                        </div>
                                        <p className="text-[11px] mt-0.5 line-clamp-1" style={{ color: 'var(--text-muted)' }}>
                                          {r.menu_description || 'Menu gizi seimbang MBG'}
                                        </p>
                                        <div className="flex items-center gap-3 mt-1.5 text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                                          <span className="flex items-center gap-1 font-medium"><IconCalendar className="w-3 h-3 text-blue-500" /> {formatIndoDate(r.date)}</span>
                                          {r.distribution_time && <span>{r.distribution_time.slice(0, 5)} WIB</span>}
                                        </div>
                                      </div>
                                    </div>

                                    <div className="text-right flex-shrink-0 sm:border-l pl-0 sm:pl-4 self-end sm:self-auto" style={{ borderColor: 'var(--border-subtle)' }}>
                                      <span className="text-[10px] uppercase font-bold block" style={{ color: 'var(--text-muted)' }}>
                                        Porsi Terdistribusi
                                      </span>
                                      <span className="text-sm font-extrabold text-blue-600 dark:text-blue-400">
                                        {Number(r.portions_sent || 0).toLocaleString('id-ID')}
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* LIGHTBOX MODAL — PREVIEW FOTO & PEMUTAR VIDEO LAPORAN */}
      {lightboxReport && createPortal(
        (() => {
          const hasPhoto = Boolean(lightboxReport.photo_url);
          const hasVideo = Boolean(lightboxReport.video_url);
          const activeTab = (lightboxMediaTab === 'video' && hasVideo)
            ? 'video'
            : hasPhoto
              ? 'photo'
              : hasVideo
                ? 'video'
                : 'none';
          const activeMediaUrl = activeTab === 'video'
            ? getMediaUrl(lightboxReport.video_url)
            : activeTab === 'photo'
              ? getMediaUrl(lightboxReport.photo_url)
              : '';

          return (
            <div
              className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-6"
              style={{ background: 'rgba(5, 10, 20, 0.92)', backdropFilter: 'blur(10px)' }}
              onClick={() => setLightboxReport(null)}
            >
              <div
                className="relative max-w-4xl w-full max-h-[92vh] flex flex-col rounded-3xl overflow-hidden border shadow-2xl animate-in zoom-in-95 duration-200"
                style={{
                  background: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                }}
                onClick={(e) => e.stopPropagation()}
              >
                {/* Header Lightbox */}
                <div
                  className="px-5 py-3.5 border-b flex flex-wrap items-center justify-between gap-3 flex-shrink-0"
                  style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-elevated)' }}
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <div className="w-8 h-8 rounded-xl bg-blue-500/10 flex items-center justify-center flex-shrink-0">
                      {activeTab === 'video' ? (
                        <IconVideo className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <IconFood className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {lightboxReport.menu_name}
                      </h3>
                      <p className="text-[11px] truncate" style={{ color: 'var(--text-muted)' }}>
                        {lightboxReport.sppg_nama ? `${lightboxReport.sppg_nama} • ` : ''}{formatIndoDate(lightboxReport.date)} {lightboxReport.distribution_time ? `• ${lightboxReport.distribution_time.slice(0, 5)} WIB` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {/* Switcher Foto vs Video apabila laporan melampirkan keduanya */}
                    {hasPhoto && hasVideo && (
                      <div
                        className="p-0.5 rounded-xl border inline-flex items-center gap-0.5"
                        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                      >
                        <button
                          type="button"
                          onClick={() => setLightboxMediaTab('photo')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all inline-flex items-center gap-1 cursor-pointer ${
                            activeTab === 'photo' ? 'bg-blue-600 text-white shadow-sm' : ''
                          }`}
                          style={{ color: activeTab === 'photo' ? '#ffffff' : 'var(--text-secondary)' }}
                        >
                          <IconCamera className="w-3.5 h-3.5" />
                          <span>Foto</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setLightboxMediaTab('video')}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all inline-flex items-center gap-1 cursor-pointer ${
                            activeTab === 'video' ? 'bg-emerald-600 text-white shadow-sm' : ''
                          }`}
                          style={{ color: activeTab === 'video' ? '#ffffff' : 'var(--text-secondary)' }}
                        >
                          <IconVideo className="w-3.5 h-3.5" />
                          <span>Video</span>
                        </button>
                      </div>
                    )}

                    {activeMediaUrl && (
                      <a
                        href={activeMediaUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 hover:border-blue-500/50"
                        style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                      >
                        <span>{activeTab === 'video' ? 'Buka Video ↗' : 'Buka Foto Penuh ↗'}</span>
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => setLightboxReport(null)}
                      aria-label="Tutup pratinjau media"
                      className="w-8 h-8 rounded-full flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 transition-colors cursor-pointer"
                      style={{ background: 'var(--bg-surface)' }}
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {/* Area Tampilan Media (Foto / Video) */}
                <div className="relative flex-1 bg-black/85 min-h-[300px] max-h-[60vh] flex items-center justify-center overflow-hidden p-3">
                  {activeTab === 'photo' ? (
                    <ReportImagePreview
                      src={lightboxReport.photo_url}
                      alt={lightboxReport.menu_name}
                      variant="lightbox"
                      fallbackTitle={lightboxReport.menu_name}
                      className="max-w-full max-h-[56vh] w-auto h-auto object-contain rounded-xl select-none"
                    />
                  ) : activeTab === 'video' ? (
                    <ReportVideoPlayer
                      src={lightboxReport.video_url}
                      poster={lightboxReport.photo_url}
                      title={lightboxReport.menu_name}
                      className="max-w-full max-h-[52vh] w-full h-auto object-contain rounded-xl bg-black"
                    />
                  ) : (
                    <div className="text-center py-16" style={{ color: 'var(--text-muted)' }}>
                      <IconFood className="w-12 h-12 mx-auto mb-2 opacity-50" />
                      <p className="text-xs">Tidak ada lampiran foto atau video untuk menu ini.</p>
                    </div>
                  )}

                  {/* Tombol Navigasi Next/Prev di Layar */}
                  {mediaReports.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={handlePrevLightbox}
                        className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition-all shadow-lg backdrop-blur-sm cursor-pointer"
                        title="Menu Sebelumnya (Panah Kiri)"
                      >
                        ❮
                      </button>
                      <button
                        type="button"
                        onClick={handleNextLightbox}
                        className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition-all shadow-lg backdrop-blur-sm cursor-pointer"
                        title="Menu Berikutnya (Panah Kanan)"
                      >
                        ❯
                      </button>
                    </>
                  )}
                </div>

                {/* Drawer Info Detail Sajian */}
                <div
                  className="p-4 sm:p-5 border-t grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs flex-shrink-0"
                  style={{ borderColor: 'var(--border-subtle)', background: 'var(--bg-surface)' }}
                >
                  <div className="sm:col-span-2 space-y-1">
                    <span className="text-[10px] uppercase font-bold tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      Deskripsi Menu & Catatan Dapur
                    </span>
                    <p className="text-xs leading-relaxed" style={{ color: 'var(--text-primary)' }}>
                      {lightboxReport.menu_description || 'Menu gizi seimbang program Makan Bergizi Gratis (MBG) Kota Bandung.'}
                    </p>
                    {lightboxReport.notes && (
                      <p className="text-[11px] mt-1 font-medium" style={{ color: 'var(--text-secondary)' }}>
                        Catatan: {lightboxReport.notes}
                      </p>
                    )}
                  </div>

                  <div className="p-3 rounded-xl border flex flex-col justify-center" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <span className="text-[10px] uppercase font-bold tracking-wider" style={{ color: 'var(--text-muted)' }}>
                      Porsi Terdistribusi
                    </span>
                    <span className="text-lg font-black text-blue-600 dark:text-blue-400">
                      {Number(lightboxReport.portions_sent || 0).toLocaleString('id-ID')} Porsi
                    </span>
                    <span className="text-[10px]" style={{ color: 'var(--text-muted)' }}>
                      Terverifikasi Langsung Live
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })(),
        document.body
      )}

      {/* VIEW 2: FORM CHECKLIST KELAYAKAN BGN (14 INDIKATOR) */}
      {subTab === 'checklist' && isAllSPPG && (
        <div
          className="glass-card rounded-2xl p-8 border text-center space-y-4"
          style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-center mx-auto">
            <IconClipboard className="w-6 h-6 text-emerald-500" />
          </div>
          <div className="max-w-md mx-auto space-y-1.5">
            <h4 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
              Pilih Unit SPPG untuk Checklist Kelayakan BGN
            </h4>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              Instrumen 14 indikator kelayakan diisi per unit dapur SPPG. Pilih unit SPPG di bawah ini (atau lewat pemilih di kanan atas) untuk melihat dan memperbarui skor kelayakannya.
            </p>
          </div>
          <div className="flex justify-center pt-1">
            <SPPGSearchableSelect
              sppgList={sppgData}
              selectedId={selectedSPPGId}
              onSelect={(id) => setSelectedSPPGId(id)}
              reportedSppgIds={reportedSppgIds}
              allowAll={false}
            />
          </div>
        </div>
      )}

      {subTab === 'checklist' && !isAllSPPG && (
        <div className="space-y-6">
          {/* Status Header Skor BGN */}
          <div
            className="glass-card rounded-2xl p-5 lg:p-6 border flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
            style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-emerald-400">
                  Formulir Inspeksi Kelayakan Operasional Satgas MBG
                </span>
              </div>
              <h3 className="text-lg font-extrabold tracking-tight" style={{ color: 'var(--text-primary)' }}>
                {currentSPPG?.nama || 'SPPG Terpilih'}
              </h3>
              <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                Instrumen resmi penilaian 14 indikator sesuai Standar Operasional Badan Gizi Nasional (Bobot 100%).
              </p>
            </div>

            {/* Score & Recommendation Widget */}
            <div className="flex items-center gap-4">
              <div className="text-right">
                <span className="text-[10px] font-bold uppercase tracking-wider block" style={{ color: 'var(--text-muted)' }}>
                  Total Skor Kelayakan
                </span>
                <span className="text-2xl font-black text-emerald-400">
                  {liveChecklistScore.total}%
                </span>
                <span className="text-[10px] block font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  {liveChecklistScore.fulfilled}/14 Indikator Terpenuhi
                </span>
              </div>

              <div
                className="px-3.5 py-2 rounded-xl text-xs font-extrabold border"
                style={{
                  background:
                    liveChecklistScore.total >= 80
                      ? 'rgba(16, 185, 129, 0.15)'
                      : liveChecklistScore.total >= 60
                      ? 'rgba(245, 158, 11, 0.15)'
                      : 'rgba(239, 68, 68, 0.15)',
                  borderColor:
                    liveChecklistScore.total >= 80
                      ? 'rgba(16, 185, 129, 0.3)'
                      : liveChecklistScore.total >= 60
                      ? 'rgba(245, 158, 11, 0.3)'
                      : 'rgba(239, 68, 68, 0.3)',
                  color:
                    liveChecklistScore.total >= 80
                      ? '#34d399'
                      : liveChecklistScore.total >= 60
                      ? '#fbbf24'
                      : '#f87171',
                }}
              >
                {liveChecklistScore.rec}
              </div>
            </div>
          </div>

          {/* Pengaturan Verifikasi Satgas MBG Pusat */}
          <div
            className="p-4 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center gap-3">
              <input
                type="checkbox"
                id="isVerifiedCheck"
                checked={isVerified}
                onChange={(e) => setIsVerified(e.target.checked)}
                className="w-4 h-4 rounded text-blue-600 focus:ring-0 cursor-pointer"
              />
              <label htmlFor="isVerifiedCheck" className="text-xs font-bold cursor-pointer" style={{ color: 'var(--text-primary)' }}>
                Tandai Sudah Diverifikasi Satgas MBG Pusat (Audit Resmi)
              </label>
            </div>

            {isVerified && (
              <div className="flex items-center gap-2 w-full sm:w-auto">
                <label className="text-[11px] font-semibold whitespace-nowrap" style={{ color: 'var(--text-muted)' }}>
                  Nama Petugas Satgas:
                </label>
                <input
                  type="text"
                  value={verifiedBy}
                  onChange={(e) => setVerifiedBy(e.target.value)}
                  placeholder="Nama & Gelar Petugas"
                  className="px-3 py-1.5 rounded-lg text-xs font-medium outline-none border"
                  style={{ background: 'var(--bg-surface)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                />
              </div>
            )}
          </div>

          {/* 14 Indikator Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* 1. Legalitas */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-400">01. Legalitas Dokumen (Bobot 12%)</span>
              </div>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.slhs_ada)}
                    onChange={(e) => setChecklist((p) => ({ ...p, slhs_ada: e.target.checked }))}
                  />
                  <span>Sertifikat Laik Higiene Sanitasi (SLHS) Asli (6%)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.halal_ada)}
                    onChange={(e) => setChecklist((p) => ({ ...p, halal_ada: e.target.checked }))}
                  />
                  <span>Sertifikat Halal Aktif (6%)</span>
                </label>
              </div>
              <div className="pt-2 border-t text-[11px]" style={{ borderColor: 'var(--border-subtle)' }}>
                <span className="block mb-1 font-medium" style={{ color: 'var(--text-secondary)' }}>Unggah Foto SLHS / Halal:</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleUploadMedia('bukti_legalitas', e.target.files[0])}
                  className="text-xs file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[10px] file:bg-blue-600 file:text-white cursor-pointer"
                  style={{ color: 'var(--text-secondary)' }}
                />
                {checklist.bukti_legalitas && (
                  <div className="mt-2 flex items-center gap-2.5 p-2 rounded-xl border" style={{ background: 'var(--bg-elevated)', borderColor: 'var(--border-subtle)' }}>
                    <div className="w-12 h-12 rounded-lg overflow-hidden flex-shrink-0 border border-black/10 dark:border-white/10">
                      <ReportImagePreview
                        src={checklist.bukti_legalitas}
                        alt="Bukti Legalitas SLHS / Halal"
                        variant="thumb"
                        className="w-12 h-12 object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-emerald-600 dark:text-emerald-400 text-[10px] font-bold block">✓ Berkas legalitas terlampir</span>
                      <a
                        href={getMediaUrl(checklist.bukti_legalitas)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-blue-600 dark:text-blue-400 font-semibold hover:underline"
                      >
                        Buka Foto di Tab Baru ↗
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 2. Staff SPPG */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-bold text-blue-400">02. Staff di SPPG (Bobot 5%)</span>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.staff_kepala_ada)}
                    onChange={(e) => setChecklist((p) => ({ ...p, staff_kepala_ada: e.target.checked }))}
                  />
                  <span>Kepala SPPG hadir di lokasi saat pemeriksaan (2%)</span>
                </label>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>Pengawas Gizi:</span>
                  <select
                    value={checklist.staff_gizi || ''}
                    onChange={(e) => setChecklist((p) => ({ ...p, staff_gizi: e.target.value }))}
                    className="px-2 py-1 rounded text-xs border"
                    style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                  >
                    <option value="">Tidak ada (0%)</option>
                    <option value="tekpang">Non-ahli gizi / Tekpang (1%)</option>
                    <option value="gizi">Lulusan Jurusan Gizi (2%)</option>
                  </select>
                </div>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.staff_keuangan_ada)}
                    onChange={(e) => setChecklist((p) => ({ ...p, staff_keuangan_ada: e.target.checked }))}
                  />
                  <span>Pengawas Keuangan hadir di lokasi (1%)</span>
                </label>
              </div>
            </div>

            {/* 3. Chef */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-bold text-blue-400">03. Chef Profesional (Bobot 6%)</span>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.chef_hadir)}
                    onChange={(e) => setChecklist((p) => ({ ...p, chef_hadir: e.target.checked }))}
                  />
                  <span>Chef hadir di lokasi dan identitas terverifikasi (3%)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.chef_paklaring)}
                    onChange={(e) => setChecklist((p) => ({ ...p, chef_paklaring: e.target.checked }))}
                  />
                  <span>Memiliki paklaring / bukti kerja minimal 1 tahun (3%)</span>
                </label>
              </div>
            </div>

            {/* 4 & 5. Air Minum & Masak */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-bold text-blue-400">04 & 05. Sumber Air Minum & Masak (16%)</span>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="block mb-1 font-medium" style={{ color: 'var(--text-secondary)' }}>Air Minum (7%):</span>
                  <select
                    value={checklist.air_minum || ''}
                    onChange={(e) => setChecklist((p) => ({ ...p, air_minum: e.target.value }))}
                    className="w-full px-2 py-1 rounded text-xs border"
                    style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                  >
                    <option value="">Pilih</option>
                    <option value="ro">RO Filtrasi (7%)</option>
                    <option value="galon">Galon AMDK Resmi (6%)</option>
                    <option value="pdam">PDAM (4%)</option>
                    <option value="sumur">Sumur (0%)</option>
                  </select>
                </div>
                <div>
                  <span className="block mb-1 font-medium" style={{ color: 'var(--text-secondary)' }}>Air Masak (9%):</span>
                  <select
                    value={checklist.air_masak || ''}
                    onChange={(e) => setChecklist((p) => ({ ...p, air_masak: e.target.value }))}
                    className="w-full px-2 py-1 rounded text-xs border"
                    style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                  >
                    <option value="">Pilih</option>
                    <option value="ro">RO Filtrasi (9%)</option>
                    <option value="galon">Galon AMDK Resmi (8%)</option>
                    <option value="pdam">PDAM (6%)</option>
                    <option value="sumur">Sumur (2%)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* 6. Rantai Dingin */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-bold text-blue-400">06. Rantai Dingin / Chiller & Freezer (11%)</span>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.chiller_suhu_ok)}
                    onChange={(e) => setChecklist((p) => ({ ...p, chiller_suhu_ok: e.target.checked }))}
                  />
                  <span>Chiller berfungsi optimal dengan suhu display ≤ 5°C (5%)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.freezer_suhu_ok)}
                    onChange={(e) => setChecklist((p) => ({ ...p, freezer_suhu_ok: e.target.checked }))}
                  />
                  <span>Freezer berfungsi optimal dengan suhu display ≤ -18°C (6%)</span>
                </label>
              </div>
            </div>

            {/* 7. Kompor */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-bold text-blue-400">07. Kompor High Pressure (4%)</span>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.kompor_high_pressure_rasio_ok)}
                    onChange={(e) => setChecklist((p) => ({ ...p, kompor_high_pressure_rasio_ok: e.target.checked }))}
                  />
                  <span>Tungku High Pressure mencukupi rasio porsi (1 kompor = 450 PM) (4%)</span>
                </label>
              </div>
            </div>

            {/* 8. Sanitasi Dasar */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-bold text-blue-400">08. Sanitasi Dasar, IPAL & Grease Trap (12%)</span>
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span>Wastafel Cuci Tangan (5 Titik):</span>
                  <select
                    value={checklist.wastafel_lokasi_count || 0}
                    onChange={(e) => setChecklist((p) => ({ ...p, wastafel_lokasi_count: e.target.value }))}
                    className="px-2 py-1 rounded text-xs border"
                    style={{ background: 'var(--bg-elevated)', color: 'var(--text-primary)', borderColor: 'var(--border-subtle)' }}
                  >
                    {[0, 1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} Lokasi ({(n * 1.2).toFixed(1)}%)
                      </option>
                    ))}
                  </select>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.ipal_berfungsi)}
                    onChange={(e) => setChecklist((p) => ({ ...p, ipal_berfungsi: e.target.checked }))}
                  />
                  <span>Saluran pembuangan IPAL berfungsi (4%)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.grease_trap_berfungsi)}
                    onChange={(e) => setChecklist((p) => ({ ...p, grease_trap_berfungsi: e.target.checked }))}
                  />
                  <span>Grease Trap (penangkap lemak) berfungsi (2%)</span>
                </label>
              </div>
            </div>

            {/* 9 & 10. APAR & Label */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-bold text-blue-400">09 & 10. Keselamatan & Kemasan Ompreng (8%)</span>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.apar_tersedia_aktif)}
                    onChange={(e) => setChecklist((p) => ({ ...p, apar_tersedia_aktif: e.target.checked }))}
                  />
                  <span>APAR tersedia dengan tanggal kedaluwarsa aktif (5%)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.label_batas_waktu)}
                    onChange={(e) => setChecklist((p) => ({ ...p, label_batas_waktu: e.target.checked }))}
                  />
                  <span>Label ada info "Konsumsi sebelum jam ..." (1.5%)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.label_larangan_bawa_pulang)}
                    onChange={(e) => setChecklist((p) => ({ ...p, label_larangan_bawa_pulang: e.target.checked }))}
                  />
                  <span>Label ada info "Tidak boleh dibawa pulang" (1.5%)</span>
                </label>
              </div>
            </div>

            {/* 11 & 12. Gudang & Luasan */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-bold text-blue-400">11 & 12. Luasan & Manajemen Gudang (15%)</span>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.luas_sesuai_pm)}
                    onChange={(e) => setChecklist((p) => ({ ...p, luas_sesuai_pm: e.target.checked }))}
                  />
                  <span>Luas bangunan sesuai rentang kapasitas porsi PM (7%)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.gudang_kering_basah_pisah)}
                    onChange={(e) => setChecklist((p) => ({ ...p, gudang_kering_basah_pisah: e.target.checked }))}
                  />
                  <span>Gudang kering & basah terpisah dengan rak/palet anti-kayu (8%)</span>
                </label>
              </div>
            </div>

            {/* 13 & 14. Video Alur & CCTV */}
            <div className="p-4 rounded-2xl border space-y-3" style={{ background: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <span className="text-xs font-bold text-blue-400">13 & 14. Video Alur Produksi & CCTV (11%)</span>
              <div className="space-y-2 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.video_alur_tanpa_sekat_bocor)}
                    onChange={(e) => setChecklist((p) => ({ ...p, video_alur_tanpa_sekat_bocor: e.target.checked }))}
                  />
                  <span>Video alur produksi sesuai ketentuan tanpa sekat bocor (8%)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.cctv_semua_titik_kritis)}
                    onChange={(e) => setChecklist((p) => ({ ...p, cctv_semua_titik_kritis: e.target.checked }))}
                  />
                  <span>CCTV terpasang di 10 titik kritis dapur (1.5%)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(checklist.speedtest_ada)}
                    onChange={(e) => setChecklist((p) => ({ ...p, speedtest_ada: e.target.checked }))}
                  />
                  <span>Bukti speed test internet terlampir (1.5%)</span>
                </label>
              </div>
            </div>
          </div>

          {/* Tombol Simpan Checklist */}
          <div className="flex justify-end pt-4">
            <button
              onClick={handleSaveChecklist}
              disabled={savingChecklist}
              className="px-6 py-2.5 rounded-xl text-xs font-bold shadow-md transition-all active:scale-[0.98] flex items-center gap-2"
              style={{
                background: '#10b981',
                color: '#ffffff',
              }}
            >
              <IconSave className="w-4 h-4" />
              <span>{savingChecklist ? 'Menyimpan Checklist...' : 'Simpan Instrumen Checklist Kelayakan BGN'}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
