import React, { useState, useEffect } from 'react';
import { mfaStatusApi, mfaSetupApi, mfaConfirmSetupApi, mfaDisableApi } from '../api/auth.api';

const S = { bg: 'var(--bg-elevated)', b: '1px solid var(--border-subtle)', c: 'var(--text-primary)' };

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
    if (!token || token.length !== 6) return setMsg({ err: true, text: 'Masukkan 6 digit kode' });
    setMsg(null); setLoading(true);
    try {
      const res = await mfaConfirmSetupApi(token);
      setCodes(res.recoveryCodes || []); setStep('codes'); load();
    } catch (e) {
      setMsg({ err: true, text: e.message || 'Verifikasi gagal' });
    } finally { setLoading(false); }
  };

  const disable = async (e) => {
    e.preventDefault();
    if (!pw || !disToken) return setMsg({ err: true, text: 'Isi password dan kode' });
    setMsg(null); setLoading(true);
    try {
      await mfaDisableApi(pw, disToken);
      setShowDisable(false); setPw(''); setDisToken('');
      setMsg({ err: false, text: '2FA dinonaktifkan' }); load();
    } catch (e) {
      setMsg({ err: true, text: e.message || 'Gagal nonaktifkan 2FA' });
    } finally { setLoading(false); }
  };

  return (
    <div className="glass-card rounded-2xl p-6 lg:col-span-2">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 pb-4 border-b border-white/10">
        <div>
          <h3 className="text-sm font-bold flex items-center gap-2" style={{ color: S.c }}>
            Autentikasi Dua Faktor (2FA / MFA)
          </h3>
          <p className="text-xs mt-1 text-gray-400">Standar RFC 6238 TOTP (Google Authenticator, Microsoft Authenticator).</p>
        </div>
        <div>
          {data.loading ? <span className="text-xs text-gray-500">Memuat...</span> : data.enabled ? (
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">Aktif</span>
          ) : (
            <span className="px-3 py-1 rounded-full text-xs font-semibold bg-gray-500/10 text-gray-400 border border-gray-500/30">Nonaktif</span>
          )}
        </div>
      </div>
      {msg && (
        <div className={`px-4 py-2.5 rounded-xl text-xs mb-4 ${msg.err ? 'bg-red-500/10 text-red-400 border border-red-500/30' : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'}`}>
          {msg.text}
        </div>
      )}

      {!data.enabled && step === 'idle' && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl" style={{ background: S.bg, border: S.b }}>
          <div>
            <p className="text-sm font-semibold" style={{ color: S.c }}>Amankan akun dengan 2FA</p>
            <p className="text-xs text-gray-400">Wajibkan kode 6 digit dari ponsel saat setiap kali login.</p>
          </div>
          <button onClick={start} disabled={loading} className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-700 text-white transition-all">
            {loading ? 'Menyiapkan...' : 'Aktifkan 2FA'}
          </button>
        </div>
      )}

      {step === 'scanning' && setup && (
        <div className="space-y-4 p-4 rounded-xl" style={{ background: S.bg, border: S.b }}>
          <div className="flex flex-col md:flex-row items-center gap-6">
            <div className="p-2 bg-white rounded-xl shadow flex-shrink-0">
              <img src={setup.qrCode} alt="QR Code" className="w-40 h-40 block" />
            </div>
            <div className="flex-1 space-y-3">
              <p className="text-xs text-gray-300">1. Pindai kode QR dengan Google Authenticator atau masukkan kunci rahasia:</p>
              <code className="px-3 py-1.5 rounded-lg text-xs font-mono select-all inline-block bg-black/30 border border-white/10 text-blue-400">{setup.secret}</code>
              <form onSubmit={confirm} className="pt-2 flex items-center gap-3">
                <input type="text" maxLength={6} value={token} onChange={e => setToken(e.target.value.replace(/\D/g, ''))} placeholder="000000" autoFocus className="px-4 py-2 rounded-xl text-center font-mono tracking-widest text-lg font-bold focus:outline-none w-36" style={{ background: 'var(--bg-base)', border: S.b, color: S.c }} />
                <button type="submit" disabled={loading || token.length !== 6} className="px-4 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-700 text-white transition-all">
                  {loading ? 'Memeriksa...' : 'Verifikasi & Aktifkan'}
                </button>
                <button type="button" onClick={() => setStep('idle')} className="px-3 py-2 text-xs text-gray-400 hover:underline">Batal</button>
              </form>
            </div>
          </div>
        </div>
      )}

      {step === 'codes' && (
        <div className="space-y-4 p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5">
          <p className="text-sm font-bold text-emerald-400">2FA Berhasil Diaktifkan! Simpan 8 Kode Pemulihan Cadangan:</p>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-black/30 border border-white/10">
            {codes.map((c, i) => (
              <div key={i} className="p-2 rounded font-mono text-center text-xs tracking-wider bg-black/40 text-gray-200">{c}</div>
            ))}
          </div>
          <div className="flex items-center gap-3 pt-1">
            <button type="button" onClick={() => { navigator.clipboard.writeText(codes.join('\n')); setMsg({ err: false, text: 'Semua kode berhasil disalin!' }); }} className="px-4 py-2 rounded-xl text-xs font-semibold border border-white/20 text-gray-200 hover:bg-white/5">
              Salin Semua Kode
            </button>
            <button type="button" onClick={() => { setStep('idle'); setCodes([]); setSetup(null); }} className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-blue-600 hover:bg-blue-700 text-white">
              Selesai
            </button>
          </div>
        </div>
      )}

      {data.enabled && step === 'idle' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl" style={{ background: S.bg, border: S.b }}>
            <div>
              <p className="text-sm font-semibold" style={{ color: S.c }}>Akun terproteksi TOTP Authenticator</p>
              <p className="text-xs text-gray-400">Sisa kode pemulihan cadangan: <strong className="text-emerald-400">{data.remaining}</strong> kode.</p>
            </div>
            <button type="button" onClick={() => setShowDisable(!showDisable)} className="px-4 py-2 rounded-xl text-xs font-semibold border border-red-500/30 text-red-400 hover:bg-red-500/10 transition-all">
              {showDisable ? 'Batal' : 'Nonaktifkan 2FA'}
            </button>
          </div>

          {showDisable && (
            <form onSubmit={disable} className="p-4 rounded-xl space-y-3 border border-red-500/20 bg-red-500/5">
              <p className="text-xs font-bold text-red-400 uppercase tracking-wider">Konfirmasi Nonaktifkan 2FA</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input type="password" value={pw} onChange={e => setPw(e.target.value)} placeholder="Password saat ini" className="w-full px-3 py-2 rounded-xl text-xs focus:outline-none" style={{ background: 'var(--bg-base)', border: S.b, color: S.c }} />
                <input type="text" value={disToken} onChange={e => setDisToken(e.target.value)} placeholder="Kode 6 digit OTP / Recovery Code" className="w-full px-3 py-2 rounded-xl text-xs font-mono focus:outline-none" style={{ background: 'var(--bg-base)', border: S.b, color: S.c }} />
              </div>
              <button type="submit" disabled={loading} className="px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider bg-red-600 hover:bg-red-700 text-white transition-all">
                {loading ? 'Memproses...' : 'Konfirmasi Nonaktifkan'}
              </button>
            </form>
          )}
        </div>
      )}

    </div>
  );
}
