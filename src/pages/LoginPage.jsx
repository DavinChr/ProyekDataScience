// Halaman masuk sistem (LoginPage.jsx) untuk otentikasi administrator, verifikasi kredensial, dan pergantian kata sandi pertama kali

import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { changePasswordApi, mfaVerifyApi, mfaRecoverApi } from '../api/auth.api';

// Icons
const ShieldIcon = () => (
  <svg className="w-16 h-16" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.2}
      d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
  </svg>
);

const LockIcon = () => (
  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
  </svg>
);

const ArrowIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
  </svg>
);

const HomeIcon = () => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
      d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
  </svg>
);

const EyeIcon = ({ show }) => (
  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    {show
      ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
      : <><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" /></>
    }
  </svg>
);

export default function LoginPage() {
  const { login, completeMfaLogin } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('Berhasil! Mengalihkan...');
  const [error, setError] = useState('');

  const [isFirstLogin, setIsFirstLogin] = useState(false);
  const [userId, setUserId] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  // State untuk tantangan verifikasi dua langkah (MFA)
  const [isMfaRequired, setIsMfaRequired] = useState(false);
  const [mfaSessionToken, setMfaSessionToken] = useState(null);
  const [mfaCode, setMfaCode] = useState('');
  const [useRecoveryCode, setUseRecoveryCode] = useState(false);
  const [recoveryCode, setRecoveryCode] = useState('');

  // Tampilkan pesan jika redirect dari sesi expired
  const location = useLocation();
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('expired') === '1') {
      setError('Sesi Anda telah berakhir. Silakan login kembali.');
    }
  }, [location.search]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password.trim()) {
      setError('Username dan password harus diisi');
      return;
    }
    setError('');
    setIsLoading(true);
    try {
      const result = await login(username.trim(), password);
      if (result.success) {
        setSuccessMessage('Berhasil! Mengalihkan...');
        setShowSuccess(true);
        setTimeout(() => navigate('/admin'), 600);
      } else if (result.mfaRequired) {
        setIsMfaRequired(true);
        setMfaSessionToken(result.mfaSessionToken);
        setError('');
      } else if (result.first_login) {
        setIsFirstLogin(true);
        setUserId(result.user_id);
        setError('');
      } else {
        setError(result.error || 'Login gagal. Periksa username/password.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleMfaSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);
    try {
      let res;
      if (useRecoveryCode) {
        if (!recoveryCode.trim()) {
          setError('Kode pemulihan harus diisi');
          setIsLoading(false);
          return;
        }
        res = await mfaRecoverApi(mfaSessionToken, recoveryCode.trim());
      } else {
        if (!mfaCode.trim() || mfaCode.trim().length !== 6) {
          setError('Kode verifikasi harus 6 digit angka');
          setIsLoading(false);
          return;
        }
        res = await mfaVerifyApi(mfaSessionToken, mfaCode.trim());
      }

      completeMfaLogin(res);
      setSuccessMessage('Verifikasi berhasil! Mengalihkan...');
      setShowSuccess(true);
      setTimeout(() => navigate('/admin'), 600);
    } catch (err) {
      setError(err.message || 'Verifikasi kode gagal');
    } finally {
      setIsLoading(false);
    }
  };

  const handleCancelMfa = () => {
    setIsMfaRequired(false);
    setMfaSessionToken(null);
    setMfaCode('');
    setRecoveryCode('');
    setUseRecoveryCode(false);
    setError('');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword.length < 8) {
      setError('Password baru minimal 8 karakter');
      return;
    }
    if (newPassword !== confirmPass) {
      setError('Konfirmasi password tidak cocok');
      return;
    }

    setError('');
    setIsLoading(true);
    try {
      await changePasswordApi(userId, newPassword, password);
      setShowSuccess(true);
      setTimeout(() => {
        setIsFirstLogin(false);
        setShowSuccess(false);
        setPassword('');
        setNewPassword('');
        setConfirmPass('');
        setError('Password berhasil diubah, silakan login dengan password baru.');
      }, 1500);
    } catch (err) {
      setError(err.message || 'Gagal mengubah password');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-dvh md:min-h-screen flex items-center justify-center relative overflow-hidden"
      style={{ background: 'var(--bg-base)' }}>

      {/* Background decorative elements */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden="true">
        <div className="absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full opacity-30 login-orb-1" />
        <div className="absolute -bottom-40 -right-40 w-[600px] h-[600px] rounded-full opacity-20 login-orb-2" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] rounded-full opacity-10 login-orb-3" />
        
        {/* Batik Watermarks */}
        <div className="batik-ornament-wrap absolute -top-16 -right-16 w-80 h-80 rotate-12">
          <img src="/images/ornaments/batik-medallion-light.png" alt="" className="batik-img-light w-full h-full object-contain" />
          <img src="/images/ornaments/batik-medallion-dark.png" alt="" className="batik-img-dark w-full h-full object-contain" />
        </div>
        <div className="batik-ornament-wrap absolute -bottom-16 -left-20 w-96 -rotate-6">
          <img src="/images/ornaments/batik-border-light.png" alt="" className="batik-img-light w-full h-auto object-contain" />
          <img src="/images/ornaments/batik-border-dark.png" alt="" className="batik-img-dark w-full h-auto object-contain" />
        </div>

        <div className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: 'linear-gradient(rgba(7,30,73,0.8) 1px, transparent 1px), linear-gradient(90deg, rgba(7,30,73,0.8) 1px, transparent 1px)',
            backgroundSize: '60px 60px',
          }} />
      </div>

      {/* Login Card */}
      <div className="relative z-10 w-full max-w-md mx-4">
        <div className="glass-card rounded-[2rem] p-8 sm:p-10 shadow-2xl relative overflow-hidden"
          style={{ border: '1px solid var(--border-subtle)' }}>

          {/* Top decorative line */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-24 h-1 rounded-b-full"
            style={{ background: 'linear-gradient(90deg, transparent, var(--accent-blue), transparent)' }} />

          {/* Logo & Title */}
          <div className="flex flex-col items-center mb-7">
            <div className="relative mb-4 w-18 h-18 sm:w-20 sm:h-20">
              {/* Spinner ring */}
              <div className="absolute inset-0 w-full h-full rounded-full animate-spin"
                style={{
                  border: '2px solid rgba(7,30,73,0.12)',
                  borderTopColor: 'var(--accent-blue)',
                  animationDuration: '4s',
                }} />
              {/* Logo circle */}
              <div className="w-full h-full rounded-full flex items-center justify-center"
                style={{
                  background: 'var(--bg-elevated)',
                  border: '2px solid var(--border-subtle)',
                  color: 'var(--accent-blue)',
                }}>
                <ShieldIcon />
              </div>
            </div>

            <h1 className="text-2xl font-bold mb-1.5 tracking-tight"
              style={{ color: 'var(--accent-blue)' }}>
              Portal Pengelola MBG
            </h1>
            <p className="text-xs sm:text-sm text-center leading-relaxed"
              style={{ color: 'var(--text-muted)' }}>
              Masuk sebagai staf Pemkot, DKPP, atau Kepala SPPG<br />
              untuk mengakses dashboard operasional MBG
            </p>
          </div>

          {/* Divider */}
          <div className="flex items-center gap-4 mb-6">
            <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
            <LockIcon />
            <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
          </div>

          {/* Form */}
          {isFirstLogin ? (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="mb-4">
                <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  Aksi Diperlukan
                </p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  Anda baru pertama kali masuk menggunakan kata sandi bawaan. Untuk alasan keamanan, harap ganti kata sandi Anda.
                </p>
              </div>

              {/* New Password */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black"
                  style={{ color: 'var(--text-muted)' }}>
                  Password Baru
                </label>
                <div className="relative">
                  <input
                    type={showNewPass ? 'text' : 'password'}
                    value={newPassword}
                    onChange={e => { setNewPassword(e.target.value); setError(''); }}
                    placeholder="Minimal 8 karakter"
                    className="w-full px-4 py-3 rounded-xl text-sm focus:outline-none transition-all pr-11"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: `1px solid ${error ? '#ef4444' : 'var(--border-subtle)'}`,
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPass(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 opacity-50 hover:opacity-100 transition-opacity"
                    style={{ color: 'var(--text-muted)' }}>
                    <EyeIcon show={showNewPass} />
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black"
                  style={{ color: 'var(--text-muted)' }}>
                  Konfirmasi Password Baru
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPass ? 'text' : 'password'}
                    value={confirmPass}
                    onChange={e => { setConfirmPass(e.target.value); setError(''); }}
                    placeholder="Ketik ulang password baru"
                    className="w-full px-4 py-3 rounded-xl text-sm focus:outline-none transition-all pr-11"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: `1px solid ${error ? '#ef4444' : 'var(--border-subtle)'}`,
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPass(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 opacity-50 hover:opacity-100 transition-opacity"
                    style={{ color: 'var(--text-muted)' }}>
                    <EyeIcon show={showConfirmPass} />
                  </button>
                </div>
              </div>

              {/* Error message */}
              {error && (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs"
                  style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {error}
                </div>
              )}

              {/* Submit button */}
              <button
                type="submit"
                disabled={isLoading || showSuccess}
                className="w-full py-3.5 rounded-full text-sm font-semibold transition-all duration-300 flex items-center justify-center gap-3 group relative overflow-hidden mt-2"
                style={{
                  background: showSuccess
                    ? 'linear-gradient(135deg, #22c55e, #16a34a)'
                    : 'linear-gradient(135deg, var(--accent-blue), var(--accent-pastel))',
                  color: '#FFFFFF',
                  boxShadow: showSuccess
                    ? '0 8px 32px rgba(34,197,94,0.3)'
                    : '0 8px 32px rgba(7,30,73,0.25)',
                  opacity: isLoading ? 0.8 : 1,
                }}
              >
                {isLoading ? (
                  <>
                    <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Menyimpan...</span>
                  </>
                ) : showSuccess ? (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Berhasil!</span>
                  </>
                ) : (
                  <span>Ganti Password</span>
                )}
              </button>
            </form>
      ) : isMfaRequired ? (
        <form onSubmit={handleMfaSubmit} className="space-y-4">
          <div className="mb-4">
            <p className="text-sm font-semibold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}>
              <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              Autentikasi Dua Faktor (2FA)
            </p>
            <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>
              {useRecoveryCode
                ? 'Masukkan salah satu dari 8-karakter kode pemulihan (recovery code) cadangan Anda.'
                : 'Buka aplikasi authenticator Anda (Google Authenticator, Microsoft Authenticator) dan masukkan 6 digit kode keamanan.'}
            </p>
          </div>

          {useRecoveryCode ? (
            <div>
              <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black" style={{ color: 'var(--text-muted)' }}>
                Kode Pemulihan (Recovery Code)
              </label>
              <input
                type="text"
                value={recoveryCode}
                onChange={e => { setRecoveryCode(e.target.value); setError(''); }}
                placeholder="misal: a1b2-c3d4"
                autoFocus
                className="w-full px-4 py-3 rounded-xl text-center font-mono tracking-widest text-base focus:outline-none transition-all uppercase"
                style={{
                  background: 'var(--bg-elevated)',
                  border: `1px solid ${error ? '#ef4444' : 'var(--border-subtle)'}`,
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          ) : (
            <div>
              <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black" style={{ color: 'var(--text-muted)' }}>
                Kode Verifikasi 6 Digit
              </label>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={6}
                value={mfaCode}
                onChange={e => { setMfaCode(e.target.value.replace(/\D/g, '')); setError(''); }}
                placeholder="000000"
                autoFocus
                className="w-full px-4 py-3 rounded-xl text-center font-mono tracking-[0.4em] text-2xl font-bold focus:outline-none transition-all"
                style={{
                  background: 'var(--bg-elevated)',
                  border: `1px solid ${error ? '#ef4444' : 'var(--border-subtle)'}`,
                  color: 'var(--text-primary)',
                }}
              />
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 px-4 py-2.5 rounded-xl text-xs leading-relaxed"
                 style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.3)', color: '#ef4444' }}>
              <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading || showSuccess}
            className="w-full py-3.5 rounded-full text-sm font-semibold transition-all duration-300 flex items-center justify-center gap-3 group relative overflow-hidden mt-1"
            style={{
              background: showSuccess
                ? 'linear-gradient(135deg, #22c55e, #16a34a)'
                : 'linear-gradient(135deg, var(--accent-blue), var(--accent-pastel))',
              color: '#FFFFFF',
              boxShadow: showSuccess
                ? '0 8px 32px rgba(34,197,94,0.3)'
                : '0 8px 32px rgba(7,30,73,0.25)',
              opacity: isLoading ? 0.8 : 1,
            }}
          >
            {isLoading ? (
              <>
                <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <span>Memverifikasi...</span>
              </>
            ) : showSuccess ? (
              <>
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                </svg>
                <span>{successMessage}</span>
              </>
            ) : (
              <span>Verifikasi & Masuk</span>
            )}
          </button>

          <div className="flex items-center justify-between pt-2 text-xs">
            <button
              type="button"
              onClick={() => { setUseRecoveryCode(!useRecoveryCode); setError(''); }}
              className="text-xs transition-colors hover:underline font-medium"
              style={{ color: 'var(--accent-blue)' }}
            >
              {useRecoveryCode ? '← Gunakan Kode OTP' : 'Gunakan Kode Pemulihan'}
            </button>
            <button
              type="button"
              onClick={handleCancelMfa}
              className="text-xs transition-colors hover:underline"
              style={{ color: 'var(--text-muted)' }}
            >
              Kembali ke Login
            </button>
          </div>
        </form>

          ) : (
            <form onSubmit={handleLogin} className="space-y-4">
              {/* Username */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black"
                  style={{ color: 'var(--text-muted)' }}>
                  Username
                </label>
                <input
                  id="login-username"
                  type="text"
                  value={username}
                  onChange={e => { setUsername(e.target.value); setError(''); }}
                  placeholder="Masukkan username atau email"
                  autoComplete="username"
                  className="w-full px-4 py-3 rounded-xl text-sm focus:outline-none transition-all"
                  style={{
                    background: 'var(--bg-elevated)',
                    border: `1px solid ${error && error !== 'Password berhasil diubah, silakan login dengan password baru.' ? '#ef4444' : 'var(--border-subtle)'}`,
                    color: 'var(--text-primary)',
                  }}
                />
              </div>

              {/* Password */}
              <div>
                <label className="block text-[10px] uppercase tracking-widest mb-1.5 font-black"
                  style={{ color: 'var(--text-muted)' }}>
                  Password
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPass ? 'text' : 'password'}
                    value={password}
                    onChange={e => { setPassword(e.target.value); setError(''); }}
                    placeholder="Masukkan kata sandi"
                    autoComplete="current-password"
                    className="w-full px-4 py-3 rounded-xl text-sm focus:outline-none transition-all pr-11"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: `1px solid ${error && error !== 'Password berhasil diubah, silakan login dengan password baru.' ? '#ef4444' : 'var(--border-subtle)'}`,
                      color: 'var(--text-primary)',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(p => !p)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 opacity-50 hover:opacity-100 transition-opacity"
                    style={{ color: 'var(--text-muted)' }}>
                    <EyeIcon show={showPass} />
                  </button>
                </div>
              </div>

              {/* Error/Success message */}
              {error && (
                <div className="flex items-start gap-2 px-4 py-2.5 rounded-xl text-xs leading-relaxed"
                  style={{
                    background: error === 'Password berhasil diubah, silakan login dengan password baru.' ? 'rgba(34,197,94,0.1)' : 'rgba(239,68,68,0.1)',
                    border: error === 'Password berhasil diubah, silakan login dengan password baru.' ? '1px solid rgba(34,197,94,0.3)' : '1px solid rgba(239,68,68,0.3)',
                    color: error === 'Password berhasil diubah, silakan login dengan password baru.' ? '#16a34a' : '#ef4444'
                  }}>
                  {error === 'Password berhasil diubah, silakan login dengan password baru.' ? (
                    <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  )}
                  <span>{error}</span>
                </div>
              )}

              {/* Submit button */}
              <button
                id="login-admin-btn"
                type="submit"
                disabled={isLoading || showSuccess}
                className="w-full py-3.5 rounded-full text-sm font-semibold transition-all duration-300 flex items-center justify-center gap-3 group relative overflow-hidden mt-1"
                style={{
                  background: showSuccess
                    ? 'linear-gradient(135deg, #22c55e, #16a34a)'
                    : 'linear-gradient(135deg, var(--accent-blue), var(--accent-pastel))',
                  color: '#FFFFFF',
                  boxShadow: showSuccess
                    ? '0 8px 32px rgba(34,197,94,0.3)'
                    : '0 8px 32px rgba(7,30,73,0.25)',
                  opacity: isLoading ? 0.8 : 1,
                }}
              >
                {!isLoading && !showSuccess && (
                  <div className="absolute inset-0 -translate-x-full group-hover:translate-x-full transition-transform duration-400"
                    style={{ background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.2), transparent)' }} />
                )}

                {isLoading ? (
                  <>
                    <svg className="animate-spin w-5 h-5" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Memverifikasi...</span>
                  </>
                ) : showSuccess ? (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>{successMessage}</span>
                  </>
                ) : (
                  <>
                    <span>Masuk dengan Kredensial</span>
                    <ArrowIcon />
                  </>
                )}
              </button>
            </form>
          )}

          {/* Info text */}
          <p className="text-[10px] text-center mt-5 leading-relaxed"
            style={{ color: 'var(--text-muted)' }}>
            Akses sistem dilindungi enkripsi. Khusus personel dinas &amp; kepala SPPG terdaftar.<br />
            Hubungi administrator jika akun Anda belum terdaftar.
          </p>

          {/* Back to Home link */}
          <div className="mt-6 flex justify-center">
            <Link to="/"
              className="flex items-center gap-2 px-5 py-2 rounded-xl text-xs font-bold transition-all duration-200"
              style={{ color: 'var(--text-muted)', border: '1px solid var(--border-subtle)' }}
              onMouseEnter={e => {
                e.currentTarget.style.borderColor = 'var(--accent-blue)';
                e.currentTarget.style.color = 'var(--accent-blue)';
              }}
              onMouseLeave={e => {
                e.currentTarget.style.borderColor = 'var(--border-subtle)';
                e.currentTarget.style.color = 'var(--text-muted)';
              }}>
              <HomeIcon />
              Kembali ke Beranda
            </Link>
          </div>
        </div>

        {/* Footer */}
        <p className="text-center mt-6 text-[10px]" style={{ color: 'var(--text-muted)' }}>
          MBG Kota Bandung &mdash; Mapping &amp; Analytics Dashboard
        </p>
      </div>
    </div>
  );
}
