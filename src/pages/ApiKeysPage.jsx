import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { apiFetch } from '../api/apiClient';

// SVG Icons
const KeyIcon = ({ className = 'w-5 h-5' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
  </svg>
);

const PlusIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
  </svg>
);

const CopyIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2" />
  </svg>
);

const CheckIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
  </svg>
);

const RefreshIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
  </svg>
);

const TrashIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
  </svg>
);

const ExternalLinkIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
  </svg>
);

const BookOpenIcon = ({ className = 'w-4 h-4' }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
  </svg>
);

export default function ApiKeysPage() {
  const [keys, setKeys] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Modal State
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [creating, setCreating] = useState(false);

  // Newly generated key banner/modal
  const [newlyCreatedKey, setNewlyCreatedKey] = useState(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedEndpoint, setCopiedEndpoint] = useState(null);

  const copyEndpointUrl = (path) => {
    const fullUrl = `${window.location.origin}${path}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedEndpoint(path);
    setTimeout(() => setCopiedEndpoint(null), 2000);
  };

  // Confirmation Modals
  const [revokeTarget, setRevokeTarget] = useState(null);
  const [revoking, setRevoking] = useState(false);

  const [regenerateTarget, setRegenerateTarget] = useState(null);
  const [regenerating, setRegenerating] = useState(false);

  // Fetch API keys
  const loadKeys = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiFetch('/api-keys');
      setKeys(Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []));
    } catch (err) {
      setError(err.message || 'Gagal memuat daftar API Key');
      setKeys([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadKeys();
  }, [loadKeys]);

  // Handle Generate
  const handleGenerateKey = async (e) => {
    e.preventDefault();
    setCreating(true);
    try {
      let res;
      try {
        res = await apiFetch('/api-keys/generate', {
          method: 'POST',
          body: JSON.stringify({ name: newKeyName.trim() || undefined }),
        });
      } catch (firstErr) {
        // Fallback jika backend mengekspos endpoint root POST /api-keys
        if (firstErr.status === 404) {
          res = await apiFetch('/api-keys', {
            method: 'POST',
            body: JSON.stringify({ name: newKeyName.trim() || undefined }),
          });
        } else {
          throw firstErr;
        }
      }
      setShowCreateModal(false);
      setNewKeyName('');
      setNewlyCreatedKey(res.data);
      loadKeys();
    } catch (err) {
      alert('Gagal membuat API Key: ' + err.message);
    } finally {
      setCreating(false);
    }
  };

  // Handle Revoke
  const handleRevokeConfirm = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    try {
      await apiFetch(`/api-keys/${revokeTarget.id}/revoke`, { method: 'POST' });
      setRevokeTarget(null);
      loadKeys();
    } catch (err) {
      alert('Gagal mencabut API Key: ' + err.message);
    } finally {
      setRevoking(false);
    }
  };

  // Handle Regenerate
  const handleRegenerateConfirm = async () => {
    if (!regenerateTarget) return;
    setRegenerating(true);
    try {
      const res = await apiFetch(`/api-keys/${regenerateTarget.id}/regenerate`, { method: 'POST' });
      setRegenerateTarget(null);
      setNewlyCreatedKey(res.data);
      loadKeys();
    } catch (err) {
      alert('Gagal meregenerasi API Key: ' + err.message);
    } finally {
      setRegenerating(false);
    }
  };

  const copyToClipboard = (text) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="glass-card rounded-2xl p-6 relative overflow-hidden" style={{ border: '1px solid var(--border-subtle)' }}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-2 rounded-xl bg-blue-500/10 text-blue-500">
                <KeyIcon className="w-5 h-5" />
              </span>
              <h2 className="text-xl font-bold" style={{ color: 'var(--text-primary)' }}>
                Integrasi Eksternal & API Keys
              </h2>
            </div>
            <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
              Kredensial akses antarmuka pemrograman (API) read-only berstandar OpenAPI untuk integrasi data Program MBG Kota Bandung ke sistem luar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/API-documentation"
              className="px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 transition-all hover:scale-[1.02] active:scale-[0.98]"
              style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-primary)' }}
              title="Buka Portal Dokumentasi API & Sandbox (OpenAPI 3.0 — Admin & Super Admin)"
            >
              <BookOpenIcon className="w-4 h-4 text-blue-500" />
              <span>Dokumentasi API</span>
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-500">v1.0</span>
              <ExternalLinkIcon className="w-3.5 h-3.5 opacity-60" />
            </Link>

            <button
              onClick={() => setShowCreateModal(true)}
              className="px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-lg flex items-center gap-2 transition-transform hover:scale-[1.02]"
              style={{ background: 'var(--accent-blue)' }}
            >
              <PlusIcon className="w-4 h-4" />
              Buat API Key Baru
            </button>
          </div>
        </div>
      </div>

      {/* Newly Created Key Alert / Banner */}
      {newlyCreatedKey && (
        <div
          className="rounded-2xl p-6 relative overflow-hidden border shadow-lg animate-fade-in"
          style={{
            background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.12) 0%, rgba(5, 150, 105, 0.05) 100%)',
            borderColor: 'rgba(16, 185, 129, 0.4)',
          }}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-2 flex-1">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
                <h3 className="font-bold text-emerald-500 text-base">
                  API Key Baru Berhasil Digenerate!
                </h3>
              </div>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Salin dan simpan kunci ini di tempat yang aman. Demi privasi, <strong>plaintext kunci ini tidak akan pernah ditampilkan kembali</strong> setelah halaman direfresh.
              </p>

              {/* Key display box */}
              <div className="mt-3 flex items-center gap-3 p-3 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-100 font-mono text-xs overflow-x-auto">
                <span className="select-all flex-1 tracking-wider text-emerald-400 font-semibold">
                  {newlyCreatedKey.key}
                </span>
                <button
                  onClick={() => copyToClipboard(newlyCreatedKey.key)}
                  className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-sans text-xs font-bold flex items-center gap-1.5 transition-colors"
                >
                  {copiedKey ? <CheckIcon className="w-3.5 h-3.5" /> : <CopyIcon className="w-3.5 h-3.5" />}
                  {copiedKey ? 'Tersalin!' : 'Salin Key'}
                </button>
              </div>
            </div>

            <button
              onClick={() => setNewlyCreatedKey(null)}
              className="text-xs px-2.5 py-1 rounded-lg hover:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-bold transition-colors"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Quick API Endpoints Guide */}
      <div className="glass-card rounded-2xl p-5" style={{ border: '1px solid var(--border-subtle)' }}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider" style={{ color: 'var(--text-muted)' }}>
              Daftar Endpoint Integrasi (Header: <code className="px-1.5 py-0.5 rounded font-mono font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400">X-API-Key: &lt;kunci_anda&gt;</code>)
            </h3>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
              Base: {typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3001'}
            </span>
          </div>
          <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
            Status: <span className="text-emerald-500 font-bold">● Aktif (Read-Only)</span>
          </span>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
          {[
            { tag: 'GET', path: '/api/v1/integration/sppg', label: 'Dapur / SPPG' },
            { tag: 'GET', path: '/api/v1/integration/sekolah', label: 'Sekolah Sasaran' },
            { tag: 'GET', path: '/api/v1/integration/koperasi', label: 'Koperasi' },
            { tag: 'GET', path: '/api/v1/integration/pasar', label: 'Pasar' },
            { tag: 'GET', path: '/api/v1/integration/buruan-sae', label: 'Buruan SAE' },
          ].map((ep) => (
            <div
              key={ep.path}
              className="p-3.5 rounded-xl transition-all duration-200 hover:shadow-md space-y-2"
              style={{
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-extrabold tracking-wider bg-blue-600 text-white shadow-sm">
                  {ep.tag}
                </span>
                <span className="font-bold text-xs truncate" style={{ color: 'var(--text-primary)' }}>
                  {ep.label}
                </span>
              </div>
              <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-900/90 border border-slate-300/80 dark:border-slate-700/80 flex items-center justify-between gap-1">
                <code
                  className="text-[11px] font-mono font-medium truncate text-slate-800 dark:text-slate-100 select-all"
                  title={`${typeof window !== 'undefined' ? window.location.origin : ''}${ep.path}`}
                >
                  {ep.path}
                </code>
                <button
                  type="button"
                  onClick={() => copyEndpointUrl(ep.path)}
                  className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500 hover:text-slate-700 dark:hover:text-slate-200 transition-colors flex-shrink-0"
                  title="Salin URL lengkap"
                >
                  {copiedEndpoint === ep.path ? <CheckIcon className="w-3.5 h-3.5 text-emerald-500" /> : <CopyIcon className="w-3.5 h-3.5" />}
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Table of Keys */}
      <div className="glass-card rounded-2xl p-6" style={{ border: '1px solid var(--border-subtle)' }}>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
            Daftar API Key Aktif & Riwayat ({keys.length})
          </h3>
          <button
            onClick={loadKeys}
            disabled={loading}
            className="text-xs px-3 py-1.5 rounded-lg flex items-center gap-1.5 hover:bg-slate-500/10 transition-colors"
            style={{ color: 'var(--text-secondary)' }}
          >
            <RefreshIcon className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Segarkan
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-500 text-xs mb-4">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-xs" style={{ color: 'var(--text-muted)' }}>
            <div className="inline-block animate-spin w-5 h-5 border-2 border-current border-t-transparent rounded-full mb-2" />
            <p>Memuat daftar kunci...</p>
          </div>
        ) : (!Array.isArray(keys) || keys.length === 0) ? (
          <div className="py-12 text-center text-xs space-y-2" style={{ color: 'var(--text-muted)' }}>
            <KeyIcon className="w-8 h-8 mx-auto opacity-40" />
            <p className="font-semibold">Belum ada API Key yang digenerate.</p>
            <p>Klik tombol &quot;Buat API Key Baru&quot; di atas untuk membuat kredensial integrasi.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-muted)' }}>
                  <th className="py-3 px-3">Nama / Label</th>
                  <th className="py-3 px-3">Prefix Identifikasi</th>
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Dibuat Pada</th>
                  <th className="py-3 px-3">Terakhir Digunakan</th>
                  <th className="py-3 px-3 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {(Array.isArray(keys) ? keys : []).map((k) => {
                  const isActive = k.status === 'active';
                  return (
                    <tr
                      key={k.id}
                      className="border-b transition-colors hover:bg-slate-500/5"
                      style={{ borderColor: 'var(--border-subtle)' }}
                    >
                      <td className="py-3.5 px-3 font-semibold" style={{ color: 'var(--text-primary)' }}>
                        {k.name || <span className="italic font-normal opacity-60">Tanpa label</span>}
                      </td>
                      <td className="py-3.5 px-3 font-mono">
                        <span className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                          {k.key_prefix}...
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        {isActive ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/10 text-emerald-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-rose-500/10 text-rose-500">
                            <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />
                            Revoked
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3" style={{ color: 'var(--text-secondary)' }}>
                        {new Date(k.created_at).toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </td>
                      <td className="py-3.5 px-3" style={{ color: 'var(--text-secondary)' }}>
                        {k.last_used_at ? (
                          new Date(k.last_used_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        ) : (
                          <span className="opacity-50">Belum pernah</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right">
                        {isActive ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => setRegenerateTarget(k)}
                              title="Regenerasi Kunci Baru"
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 hover:bg-amber-500/10 text-amber-500 transition-colors"
                            >
                              <RefreshIcon className="w-3.5 h-3.5" />
                              Regenerate
                            </button>
                            <button
                              onClick={() => setRevokeTarget(k)}
                              title="Cabut / Nonaktifkan Kunci"
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 hover:bg-rose-500/10 text-rose-500 transition-colors"
                            >
                              <TrashIcon className="w-3.5 h-3.5" />
                              Revoke
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] opacity-40 italic">Dicabut</span>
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

      {/* MODAL 1: Create New Key */}
      {showCreateModal && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div
            className="rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl modal-enter"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold" style={{ color: 'var(--text-primary)' }}>
                Buat API Key Baru
              </h3>
              <button
                onClick={() => setShowCreateModal(false)}
                className="text-sm opacity-60 hover:opacity-100"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleGenerateKey} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  Nama / Label Kunci (Opsional)
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Sistem Disdik Kota Bandung"
                  value={newKeyName}
                  onChange={(e) => setNewKeyName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs outline-none border transition-colors"
                  style={{
                    background: 'var(--bg-elevated)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)',
                  }}
                  autoFocus
                />
                <p className="text-[10px] mt-1 opacity-60">
                  Label ini membantu mengidentifikasi instansi atau aplikasi yang menggunakan kunci ini.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creating}
                  className="px-4 py-2 rounded-xl text-xs font-bold"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white shadow-lg flex items-center gap-2"
                  style={{ background: 'var(--accent-blue)' }}
                >
                  {creating ? 'Membuat...' : 'Generate Kunci'}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 2: Revoke Confirmation */}
      {revokeTarget && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div
            className="rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl modal-enter"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <h3 className="text-base font-bold text-rose-500">Cabut API Key?</h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Apakah Anda yakin ingin mencabut API Key <strong>{revokeTarget.name || revokeTarget.key_prefix}</strong>?
              Aplikasi pihak ketiga yang menggunakan kunci ini akan segera ditolak aksesnya (HTTP 403).
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRevokeTarget(null)}
                disabled={revoking}
                className="px-4 py-2 rounded-xl text-xs font-bold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleRevokeConfirm}
                disabled={revoking}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white shadow-lg"
              >
                {revoking ? 'Mencabut...' : 'Ya, Cabut Key'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* MODAL 3: Regenerate Confirmation */}
      {regenerateTarget && createPortal(
        <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4" style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }}>
          <div
            className="rounded-2xl w-full max-w-sm p-6 space-y-4 shadow-2xl modal-enter"
            style={{ background: 'var(--bg-surface)', border: '1px solid var(--border-subtle)' }}
          >
            <h3 className="text-base font-bold text-amber-500">Regenerasi API Key?</h3>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Kunci lama <strong>{regenerateTarget.name || regenerateTarget.key_prefix}</strong> akan langsung dinonaktifkan dan digantikan dengan kunci baru.
            </p>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRegenerateTarget(null)}
                disabled={regenerating}
                className="px-4 py-2 rounded-xl text-xs font-bold"
                style={{ color: 'var(--text-secondary)' }}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleRegenerateConfirm}
                disabled={regenerating}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-lg"
              >
                {regenerating ? 'Memproses...' : 'Ya, Regenerasi'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
