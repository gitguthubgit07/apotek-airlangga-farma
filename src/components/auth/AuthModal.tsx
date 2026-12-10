import React, { useState } from 'react';
import { KeyRound, ShieldCheck, UserPlus, X } from 'lucide-react';
import { useApotek } from '../../context/ApotekContext';

export const AuthModal: React.FC = () => {
  const { isAuthModalOpen, setIsAuthModalOpen, loginPengguna, registrasiPelanggan } =
    useApotek();

  const [mode, setMode] = useState<'login' | 'register' | 'reset'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');

  // Form Registrasi Pelanggan
  const [nama, setNama] = useState('');
  const [email, setEmail] = useState('');
  const [telepon, setTelepon] = useState('');
  const [alamat, setAlamat] = useState('');
  const [honeypot, setHoneypot] = useState('');

  // Simulasi Reset Password Aman
  const [resetEmail, setResetEmail] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(
    null
  );
  const [submitting, setSubmitting] = useState(false);

  if (!isAuthModalOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    const res = await loginPengguna(identifier, password);
    setSubmitting(false);
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
    }
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const res = registrasiPelanggan({ nama, email, telepon, alamat, honeypot });
    if (!res.ok) {
      setFeedback({ type: 'error', text: res.message });
    }
  };

  const handleResetPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.includes('@')) {
      setFeedback({ type: 'error', text: 'Masukkan alamat email yang valid.' });
      return;
    }
    // Pesan generik agar tidak membocorkan apakah akun terdaftar (mencegah account enumeration)
    setFeedback({
      type: 'success',
      text: 'Jika email terdaftar, tautan reset kata sandi sekali pakai (berlaku 15 menit) telah disiapkan.',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 id="auth-modal-title" className="text-base font-bold text-slate-900">
              Akses Akun Apotek Airlangga Farma
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Masuk sebagai Staf/Pelanggan atau daftar akun pelanggan baru.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsAuthModalOpen(false)}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-md"
            aria-label="Tutup jendela akun"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setFeedback(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'login'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Masuk
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setFeedback(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'register'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daftar Pelanggan
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('reset');
                setFeedback(null);
              }}
              className={`py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'reset'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Reset Sandi
            </button>
          </div>
        </div>

        <div className="p-6">
          {feedback && (
            <div
              role="alert"
              className={`mb-4 rounded-lg px-3.5 py-2.5 text-xs font-medium border ${
                feedback.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {feedback.text}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="login-identifier"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Email Pelanggan atau Username Staf
                </label>
                <input
                  id="login-identifier"
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="budi.santoso@mail.id atau apoteker / kasir / gudang / pemilik"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </div>
              <div>
                <label
                  htmlFor="login-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Kata Sandi
                </label>
                <input
                  id="login-password"
                  type="password"
                  required
                  minLength={4}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </div>

              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs text-slate-600 space-y-1">
                <p className="font-semibold text-slate-800">Akun Demo Tersedia:</p>
                <p>
                  Staf: <span className="font-mono text-slate-900">apoteker</span>,{' '}
                  <span className="font-mono text-slate-900">kasir</span>,{' '}
                  <span className="font-mono text-slate-900">gudang</span>,{' '}
                  <span className="font-mono text-slate-900">pemilik</span> (sandi:{' '}
                  <span className="font-mono text-slate-900">apotek123</span>)
                </p>
                <p>
                  Pelanggan:{' '}
                  <span className="font-mono text-slate-900">budi.santoso@mail.id</span>
                </p>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors disabled:opacity-60"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>{submitting ? 'Memverifikasi...' : 'Masuk ke Sistem'}</span>
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              {/* Honeypot anti-spam field disembunyikan dari pengguna normal */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="website-hp">Website</label>
                <input
                  id="website-hp"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <div>
                <label
                  htmlFor="reg-nama"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Nama Lengkap
                </label>
                <input
                  id="reg-nama"
                  type="text"
                  required
                  value={nama}
                  onChange={(e) => setNama(e.target.value)}
                  placeholder="Contoh: Dewi Lestari"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="reg-email"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Email
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="dewi@mail.id"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                  />
                </div>
                <div>
                  <label
                    htmlFor="reg-telepon"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    No. Telepon / WA
                  </label>
                  <input
                    id="reg-telepon"
                    type="tel"
                    required
                    value={telepon}
                    onChange={(e) => setTelepon(e.target.value)}
                    placeholder="081234567890"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-alamat"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Alamat Pengiriman
                </label>
                <textarea
                  id="reg-alamat"
                  rows={2}
                  required
                  value={alamat}
                  onChange={(e) => setAlamat(e.target.value)}
                  placeholder="Jl. Dharmawangsa No. 15, Gubeng, Surabaya"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors"
              >
                <UserPlus className="h-4 w-4" />
                <span>Daftar & Masuk Pelanggan</span>
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Masukkan email akun Anda untuk meminta tautan reset kata sandi sekali pakai
                dengan masa berlaku terbatas.
              </p>
              <div>
                <label
                  htmlFor="reset-email"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Email Terdaftar
                </label>
                <input
                  id="reset-email"
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="nama@mail.id"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#0F766E] focus:outline-none focus:ring-2 focus:ring-[#0F766E]/20"
                />
              </div>
              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#0F766E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#115E59] transition-colors"
              >
                <KeyRound className="h-4 w-4" />
                <span>Kirim Permintaan Reset</span>
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
