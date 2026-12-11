import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { BOOTSTRAP_ADMIN_EMAIL } from '../../config/constants';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';
import { loginWithEmail, loginWithGoogle, requestPasswordReset } from '../../services/authService';
import { SchoolCrest } from '../../components/SchoolCrest';
import { Modal } from '../../components/Modal';
import { formatReadableError } from '../../utils/errorHandler';
import { isValidEmail } from '../../utils/validation';

export function LoginPage() {
  const {
    gateState,
    firebaseUser,
    profile,
    authError,
    connectionOffline,
    completeBootstrap,
    logout,
  } = useAuth();
  const { notify } = useNotification();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSubmitting, setResetSubmitting] = useState(false);
  const [resetMessage, setResetMessage] = useState<string | null>(null);

  const [bootstrapName, setBootstrapName] = useState(
    firebaseUser?.displayName || 'Administrator Sekolah',
  );
  const [bootstrapLoading, setBootstrapLoading] = useState(false);

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!isValidEmail(email)) {
      setFormError('Format alamat email tidak valid. Masukkan alamat email resmi yang benar.');
      return;
    }
    if (password.length < 6) {
      setFormError('Kata sandi minimal terdiri dari 6 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      await loginWithEmail(email, password);
    } catch (err) {
      setFormError(formatReadableError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setFormError(null);
    setSubmitting(true);
    try {
      await loginWithGoogle();
    } catch (err) {
      setFormError(formatReadableError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: FormEvent) => {
    e.preventDefault();
    setResetMessage(null);
    if (!isValidEmail(resetEmail)) {
      setResetMessage('Masukkan alamat email yang valid untuk menerima tautan reset password.');
      return;
    }
    setResetSubmitting(true);
    try {
      await requestPasswordReset(resetEmail);
      notify(
        'success',
        'Email Reset Terkirim',
        `Tautan pemulihan kata sandi telah dikirim ke ${resetEmail.trim()}.`,
      );
      setResetModalOpen(false);
      setResetEmail('');
    } catch (err) {
      setResetMessage(formatReadableError(err));
    } finally {
      setResetSubmitting(false);
    }
  };

  const handleCompleteBootstrap = async (e: FormEvent) => {
    e.preventDefault();
    if (bootstrapName.trim().length < 2) {
      setFormError('Nama lengkap administrator minimal 2 karakter.');
      return;
    }
    setBootstrapLoading(true);
    setFormError(null);
    try {
      await completeBootstrap(bootstrapName.trim());
      notify(
        'success',
        'Inisialisasi Berhasil',
        'Akun Administrator pertama aktif dan mekanisme bootstrap telah dikunci secara permanen.',
      );
    } catch (err) {
      setFormError(formatReadableError(err));
    } finally {
      setBootstrapLoading(false);
    }
  };

  // Tampilan saat akun terdeteksi nonaktif / diarsipkan
  if (gateState === 'INACTIVE_ACCOUNT') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-2xl border border-red-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3 text-red-700">
            <ShieldAlert className="h-7 w-7 shrink-0" />
            <h1 className="font-display text-xl font-bold text-slate-900">Akun Dinonaktifkan</h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Akun atas nama <strong className="text-slate-900">{profile?.fullName}</strong> ({profile?.email})
            saat ini berstatus <strong className="text-red-700">{profile?.status}</strong>. Akun nonaktif
            tidak diizinkan mengakses sistem SIPENA RAPOR.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Silakan hubungi Administrator SMP Negeri 2 Darmaraja untuk aktivasi ulang akun Anda.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#143058]"
          >
            <LogOut className="h-4 w-4" />
            Keluar dari Akun Ini
          </button>
        </div>
      </div>
    );
  }

  // Tampilan saat akun sudah login di Auth namun belum didaftarkan oleh Administrator
  if (gateState === 'UNREGISTERED') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3 text-amber-700">
            <AlertCircle className="h-7 w-7 shrink-0" />
            <h1 className="font-display text-xl font-bold text-slate-900">
              Akses Belum Terdaftar
            </h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Email <strong className="text-slate-900">{firebaseUser?.email}</strong> berhasil
            diverifikasi oleh Firebase Authentication, namun belum memiliki profil pengguna aktif di
            database SIPENA RAPOR SMP Negeri 2 Darmaraja.
          </p>
          {authError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {authError}
            </div>
          )}
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Demi keamanan, sistem tidak menyediakan pendaftaran mandiri. Hubungi Administrator sekolah
            untuk pembuatan akun atau pengiriman undangan sesuai peran Anda.
          </p>
          <button
            type="button"
            onClick={() => void logout()}
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#143058]"
          >
            <LogOut className="h-4 w-4" />
            Kembali ke Halaman Masuk
          </button>
        </div>
      </div>
    );
  }

  // Tampilan Bootstrap Administrator Pertama (hanya muncul 1 kali sebelum system_bootstrap/status dibuat)
  if (gateState === 'NEEDS_BOOTSTRAP') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="flex items-center gap-3">
            <SchoolCrest size="md" />
            <div>
              <p className="text-xs font-semibold text-[#1D4ED8]">Inisialisasi Fondasi Fase 1</p>
              <h1 className="font-display text-xl font-bold text-slate-900">
                Aktivasi Administrator Pertama
              </h1>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-slate-600">
            Email terverifikasi <strong className="text-slate-900">{firebaseUser?.email}</strong>{' '}
            teridentifikasi sebagai pemilik awal sistem. Langkah ini akan membentuk profil
            Administrator utama, identitas awal SMP Negeri 2 Darmaraja, tahun pelajaran 2026/2027,
            serta mengunci mekanisme bootstrap secara permanen.
          </p>

          {formError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {formError}
            </div>
          )}

          <form onSubmit={handleCompleteBootstrap} className="mt-5 space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Nama Lengkap Administrator
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={150}
                value={bootstrapName}
                onChange={(e) => setBootstrapName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                placeholder="Masukkan nama lengkap operator / admin"
              />
            </div>

            <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
              Setelah konfirmasi ini disimpan, pintu bootstrap otomatis ditutup (`lockedAt`) agar tidak
              dapat digunakan ulang oleh pihak mana pun.
            </div>

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-lg border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batalkan & Keluar
              </button>
              <button
                type="submit"
                disabled={bootstrapLoading}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#143058] disabled:opacity-50"
              >
                <ShieldCheck className="h-4 w-4 text-[#E5B94C]" />
                {bootstrapLoading ? 'Menginisialisasi...' : 'Aktifkan & Kunci Sistem'}
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  // Halaman Login Utama
  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Panel Identitas Sekolah */}
      <div className="relative flex flex-col justify-between bg-[#0B1F3A] px-8 py-10 text-white lg:col-span-6 lg:px-14 lg:py-14">
        <div>
          <div className="flex items-center gap-3.5">
            <SchoolCrest size="lg" />
            <div>
              <p className="text-xs font-semibold tracking-wider text-[#E5B94C]">
                SMP NEGERI 2 DARMARAJA
              </p>
              <h1 className="font-display text-2xl font-bold tracking-tight text-white">
                SIPENA RAPOR
              </h1>
            </div>
          </div>

          <div className="mt-12 max-w-xl">
            <h2 className="font-display text-3xl font-bold leading-tight text-white sm:text-4xl [text-wrap:balance]">
              Sistem Informasi Pengelolaan Nilai dan Rapor Terpadu
            </h2>
            <p className="mt-4 text-base leading-relaxed text-slate-300">
              Platform terpusat berbasis cloud untuk pengelolaan data akademik, akses tujuh peran
              sekolah, serta fondasi penilaian dan penerbitan rapor SMP Negeri 2 Darmaraja.
            </p>
          </div>

          <div className="mt-10 grid gap-4 border-t border-white/15 pt-8 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium text-[#E5B94C]">Alamat Satuan Pendidikan</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">
                Jalan Pataruman, Desa Neglasari, Kecamatan Darmaraja, Kabupaten Sumedang, Provinsi
                Jawa Barat
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-[#E5B94C]">Cakupan Jenjang & Tahun Awal</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-200">
                Sekolah Menengah Pertama (Kelas VII, VIII, IX) · Tahun Pelajaran 2026/2027
              </p>
            </div>
          </div>
        </div>

        <div className="mt-10 border-t border-white/15 pt-6 text-xs text-slate-300">
          Dapat diakses melalui jaringan LAN sekolah maupun koneksi internet dengan basis data
          Cloud Firestore terpusat.
        </div>
      </div>

      {/* Panel Formulir Autentikasi */}
      <div className="flex flex-col justify-center bg-white px-6 py-12 sm:px-12 lg:col-span-6 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <h2 className="font-display text-2xl font-bold text-slate-900">Masuk ke SIPENA RAPOR</h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Gunakan akun resmi yang telah didaftarkan oleh Administrator sekolah.
          </p>

          {connectionOffline && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              Peringatan jaringan: koneksi ke server Cloud Firestore terdeteksi offline.
            </div>
          )}

          {formError && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-red-800"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="mt-6 space-y-4">
            <div>
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-700">
                Alamat Email
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@sekolah.sch.id"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="login-password"
                  className="block text-sm font-medium text-slate-700"
                >
                  Kata Sandi
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setResetEmail(email);
                    setResetMessage(null);
                    setResetModalOpen(true);
                  }}
                  className="text-xs font-semibold text-[#1D4ED8] hover:underline"
                >
                  Lupa kata sandi?
                </button>
              </div>
              <div className="relative mt-1.5">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-lg border border-slate-300 py-2.5 pl-10 pr-11 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#143058] disabled:opacity-50"
            >
              <span>{submitting ? 'Memverifikasi...' : 'Masuk dengan Email'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="my-6 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200" />
            <span className="text-xs text-slate-400">atau autentikasi Google</span>
            <div className="h-px flex-1 bg-slate-200" />
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={handleGoogleLogin}
            className="inline-flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span>Masuk dengan Akun Google</span>
          </button>

          <p className="mt-6 text-xs leading-relaxed text-slate-500">
            Inisialisasi awal administrator pertama menggunakan akun Google terverifikasi{' '}
            <span className="font-mono text-slate-700">{BOOTSTRAP_ADMIN_EMAIL}</span>. Setelah
            aktivasi awal selesai, seluruh akun pengguna dikelola oleh Administrator.
          </p>
        </div>
      </div>

      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Kata Sandi"
        subtitle="Tautan atur ulang kata sandi akan dikirim ke email terdaftar Anda."
        size="md"
      >
        <form onSubmit={handlePasswordReset} className="space-y-4">
          {resetMessage && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              {resetMessage}
            </div>
          )}
          <div>
            <label htmlFor="reset-email" className="block text-sm font-medium text-slate-700">
              Alamat Email Terdaftar
            </label>
            <input
              id="reset-email"
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="nama@sekolah.sch.id"
              className="mt-1.5 w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-[#1D4ED8] focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={resetSubmitting}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#143058] disabled:opacity-50"
            >
              <KeyRound className="h-4 w-4" />
              {resetSubmitting ? 'Mengirim...' : 'Kirim Tautan Reset'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
