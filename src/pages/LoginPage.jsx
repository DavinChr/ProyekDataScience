// Halaman masuk sistem (LoginPage.jsx) untuk otentikasi administrator, verifikasi kredensial, Google SSO, dan pergantian kata sandi pertama kali

import React, { useState, useEffect } from 'react';
import { useNavigate, Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { changePasswordApi } from '../api/auth.api';
import { GoogleOAuthProvider, GoogleLogin } from '@react-oauth/google';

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

const GoogleIcon = () => (
  <svg className="w-4 h-4 flex-shrink-0" viewBox="0 0 24 24">
    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
  </svg>
);

export default function LoginPage() {
  const { login, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('Berhasil! Mengalihkan...');
  const [error, setError] = useState('');
  const [showGoogleHelp, setShowGoogleHelp] = useState(false);

  const [isFirstLogin, setIsFirstLogin] = useState(false);
  const [userId, setUserId] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPass, setConfirmPass] = useState('');

  const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID;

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

  const handleGoogleSuccess = async (credentialResponse) => {
    if (!credentialResponse?.credential) {
      setError('Kredensial Google tidak diterima. Silakan coba lagi.');
      return;
    }
    setError('');
    setGoogleLoading(true);
    try {
      const result = await loginWithGoogle(credentialResponse.credential);
      if (result.success) {
        setSuccessMessage(`Selamat datang, ${result.user?.name || result.user?.username || 'Admin'}!`);
        setShowSuccess(true);
        setTimeout(() => navigate('/admin'), 700);
      } else {
        setError(result.error || 'Autentikasi akun Google gagal.');
      }
    } catch (err) {
      setError(err.message || 'Terjadi gangguan jaringan saat menghubungi server autentikasi.');
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleGoogleError = () => {
    setError('Autentikasi akun Google dibatalkan atau tidak dapat diakses.');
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
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden"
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
          ) : (
            <div className="space-y-4">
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
                  disabled={isLoading || googleLoading || showSuccess}
                  className="w-full py-3.5 rounded-full text-sm font-semibold transition-all duration-300 flex items-center justify-center gap-3 group relative overflow-hidden mt-1"
                  style={{
                    background: showSuccess
                      ? 'linear-gradient(135deg, #22c55e, #16a34a)'
                      : 'linear-gradient(135deg, var(--accent-blue), var(--accent-pastel))',
                    color: '#FFFFFF',
                    boxShadow: showSuccess
                      ? '0 8px 32px rgba(34,197,94,0.3)'
                      : '0 8px 32px rgba(7,30,73,0.25)',
                    opacity: (isLoading || googleLoading) ? 0.8 : 1,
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

              {/* Divider Atau Masuk Dengan */}
              <div className="flex items-center gap-3 pt-2">
                <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
                <span className="text-[10px] font-bold tracking-widest uppercase select-none" style={{ color: 'var(--text-muted)' }}>
                  atau masuk dengan
                </span>
                <div className="flex-1 h-px" style={{ background: 'var(--border-subtle)' }} />
              </div>

              {/* Google SSO Action Area */}
              <div className="w-full pt-1">
                {googleClientId ? (
                  <div className="flex flex-col items-center justify-center w-full min-h-[44px]">
                    {googleLoading ? (
                      <div className="flex items-center justify-center gap-2.5 w-full py-3 rounded-full text-xs font-medium"
                        style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)', color: 'var(--text-muted)' }}>
                        <svg className="animate-spin w-4 h-4 text-[var(--accent-blue)]" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        <span>Menghubungkan akun Google...</span>
                      </div>
                    ) : (
                      <GoogleOAuthProvider clientId={googleClientId}>
                        <div className="w-full flex justify-center [&>div]:w-full [&>div>div]:w-full">
                          <GoogleLogin
                            onSuccess={handleGoogleSuccess}
                            onError={handleGoogleError}
                            theme="outline"
                            shape="pill"
                            size="large"
                            width="100%"
                            text="signin_with"
                            locale="id"
                          />
                        </div>
                      </GoogleOAuthProvider>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowGoogleHelp(true)}
                    className="w-full py-3 px-4 rounded-full text-xs font-semibold flex items-center justify-center gap-2.5 transition-all duration-200 hover:shadow-xs cursor-pointer"
                    style={{
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-primary)',
                    }}
                    title="Klik untuk melihat status integrasi Google SSO"
                  >
                    <GoogleIcon />
                    <span>Masuk dengan Akun Google</span>
                    <span className="text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider"
                      style={{ background: 'rgba(7,30,73,0.08)', color: 'var(--accent-blue)' }}>
                      SSO
                    </span>
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Info text */}
          <p className="text-[10px] text-center mt-5 leading-relaxed"
            style={{ color: 'var(--text-muted)' }}>
            Akses sistem dilindungi enkripsi. Khusus personel dinas &amp; kepala SPPG terdaftar.<br />
            Hubungi administrator jika email atau akun Anda belum terdaftar.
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

      {/* Modal Panduan Pengaturan Google Client ID (jika belum diset) */}
      {showGoogleHelp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="glass-card rounded-3xl p-6 sm:p-7 max-w-md w-full shadow-2xl relative"
            style={{ background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
            
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-2xl flex items-center justify-center"
                style={{ background: 'rgba(66,133,244,0.1)', border: '1px solid rgba(66,133,244,0.2)' }}>
                <GoogleIcon />
              </div>
              <div>
                <h3 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                  Aktivasi Google Single Sign-On (SSO)
                </h3>
                <p className="text-[11px]" style={{ color: 'var(--text-muted)' }}>
                  Sistem otentikasi Google telah siap terpasang
                </p>
              </div>
            </div>

            <div className="space-y-3 text-xs leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              <p>
                Fitur login akun Google di portal MBG sudah terintegrasi penuh di backend &amp; frontend.
                Untuk mengaktifkan tombol interaktif Google, masukkan <strong>Google Client ID</strong> ke file konfigurasi environment:
              </p>

              <div className="p-3 rounded-xl font-mono text-[11px] space-y-1"
                style={{ background: 'var(--bg-base)', border: '1px solid var(--border-subtle)', color: 'var(--accent-blue)' }}>
                <div># File .env (Frontend):</div>
                <div className="text-[var(--text-primary)] select-all font-semibold">VITE_GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com</div>
                <div className="pt-1"># File server/.env (Backend):</div>
                <div className="text-[var(--text-primary)] select-all font-semibold">GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com</div>
              </div>

              <div className="p-3 rounded-xl space-y-1"
                style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', color: 'var(--text-primary)' }}>
                <p className="font-semibold text-emerald-600 dark:text-emerald-400">Keuntungan SSO Google:</p>
                <ul className="list-disc pl-4 space-y-0.5 text-[11px] text-[var(--text-muted)]">
                  <li>240+ Kepala SPPG dengan email <code>@gmail.com</code> terdaftar dapat login otomatis tanpa menghafal password.</li>
                  <li>Admin/Pengelola cukup login 1 klik dengan akun dinas Google.</li>
                </ul>
              </div>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowGoogleHelp(false)}
                className="px-5 py-2.5 rounded-full text-xs font-bold transition-all duration-200 cursor-pointer"
                style={{
                  background: 'linear-gradient(135deg, var(--accent-blue), var(--accent-pastel))',
                  color: '#FFFFFF',
                }}
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
