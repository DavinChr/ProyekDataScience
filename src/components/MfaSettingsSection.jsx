import React, { useState, useEffect } from 'react';
import { mfaStatusApi, mfaSetupApi, mfaConfirmSetupApi, mfaDisableApi } from '../api/auth.api';

export default function MfaSettingsSection() {
  const [data, setData] = useState({ loading: true, enabled: false, remaining: 0 });
  const [step, setStep] = useState('idle');
  const [setup, setSetup] = useState(null);
  const [token, setToken] = useState('');
  const [codes, setCodes] = useState([]);
  const [msg, setMsg] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showDisable, setShowDisable] = useState(false);
  const [pw, setPw] = useState('');
  const [disToken, setDisToken] = useState('');
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedCodes, setCopiedCodes] = useState(false);

  const load = async () => {
    try {
      const r = await mfaStatusApi();
      setData({ loading: false, enabled: r.mfaEnabled, remaining: r.remainingRecoveryCodes });
    } catch (_) {
      setData(d => ({ ...d, loading: false }));
    }
  };

  useEffect(() => { load(); }, []);

  const start = async () => {
    setMsg(null); setLoading(true);
    try {
      const res = await mfaSetupApi();
      setSetup(res); setStep('scanning'); setToken('');
    } catch (e) {
      setMsg({ err: true, text: e.message || 'Gagal memulai setup' });
    } finally { setLoading(false); }
  };

  const confirm = async (e) => {
    e.preventDefault();
    if (!token || token.length !== 6) return setMsg({ err: true, text: 'Masukkan 6 digit kode dari authenticator' });
    setMsg(null); setLoading(true);
    try {
      const res = await mfaConfirmSetupApi(token);
      setCodes(res.recoveryCodes || []); setStep('codes'); load();
    } catch (e) {
      setMsg({ err: true, text: e.message || 'Verifikasi kode gagal. Pastikan jam di ponsel Anda akurat.' });
    } finally { setLoading(false); }
  };

  const disable = async (e) => {
    e.preventDefault();
    if (!pw || !disToken) return setMsg({ err: true, text: 'Isi password dan kode verifikasi' });
    setMsg(null); setLoading(true);
    try {
      await mfaDisableApi(pw, disToken);
      setShowDisable(false); setPw(''); setDisToken('');
      setMsg({ err: false, text: '2FA berhasil dinonaktifkan' }); load();
    } catch (e) {
      setMsg({ err: true, text: e.message || 'Gagal menonaktifkan 2FA' });
    } finally { setLoading(false); }
  };

  const handleCopyKey = () => {
    if (!setup?.secret) return;
    navigator.clipboard.writeText(setup.secret);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const handleCopyAllCodes = () => {
    if (!codes.length) return;
    navigator.clipboard.writeText(codes.join('\n'));
    setCopiedCodes(true);
    setTimeout(() => setCopiedCodes(false), 2000);
  };

  return (
    <div className="glass-card rounded-2xl p-6 lg:col-span-2 border border-slate-200/80 dark:border-white/10 bg-white/90 dark:bg-slate-900/90 shadow-sm">
      {/* Header Bagian */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5 pb-4 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h3 className="text-base font-extrabold flex items-center gap-2 text-slate-900 dark:text-slate-100">
            <svg className="w-5 h-5 text-blue-600 dark:text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            Autentikasi Dua Faktor (2FA / MFA)
          </h3>
          <p className="text-xs mt-1 text-slate-600 dark:text-slate-400 leading-relaxed font-medium">
            Standar RFC 6238 TOTP (Google Authenticator, Microsoft Authenticator, 2FAS).
          </p>
        </div>
        <div>
          {data.loading ? (
            <span className="text-xs font-semibold px-3 py-1 rounded-full border border-slate-200 dark:border-slate-700 text-slate-500">
              Memuat...
            </span>
          ) : data.enabled ? (
            <span className="px-3.5 py-1 rounded-full text-xs font-bold bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700 flex items-center gap-1.5 shadow-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Aktif
            </span>
          ) : (
            <span className="px-3.5 py-1 rounded-full text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700">
              Nonaktif
            </span>
          )}
        </div>
      </div>

      {/* Alert Notifikasi */}
      {msg && (
        <div
          className={`px-4 py-3 rounded-xl text-xs mb-5 font-semibold border flex items-center justify-between gap-3 shadow-sm ${
            msg.err
              ? 'bg-red-50 dark:bg-red-950/50 text-red-800 dark:text-red-200 border-red-300 dark:border-red-800'
              : 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800'
          }`}
        >
          <span>{msg.text}</span>
          <button type="button" onClick={() => setMsg(null)} className="text-xs font-bold opacity-60 hover:opacity-100 p-1">✕</button>
        </div>
      )}

      {/* Tampilan Sebelum 2FA Aktif (Idle) */}
      {!data.enabled && step === 'idle' && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40">
          <div className="space-y-1">
            <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Tingkatkan Keamanan Akun Anda
            </p>
            <p className="text-xs leading-relaxed max-w-xl text-slate-600 dark:text-slate-300">
              Setelah 2FA aktif, setiap proses login ke dashboard admin akan mewajibkan kode verifikasi 6 digit yang dihasilkan secara instan dari aplikasi di ponsel Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={start}
            disabled={loading}
            className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-md hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 cursor-pointer flex-shrink-0"
          >
            {loading ? 'Menyiapkan...' : 'Aktifkan 2FA Sekarang'}
          </button>
        </div>
      )}

      {/* Tampilan Scanning QR Code (Setup Aktif) */}
      {step === 'scanning' && setup && (
        <div className="space-y-5 p-5 sm:p-6 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 shadow-sm">
          <div className="flex flex-col md:flex-row items-center md:items-start gap-6">
            {/* Box QR Code */}
            <div className="p-3.5 bg-white rounded-2xl shadow-md border-2 border-slate-200 dark:border-slate-700 flex-shrink-0 flex flex-col items-center">
              <img src={setup.qrCode} alt="QR Code MFA" className="w-48 h-48 block rounded-lg" />
              <span className="text-[10px] font-extrabold text-slate-600 dark:text-slate-500 mt-2.5 uppercase tracking-wider">Pindai Kode QR</span>
            </div>

            {/* Instruksi & Input */}
            <div className="flex-1 space-y-5 w-full">
              {/* Langkah 1 */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-blue-600 text-white font-extrabold text-[11px] tracking-wider uppercase">
                    Langkah 1
                  </span>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                    Hubungkan Aplikasi Authenticator
                  </h4>
                </div>
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 font-medium">
                  Pindai kode QR dengan aplikasi <strong>Google Authenticator</strong>, <strong>Microsoft Authenticator</strong>, atau <strong>2FAS</strong>. Jika kamera Anda tidak dapat memindai, gunakan kunci rahasia berikut:
                </p>
                
                {/* Secret Key Box Kontras Tinggi */}
                <div className="pt-1">
                  <div className="p-3 rounded-xl border-2 border-dashed border-blue-400/80 dark:border-blue-500/40 bg-white dark:bg-slate-950 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                    <div className="space-y-0.5">
                      <div className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Kunci Rahasia (Manual Entry)</div>
                      <code className="text-sm font-mono font-extrabold text-blue-700 dark:text-blue-300 select-all tracking-wider break-all">
                        {setup.secret}
                      </code>
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyKey}
                      className="px-3.5 py-2 rounded-lg text-xs font-bold transition-all border border-blue-300 dark:border-blue-700 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/80 dark:hover:bg-blue-900 text-blue-700 dark:text-blue-300 flex items-center gap-1.5 cursor-pointer shadow-sm hover:scale-105 active:scale-95 flex-shrink-0"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        {copiedKey ? (
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                        ) : (
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        )}
                      </svg>
                      <span>{copiedKey ? 'Tersalin!' : 'Salin Kunci'}</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Langkah 2 */}
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-md bg-emerald-600 text-white font-extrabold text-[11px] tracking-wider uppercase">
                    Langkah 2
                  </span>
                  <h4 className="text-xs font-bold text-slate-900 dark:text-slate-100 uppercase tracking-wider">
                    Verifikasi Kode & Aktifkan
                  </h4>
                </div>
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 font-medium">
                  Masukkan 6 digit kode yang sedang ditampilkan pada aplikasi authenticator Anda:
                </p>

                <form onSubmit={confirm} className="flex flex-wrap items-center gap-3 pt-1">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={token}
                    onChange={e => setToken(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    autoFocus
                    className="px-4 py-2.5 rounded-xl text-center font-mono tracking-[0.35em] text-xl font-extrabold focus:outline-none w-36 border-2 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 dark:focus:border-blue-400 focus:ring-2 focus:ring-blue-500/20 shadow-inner transition-all"
                  />
                  <button
                    type="submit"
                    disabled={loading || token.length !== 6}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-md hover:scale-[1.02] active:scale-[0.98] disabled:opacity-40 disabled:hover:scale-100 cursor-pointer"
                  >
                    {loading ? 'Memeriksa...' : 'Verifikasi & Aktifkan'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setStep('idle'); setSetup(null); setToken(''); }}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold transition-all border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shadow-sm"
                  >
                    Batal
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tampilan Kode Pemulihan Cadangan (Codes) */}
      {step === 'codes' && (
        <div className="space-y-4 p-5 sm:p-6 rounded-2xl border-2 border-emerald-500 bg-emerald-50/40 dark:bg-emerald-950/20 shadow-sm">
          <div className="space-y-1">
            <h4 className="text-sm font-extrabold text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <svg className="w-5 h-5 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
              2FA Berhasil Diaktifkan! Simpan 8 Kode Pemulihan Cadangan:
            </h4>
            <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 font-medium">
              Jika Anda kehilangan akses ke ponsel atau aplikasi authenticator, gunakan salah satu kode ini untuk masuk ke akun Anda. Setiap kode hanya dapat digunakan satu kali.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 shadow-inner">
            {codes.map((c, i) => (
              <div
                key={i}
                className="p-2.5 rounded-lg font-mono text-center text-xs font-extrabold tracking-widest border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-emerald-300 select-all shadow-sm"
              >
                {c}
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleCopyAllCodes}
              className="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all flex items-center gap-2 cursor-pointer shadow-sm hover:scale-[1.02] active:scale-[0.98]"
            >
              <svg className="w-4 h-4 text-emerald-600 dark:text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              <span>{copiedCodes ? 'Semua Kode Berhasil Disalin!' : 'Salin Semua Kode'}</span>
            </button>
            <button
              type="button"
              onClick={() => { setStep('idle'); setCodes([]); setSetup(null); }}
              className="px-6 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-700 text-white transition-all shadow-md cursor-pointer hover:scale-[1.02]"
            >
              Selesai & Simpan
            </button>
          </div>
        </div>
      )}

      {/* Tampilan Saat 2FA Sudah Aktif */}
      {data.enabled && step === 'idle' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/20 shadow-sm">
            <div className="space-y-1">
              <p className="text-sm font-bold flex items-center gap-2 text-slate-900 dark:text-slate-100">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                Akun Anda Terlindungi dengan TOTP Authenticator
              </p>
              <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 font-medium">
                Sisa kode pemulihan cadangan aktif:{' '}
                <strong className="text-emerald-700 dark:text-emerald-300 font-extrabold">{data.remaining}</strong> dari 8 kode.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowDisable(!showDisable)}
              className="px-4 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer shadow-sm hover:scale-[1.02]"
              style={{
                borderColor: showDisable ? '#94A3B8' : '#EF4444',
                color: showDisable ? '#475569' : '#DC2626',
                background: showDisable ? '#FFFFFF' : 'rgba(239, 68, 68, 0.08)',
              }}
            >
              {showDisable ? 'Batal' : 'Nonaktifkan 2FA'}
            </button>
          </div>

          {/* Form Konfirmasi Nonaktifkan */}
          {showDisable && (
            <form
              onSubmit={disable}
              className="p-5 rounded-2xl space-y-3.5 border border-red-300 dark:border-red-800 bg-red-50/60 dark:bg-red-950/30 shadow-sm"
            >
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-red-700 dark:text-red-300 uppercase tracking-wider">
                  Konfirmasi Penonaktifan 2FA
                </p>
                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 font-medium">
                  Untuk memastikan keamanan, masukkan kata sandi Anda dan 6 digit kode dari authenticator (atau salah satu kode pemulihan):
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <input
                  type="password"
                  value={pw}
                  onChange={e => setPw(e.target.value)}
                  placeholder="Password akun Anda saat ini"
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs focus:outline-none border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 shadow-inner"
                />
                <input
                  type="text"
                  value={disToken}
                  onChange={e => setDisToken(e.target.value)}
                  placeholder="Kode 6 digit OTP / Recovery Code"
                  className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono font-bold tracking-wider focus:outline-none border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 shadow-inner"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  type="submit"
                  disabled={loading || !pw || !disToken}
                  className="px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-red-600 hover:bg-red-700 text-white transition-all shadow-md disabled:opacity-40 cursor-pointer"
                >
                  {loading ? 'Memproses...' : 'Ya, Nonaktifkan 2FA'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowDisable(false)}
                  className="px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer shadow-sm"
                >
                  Batal
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
