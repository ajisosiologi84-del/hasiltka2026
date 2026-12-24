import { useEffect, useState } from 'react';
import { GraduationCap, KeyRound, LogIn, ShieldCheck, Users } from 'lucide-react';
import { SCHOOL_INFO } from '../data/dkhtkaStudents';
import type { UserProfile, UserRole } from '../types/tka';
import { SchoolCrest } from './SchoolCrest';

interface GuruAuthStatus {
  configured: boolean;
  source: 'env' | 'claimed' | 'unconfigured';
  username: string;
}

interface LoginViewProps {
  onGoogleLogin: (selectedRole: UserRole, prefillNisn?: string, prefillNoPes?: string) => Promise<void>;
  onSharedGuruLogin: (token: string, profile: UserProfile) => void;
  isLoading: boolean;
  errorMessage: string | null;
}

const ROLE_OPTIONS: Array<{
  role: UserRole;
  label: string;
  Icon: typeof GraduationCap;
  title: string;
  description: string;
  note: string;
}> = [
  {
    role: 'siswa',
    label: 'Siswa',
    Icon: GraduationCap,
    title: 'Cek Nilai Mandiri Siswa',
    description:
      'Masuk dengan akun Google Anda, lalu verifikasi menggunakan NISN dan Nomor Peserta TKA 2026 untuk membuka transkrip nilai pribadi dan cek peringkat.',
    note: 'Setiap siswa hanya dapat mengakses nilai miliknya sendiri yang telah terverifikasi.',
  },
  {
    role: 'guru',
    label: 'Guru',
    Icon: Users,
    title: 'Akun Guru Bersama (Tanpa Email)',
    description:
      'Gunakan satu username dan kode akses khusus Guru untuk langsung melihat seluruh 344 nilai peserta, analitik angkatan, dan peringkat Top 10.',
    note: 'Guru juga tetap dapat masuk dengan email Google jika sudah didaftarkan Admin.',
  },
  {
    role: 'admin',
    label: 'Admin',
    Icon: ShieldCheck,
    title: 'Panel Pengelolaan Admin',
    description:
      'Masuk dengan akun Google Administrator untuk menyinkronkan data DKHTKA, menambah atau mengedit nilai peserta, serta mengelola daftar akses.',
    note: 'Seluruh perubahan data dan hak akses tercatat dalam log aktivitas administrator.',
  },
];

export function LoginView({
  onGoogleLogin,
  onSharedGuruLogin,
  isLoading,
  errorMessage,
}: LoginViewProps) {
  const [selectedRole, setSelectedRole] = useState<UserRole>('siswa');
  const [nisn, setNisn] = useState('');
  const [nomorPeserta, setNomorPeserta] = useState('');

  // Shared Guru account state
  const [guruStatus, setGuruStatus] = useState<GuruAuthStatus | null>(null);
  const [guruUsername, setGuruUsername] = useState('guru');
  const [guruPasscode, setGuruPasscode] = useState('');
  const [guruConfirmPass, setGuruConfirmPass] = useState('');
  const [guruBusy, setGuruBusy] = useState(false);
  const [guruError, setGuruError] = useState<string | null>(null);

  useEffect(() => {
    if (selectedRole !== 'guru') return;
    let active = true;
    fetch('/api/guru/status')
      .then((r) => r.json())
      .then((data: GuruAuthStatus) => {
        if (!active) return;
        setGuruStatus(data);
        if (data.username) {
          setGuruUsername(data.username);
        }
      })
      .catch(() => {
        if (!active) return;
        setGuruError('Gagal menghubungi server autentikasi Guru.');
      });
    return () => {
      active = false;
    };
  }, [selectedRole]);

  const activeInfo = ROLE_OPTIONS.find((item) => item.role === selectedRole) ?? ROLE_OPTIONS[0];

  const handleGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedRole === 'siswa') {
      await onGoogleLogin('siswa', nisn.trim(), nomorPeserta.trim().toUpperCase());
    } else {
      await onGoogleLogin(selectedRole);
    }
  };

  const handleGuruFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuruError(null);

    const isSetup = guruStatus && !guruStatus.configured;
    if (isSetup) {
      if (guruPasscode.trim().length < 6) {
        setGuruError('Kode akses / password Guru minimal 6 karakter.');
        return;
      }
      if (guruPasscode !== guruConfirmPass) {
        setGuruError('Konfirmasi kode akses tidak cocok.');
        return;
      }
    }

    setGuruBusy(true);
    try {
      const endpoint = isSetup ? '/api/guru/setup' : '/api/guru/login';
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: guruUsername.trim().toLowerCase(),
          passcode: guruPasscode.trim(),
        }),
      });
      const json = (await resp.json()) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!resp.ok || !json.token || !json.user) {
        setGuruError(json.error || 'Gagal masuk ke akun Guru bersama.');
        return;
      }
      setGuruPasscode('');
      setGuruConfirmPass('');
      onSharedGuruLogin(json.token, json.user);
    } catch {
      setGuruError('Terjadi kendala koneksi saat memverifikasi akun Guru.');
    } finally {
      setGuruBusy(false);
    }
  };

  return (
    <div className="min-h-screen grid lg:grid-cols-12 bg-[#F6F8FB]">
      {/* Left Institutional Panel */}
      <aside className="lg:col-span-5 bg-[#0F2744] text-white px-8 py-10 lg:px-14 lg:py-14 flex flex-col justify-between">
        <div>
          <div className="flex items-center gap-3.5 mb-12">
            <SchoolCrest className="w-11 h-11 shrink-0" variant="white" />
            <div className="min-w-0">
              <p className="text-base font-semibold tracking-tight leading-tight text-white">
                SMA Negeri 2 Pasuruan
              </p>
              <p className="text-xs text-slate-300 mt-0.5">
                NPSN {SCHOOL_INFO.npsn} · Kota Pasuruan
              </p>
            </div>
          </div>

          <h1
            className="text-3xl lg:text-4xl font-bold tracking-tight leading-[1.18] text-white max-w-md"
            style={{ textWrap: 'balance' }}
          >
            Database Nilai TKA Tahun 2026
          </h1>
          <p className="text-[15px] text-slate-300 leading-relaxed mt-5 max-w-md">
            Portal resmi pemeriksaan dan rekapitulasi Daftar Kolektif Hasil Tes
            Kemampuan Akademik (DKHTKA) bagi Siswa, Guru, dan Admin satuan pendidikan.
          </p>

          <dl className="mt-10 pt-8 border-t border-white/15 grid grid-cols-2 gap-x-6 gap-y-5 text-sm">
            <div>
              <dt className="text-xs text-slate-400">Provinsi</dt>
              <dd className="font-medium text-white mt-0.5">Jawa Timur</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Peserta Terdaftar</dt>
              <dd className="font-mono font-medium tabular-nums text-white mt-0.5">
                344 Siswa
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Mata Pelajaran</dt>
              <dd className="font-medium text-white mt-0.5">3 Wajib · 13 Pilihan</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-400">Sumber Resmi</dt>
              <dd className="font-medium text-white mt-0.5">DKHTKA Kemendikdasmen</dd>
            </div>
          </dl>
        </div>

        <div className="mt-12 pt-6 border-t border-white/15 text-xs text-slate-300 space-y-1">
          <p className="font-medium text-white">{SCHOOL_INFO.kepalaSekolah}</p>
          <p className="font-mono tabular-nums text-slate-400">
            NIP {SCHOOL_INFO.nipKepalaSekolah}
          </p>
        </div>
      </aside>

      {/* Right Login Card Panel */}
      <main className="lg:col-span-7 flex items-center justify-center px-6 py-12 lg:px-16">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="text-xs font-medium text-[#1E3A5F] tracking-wide">
              Sistem Informasi Hasil TKA
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 mt-1.5">
              Masuk ke Portal Nilai
            </h2>
            <p className="text-sm text-slate-600 mt-1.5">
              Pilih peran akses Anda sesuai ketentuan login sekolah.
            </p>
          </div>

          {/* Interactive Role Selector Tabs */}
          <div
            role="tablist"
            aria-label="Pilih peran login"
            className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-lg mb-6"
          >
            {ROLE_OPTIONS.map(({ role, label, Icon }) => {
              const active = selectedRole === role;
              return (
                <button
                  key={role}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedRole(role);
                    setGuruError(null);
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-white text-[#0F2744] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {selectedRole === 'guru' ? (
            <form
              onSubmit={handleGuruFormSubmit}
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 space-y-5"
            >
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {guruStatus && !guruStatus.configured
                    ? 'Atur Akun Guru Bersama (Pertama Kali)'
                    : activeInfo.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-1.5">
                  {guruStatus && !guruStatus.configured
                    ? 'Buat 1 username dan kode akses khusus Guru agar semua guru dapat masuk tanpa email. Setelah dibuat, form ini terkunci otomatis.'
                    : activeInfo.description}
                </p>
              </div>

              <div className="space-y-4 pt-1">
                <div>
                  <label
                    htmlFor="guru-username"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    Username Guru
                  </label>
                  <input
                    id="guru-username"
                    type="text"
                    required
                    autoComplete="username"
                    maxLength={40}
                    placeholder="Contoh: guru"
                    value={guruUsername}
                    onChange={(e) => setGuruUsername(e.target.value.toLowerCase())}
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none"
                  />
                </div>
                <div>
                  <label
                    htmlFor="guru-passcode"
                    className="block text-xs font-medium text-slate-700 mb-1.5"
                  >
                    {guruStatus && !guruStatus.configured
                      ? 'Buat Kode Akses / Password (min. 6 karakter)'
                      : 'Kode Akses / Password Guru'}
                  </label>
                  <input
                    id="guru-passcode"
                    type="password"
                    required
                    autoComplete={
                      guruStatus && !guruStatus.configured ? 'new-password' : 'current-password'
                    }
                    maxLength={80}
                    placeholder="Masukkan kode akses Guru"
                    value={guruPasscode}
                    onChange={(e) => setGuruPasscode(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none"
                  />
                </div>
                {guruStatus && !guruStatus.configured && (
                  <div>
                    <label
                      htmlFor="guru-confirm"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Ulangi Kode Akses
                    </label>
                    <input
                      id="guru-confirm"
                      type="password"
                      required
                      autoComplete="new-password"
                      maxLength={80}
                      placeholder="Ulangi kode akses Guru"
                      value={guruConfirmPass}
                      onChange={(e) => setGuruConfirmPass(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {(guruError || errorMessage) && (
                <div
                  role="alert"
                  className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 leading-relaxed"
                >
                  {guruError || errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={guruBusy || !guruStatus}
                className="w-full flex items-center justify-center gap-2.5 py-3 px-4 bg-[#0F2744] hover:bg-[#1E3A5F] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {guruBusy
                    ? 'Memverifikasi...'
                    : guruStatus && !guruStatus.configured
                      ? 'Simpan & Masuk sebagai Guru'
                      : 'Masuk sebagai Guru'}
                </span>
              </button>

              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <button
                  type="button"
                  disabled={isLoading}
                  onClick={() => onGoogleLogin('guru')}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-800 text-xs font-medium rounded-lg transition-colors whitespace-nowrap"
                >
                  <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Atau Masuk dengan Google (Email Guru Terdaftar)</span>
                </button>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {activeInfo.note}
                </p>
              </div>
            </form>
          ) : (
            <form
              onSubmit={handleGoogleSubmit}
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 space-y-5"
            >
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {activeInfo.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mt-1.5">
                  {activeInfo.description}
                </p>
              </div>

              {selectedRole === 'siswa' && (
                <div className="space-y-4 pt-1">
                  <div>
                    <label
                      htmlFor="login-nisn"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      NISN{' '}
                      <span className="text-slate-400 font-normal">
                        (opsional, dapat diisi setelah masuk)
                      </span>
                    </label>
                    <input
                      id="login-nisn"
                      type="text"
                      inputMode="numeric"
                      maxLength={12}
                      placeholder="Contoh: 0097890979"
                      value={nisn}
                      onChange={(e) => setNisn(e.target.value.replace(/[^0-9]/g, ''))}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="login-nopes"
                      className="block text-xs font-medium text-slate-700 mb-1.5"
                    >
                      Nomor Peserta TKA
                    </label>
                    <input
                      id="login-nopes"
                      type="text"
                      maxLength={32}
                      placeholder="Contoh: T3-26-05-07-0005-0001-8"
                      value={nomorPeserta}
                      onChange={(e) => setNomorPeserta(e.target.value.toUpperCase())}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {errorMessage && (
                <div
                  role="alert"
                  className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 leading-relaxed"
                >
                  {errorMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="w-full flex items-center justify-center gap-2.5 py-3 px-4 bg-[#0F2744] hover:bg-[#1E3A5F] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors whitespace-nowrap"
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{isLoading ? 'Memproses Login...' : 'Masuk dengan Google'}</span>
              </button>

              <p className="text-xs text-slate-500 leading-relaxed pt-1 border-t border-slate-100">
                {activeInfo.note}
              </p>
            </form>
          )}

          <p className="text-xs text-slate-500 mt-6">
            Dicetak dari {SCHOOL_INFO.sourceUrl} · {SCHOOL_INFO.printedAt}
          </p>
        </div>
      </main>
    </div>
  );
}
