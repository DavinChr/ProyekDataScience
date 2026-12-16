/**
 * @file ReportMediaViewer.jsx
 * @description Komponen preview foto dan pemutar video tahan-error untuk lampiran laporan SPPG.
 * Menangani fallback gambar rusak, dukungan multi-format video (.mp4, .mov, .webm, .ogv),
 * tombol coba muat ulang, serta tautan buka di tab baru / unduh langsung.
 */

import React, { useState, useEffect, useMemo } from 'react';
import { getMediaUrl } from '../../api/apiClient';
import { IconCamera, IconVideo, IconFood, IconRefresh } from '../common/Icons';

/**
 * Mengembalikan daftar kandidat <source> MIME type untuk sebuah URL video
 * agar kompatibel di Chrome, Edge, Safari, dan Firefox (.mp4, .mov, .webm, .ogv).
 */
export function getVideoSources(resolvedUrl) {
  if (!resolvedUrl) return [];
  const cleanUrl = resolvedUrl.split('?')[0].split('#')[0].toLowerCase();

  if (cleanUrl.endsWith('.webm')) {
    return [{ src: resolvedUrl, type: 'video/webm' }];
  }
  if (cleanUrl.endsWith('.mov')) {
    // Banyak file .mov (iPhone/macOS) memakai codec H.264/AAC yang dapat diputar Chrome/Edge
    // jika diberi fallback type video/mp4 selain video/quicktime
    return [
      { src: resolvedUrl, type: 'video/mp4' },
      { src: resolvedUrl, type: 'video/quicktime' },
    ];
  }
  if (cleanUrl.endsWith('.ogv') || cleanUrl.endsWith('.ogg')) {
    return [{ src: resolvedUrl, type: 'video/ogg' }];
  }
  return [{ src: resolvedUrl, type: 'video/mp4' }];
}

export function getMediaExtensionLabel(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const match = rawUrl.split('?')[0].match(/\.([a-zA-Z0-9]+)$/);
  return match ? match[1].toUpperCase() : '';
}

/**
 * Komponen preview foto dengan state loading & fallback error yang reaktif terhadap perubahan src.
 */
export function ReportImagePreview({
  src,
  alt = 'Foto dokumentasi',
  className = 'w-full h-full object-cover',
  variant = 'card', // 'card' | 'thumb' | 'lightbox'
  hasVideo = false,
  fallbackTitle = '',
}) {
  const resolvedSrc = useMemo(() => getMediaUrl(src), [src]);
  const [status, setStatus] = useState(resolvedSrc ? 'loading' : 'empty'); // 'loading' | 'loaded' | 'error' | 'empty'
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setRetryCount(0);
    setStatus(resolvedSrc ? 'loading' : 'empty');
  }, [resolvedSrc]);

  const effectiveSrc = useMemo(() => {
    if (!resolvedSrc) return '';
    if (retryCount === 0) return resolvedSrc;
    const sep = resolvedSrc.includes('?') ? '&' : '?';
    return `${resolvedSrc}${sep}_retry=${retryCount}`;
  }, [resolvedSrc, retryCount]);

  if (!resolvedSrc) {
    if (variant === 'thumb') {
      return (
        <div className="w-14 h-14 rounded-lg bg-blue-500/10 flex items-center justify-center flex-shrink-0 border border-blue-500/20">
          {hasVideo ? <IconVideo className="w-5 h-5 text-blue-500" /> : <IconFood className="w-5 h-5 text-emerald-500" />}
        </div>
      );
    }
    return (
      <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 bg-slate-900/30 p-3 text-center">
        {hasVideo ? (
          <IconVideo className="w-8 h-8 text-blue-400" />
        ) : (
          <IconFood className="w-8 h-8 text-emerald-400 opacity-75" />
        )}
        {variant === 'lightbox' && (
          <span className="text-xs text-slate-300">Tidak ada lampiran foto untuk laporan ini.</span>
        )}
      </div>
    );
  }

  if (status === 'error') {
    if (variant === 'thumb') {
      return (
        <div
          className="w-14 h-14 rounded-lg bg-amber-500/10 flex flex-col items-center justify-center flex-shrink-0 border border-amber-500/25 text-amber-600 dark:text-amber-400"
          title="Foto gagal dimuat"
        >
          <IconCamera className="w-4 h-4 opacity-80" />
          <span className="text-[8px] font-bold mt-0.5 leading-none">Gagal</span>
        </div>
      );
    }

    if (variant === 'card') {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center p-3 text-center bg-slate-900/75 text-slate-200">
          <div className="w-9 h-9 rounded-full bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mb-1.5">
            <IconCamera className="w-4 h-4 text-amber-400" />
          </div>
          <span className="text-[11px] font-semibold leading-tight text-slate-100">
            Foto gagal dimuat
          </span>
          <span className="text-[10px] text-slate-400 mt-0.5 line-clamp-1">
            Klik kartu untuk lihat opsi buka/muat ulang
          </span>
        </div>
      );
    }

    return (
      <div className="w-full max-w-md mx-auto my-6 p-6 rounded-2xl border border-amber-500/30 bg-slate-900/85 text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto">
          <IconCamera className="w-6 h-6 text-amber-400" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-white">Foto tidak dapat ditampilkan</p>
          <p className="text-xs text-slate-300 leading-relaxed">
            {fallbackTitle ? `Berkas foto untuk "${fallbackTitle}" ` : 'Berkas foto '}
            mungkin belum tersinkronisasi, terhapus dari penyimpanan server, atau koneksi terputus.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setRetryCount((c) => c + 1);
              setStatus('loading');
            }}
            className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <IconRefresh className="w-3.5 h-3.5" />
            <span>Coba Muat Ulang</span>
          </button>
          <a
            href={resolvedSrc}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-slate-100 border border-white/15 transition-colors inline-flex items-center gap-1"
          >
            <span>Buka Tautan Asli ↗</span>
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative flex items-center justify-center ${variant === 'thumb' ? 'w-14 h-14 flex-shrink-0' : 'w-full h-full'}`}>
      {status === 'loading' && (
        <div className="absolute inset-0 flex items-center justify-center bg-slate-900/25 pointer-events-none">
          <div className="w-5 h-5 border-2 border-blue-400/70 border-t-transparent rounded-full animate-spin" />
        </div>
      )}
      <img
        key={effectiveSrc}
        src={effectiveSrc}
        alt={alt}
        className={`${className} ${status === 'loading' ? 'opacity-0' : 'opacity-100'} transition-opacity duration-200`}
        loading={variant === 'lightbox' ? 'eager' : 'lazy'}
        onLoad={() => setStatus('loaded')}
        onError={() => setStatus('error')}
      />
    </div>
  );
}

/**
 * Komponen pemutar video HTML5 yang mendukung MP4, WEBM, dan MOV dengan fallback jika
 * browser tidak mendukung codec (mis. HEVC .mov) atau berkas gagal diakses.
 */
export function ReportVideoPlayer({
  src,
  poster = null,
  title = 'Video Dokumentasi',
  className = 'max-w-full max-h-[56vh] w-full h-auto object-contain rounded-xl bg-black',
  compact = false,
}) {
  const resolvedSrc = useMemo(() => getMediaUrl(src), [src]);
  const resolvedPoster = useMemo(() => (poster ? getMediaUrl(poster) : undefined), [poster]);
  const sources = useMemo(() => getVideoSources(resolvedSrc), [resolvedSrc]);
  const extLabel = useMemo(() => getMediaExtensionLabel(src), [src]);

  const [hasError, setHasError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    setHasError(false);
    setRetryCount(0);
  }, [resolvedSrc]);

  if (!resolvedSrc) {
    return null;
  }

  const effectiveSources = sources.map((s) => {
    if (retryCount === 0) return s;
    const sep = s.src.includes('?') ? '&' : '?';
    return { ...s, src: `${s.src}${sep}_retry=${retryCount}` };
  });

  if (hasError) {
    return (
      <div className={`w-full ${compact ? 'p-3' : 'max-w-md mx-auto my-4 p-6'} rounded-2xl border border-amber-500/30 bg-slate-900/90 text-center space-y-3`}>
        <div className={`${compact ? 'w-9 h-9' : 'w-12 h-12'} rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center mx-auto`}>
          <IconVideo className={`${compact ? 'w-4 h-4' : 'w-6 h-6'} text-amber-400`} />
        </div>
        <div className="space-y-1">
          <p className={`${compact ? 'text-xs' : 'text-sm'} font-bold text-white`}>
            Video tidak dapat diputar langsung di browser
          </p>
          <p className="text-[11px] text-slate-300 leading-relaxed">
            {extLabel === 'MOV'
              ? 'Format video .MOV (misal rekaman iPhone/HEVC) kadang tidak didukung pemutaran inline pada sebagian browser. Anda tetap dapat membukanya di tab baru atau mengunduhnya.'
              : 'Berkas video gagal dimuat atau format codec tidak didukung browser ini.'}
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setRetryCount((c) => c + 1);
              setHasError(false);
            }}
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-500 text-white transition-colors inline-flex items-center gap-1.5 cursor-pointer"
          >
            <IconRefresh className="w-3.5 h-3.5" />
            <span>Coba Lagi</span>
          </button>
          <a
            href={resolvedSrc}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors inline-flex items-center gap-1"
          >
            <span>Buka di Tab Baru ↗</span>
          </a>
          <a
            href={resolvedSrc}
            download
            className="px-3 py-1.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/20 text-slate-100 border border-white/15 transition-colors"
          >
            Unduh {extLabel ? `(${extLabel})` : 'Video'}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full flex flex-col items-center justify-center gap-2">
      <video
        key={`${resolvedSrc}-${retryCount}`}
        controls
        playsInline
        preload="metadata"
        poster={resolvedPoster}
        className={className}
        aria-label={title}
        onError={() => setHasError(true)}
      >
        {effectiveSources.map((source, idx) => (
          <source
            key={`${source.src}-${source.type}`}
            src={source.src}
            type={source.type}
            onError={idx === effectiveSources.length - 1 ? () => setHasError(true) : undefined}
          />
        ))}
        Browser Anda tidak mendukung pemutar video HTML5.
      </video>

      {!compact && (
        <div className="flex flex-wrap items-center justify-center gap-2 text-[11px] text-slate-300">
          {extLabel && (
            <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 font-mono text-[10px] font-bold text-slate-200">
              {extLabel}
            </span>
          )}
          <a
            href={resolvedSrc}
            target="_blank"
            rel="noopener noreferrer"
            className="text-blue-300 hover:text-blue-200 font-semibold hover:underline"
          >
            Buka Video di Tab Baru ↗
          </a>
          <span className="opacity-40">•</span>
          <a
            href={resolvedSrc}
            download
            className="text-slate-300 hover:text-white font-semibold hover:underline"
          >
            Unduh Berkas
          </a>
        </div>
      )}
    </div>
  );
}
