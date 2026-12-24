import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Award,
  Crown,
  LogOut,
  Printer,
  RefreshCw,
  RotateCw,
  SearchCheck,
  Trophy,
} from 'lucide-react';
import { SCHOOL_INFO, SEED_SORTED_TOTALS } from '../data/dkhtkaStudents';
import {
  fetchStudentByNisn,
  getSchoolMeta,
  verifyAndLinkStudentClaim,
} from '../lib/firestoreService';
import {
  computePersonalRankFromTotals,
  computeTotalScore,
  formatScore,
  type SchoolMeta,
  type StudentRecord,
  type UserProfile,
} from '../types/tka';
import { PredikatLabel } from './PredikatLabel';
import { SchoolCrest } from './SchoolCrest';
import { Top10Confetti } from './Top10Confetti';

interface StudentPortalProps {
  profile: UserProfile;
  initialPrefill?: { nisn: string; nomorPeserta: string } | null;
  onProfileUpdated: (profile: UserProfile) => void;
  onLogout: () => Promise<void>;
}

export function StudentPortal({
  profile,
  initialPrefill,
  onProfileUpdated,
  onLogout,
}: StudentPortalProps) {
  const [nisn, setNisn] = useState(initialPrefill?.nisn || '');
  const [nomorPeserta, setNomorPeserta] = useState(initialPrefill?.nomorPeserta || '');
  const [student, setStudent] = useState<StudentRecord | null>(null);
  const [meta, setMeta] = useState<SchoolMeta | null>(null);
  const [loading, setLoading] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [rankBurstKey, setRankBurstKey] = useState(1);

  useEffect(() => {
    let active = true;
    async function load() {
      setInitialLoading(true);
      try {
        const metaData = await getSchoolMeta();
        if (!active) return;
        setMeta(metaData);

        if (profile.linkedNisn) {
          const rec = await fetchStudentByNisn(profile.linkedNisn);
          if (!active) return;
          setStudent(rec);
        } else if (initialPrefill?.nisn && initialPrefill?.nomorPeserta && metaData) {
          setLoading(true);
          const result = await verifyAndLinkStudentClaim(
            profile.uid,
            initialPrefill.nisn,
            initialPrefill.nomorPeserta
          );
          if (!active) return;
          if (result.claim) {
            setStudent(result.claim);
            onProfileUpdated({
              ...profile,
              linkedNisn: result.claim.nisn,
              linkedClaimKey: result.claim.claimKey,
            });
          } else {
            setError(
              'Kombinasi NISN dan Nomor Peserta tidak ditemukan. Periksa kembali penulisan pada kartu peserta Anda.'
            );
          }
          setLoading(false);
        }
      } catch (err) {
        if (!active) return;
        setError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat data nilai dari database.'
        );
      } finally {
        if (active) setInitialLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, [profile.uid, profile.linkedNisn]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const cleanNisn = nisn.trim();
    const cleanNoPes = nomorPeserta.trim().toUpperCase();

    if (cleanNisn.length < 8 || cleanNisn.length > 12) {
      setError('NISN harus berisi 8 hingga 12 digit angka.');
      return;
    }
    if (cleanNoPes.length < 10) {
      setError('Masukkan Nomor Peserta TKA yang lengkap (contoh: T3-26-05-07-0005-0001-8).');
      return;
    }

    setLoading(true);
    try {
      const result = await verifyAndLinkStudentClaim(profile.uid, cleanNisn, cleanNoPes);
      if (result.notFound || !result.claim) {
        setError(
          meta && meta.totalPeserta > 0
            ? 'Data tidak ditemukan. Pastikan NISN dan Nomor Peserta sesuai dokumen DKHTKA resmi.'
            : 'Database nilai belum disinkronkan oleh Admin sekolah. Silakan coba beberapa saat lagi.'
        );
      } else {
        setStudent(result.claim);
        onProfileUpdated({
          ...profile,
          linkedNisn: result.claim.nisn,
          linkedClaimKey: result.claim.claimKey,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi data siswa.');
    } finally {
      setLoading(false);
    }
  };

  const chartData = student
    ? [
        {
          mapel: 'B. Indonesia',
          NilaiAnda: student.bahasaIndonesia,
          RataSekolah: meta?.avgBahasaIndonesia ?? 0,
        },
        {
          mapel: 'B. Inggris',
          NilaiAnda: student.bahasaInggris,
          RataSekolah: meta?.avgBahasaInggris ?? 0,
        },
        {
          mapel: 'Matematika',
          NilaiAnda: student.matematika,
          RataSekolah: meta?.avgMatematika ?? 0,
        },
        {
          mapel: 'Pilihan 1',
          NilaiAnda: student.pilihan1Nilai,
          RataSekolah: meta?.avgPilihanMapel?.[student.pilihan1Mapel] ?? meta?.avgKeseluruhan ?? 0,
        },
        {
          mapel: 'Pilihan 2',
          NilaiAnda: student.pilihan2Nilai,
          RataSekolah: meta?.avgPilihanMapel?.[student.pilihan2Mapel] ?? meta?.avgKeseluruhan ?? 0,
        },
      ]
    : [];

  const totalsPool =
    meta?.sortedTotals && meta.sortedTotals.length > 0
      ? meta.sortedTotals
      : SEED_SORTED_TOTALS;

  const rankResult = student
    ? computePersonalRankFromTotals(student, totalsPool)
    : null;

  const totalNilai = student ? computeTotalScore(student) : 0;

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex flex-col">
      {/* Top Bar Contract: 3 zones */}
      <header className="no-print bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <SchoolCrest className="w-8 h-8 shrink-0" />
            <span className="text-base font-bold tracking-tight text-[#0F2744] whitespace-nowrap truncate">
              DKHTKA 2026
            </span>
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-slate-500 min-w-0">
            <span className="truncate">{profile.email}</span>
            <span aria-hidden="true">·</span>
            <span className="font-medium text-[#0F2744] whitespace-nowrap">Siswa</span>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {initialLoading ? (
          <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
            <RefreshCw className="w-5 h-5 animate-spin text-[#0F2744] mx-auto mb-3" />
            <p className="text-sm text-slate-600">Memuat data akun siswa...</p>
          </div>
        ) : !student ? (
          <div className="max-w-xl mx-auto">
            <div className="mb-6">
              <p className="text-xs font-medium text-[#1E3A5F]">
                Verifikasi Identitas Peserta
              </p>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-1">
                Cek Hasil TKA 2026 Anda
              </h1>
              <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                Masukkan NISN dan Nomor Peserta sesuai kartu peserta Tes Kemampuan
                Akademik SMA Negeri 2 Pasuruan. Setelah terverifikasi, akun Google Anda
                akan tertaut ke data tersebut.
              </p>
            </div>

            {meta && meta.totalPeserta === 0 && (
              <div className="mb-5 p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
                Admin sekolah belum menyinkronkan data nilai DKHTKA 2026 ke database.
                Silakan hubungi panitia TKA sekolah.
              </div>
            )}

            {!meta && (
              <div className="mb-5 p-4 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
                Data nilai TKA 2026 sedang menunggu proses sinkronisasi oleh Admin sekolah.
                Setelah Admin menyelesaikan sinkronisasi, Anda dapat langsung mengecek nilai di sini.
              </div>
            )}

            <form
              onSubmit={handleVerify}
              className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 space-y-5"
            >
              <div>
                <label
                  htmlFor="verify-nisn"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  NISN (Nomor Induk Siswa Nasional)
                </label>
                <input
                  id="verify-nisn"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={12}
                  placeholder="Contoh: 0097890979"
                  value={nisn}
                  onChange={(e) => setNisn(e.target.value.replace(/[^0-9]/g, ''))}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="verify-nopes"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Nomor Peserta TKA 2026
                </label>
                <input
                  id="verify-nopes"
                  type="text"
                  required
                  maxLength={32}
                  placeholder="Contoh: T3-26-05-07-0005-0001-8"
                  value={nomorPeserta}
                  onChange={(e) => setNomorPeserta(e.target.value.toUpperCase())}
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[#0F2744] focus:outline-none"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800 leading-relaxed"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0F2744] hover:bg-[#1E3A5F] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                <SearchCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{loading ? 'Memverifikasi...' : 'Verifikasi & Tampilkan Nilai'}</span>
              </button>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Action Header */}
            <div className="no-print flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-medium text-[#1E3A5F]">
                  Kartu Hasil Resmi · No. Urut {student.noUrut}
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 mt-0.5">
                  {student.nama}
                </h1>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0F2744] hover:bg-[#1E3A5F] text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Cetak Transkrip</span>
              </button>
            </div>

            {/* Special Rank & Total Score Check Panel */}
            {rankResult && (
              <section
                key={`student-rank-${rankBurstKey}`}
                className={`no-print relative overflow-hidden rounded-2xl p-6 sm:p-7 border ${
                  rankResult.isTop10
                    ? 'rank-sheen rank-sheen-dark bg-gradient-to-br from-[#0A192F] via-[#0F2744] to-[#1A3F6E] text-white border-amber-300/60'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                {rankResult.isTop10 && <Top10Confetti burstKey={rankBurstKey} count={30} />}

                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="flex items-start gap-4">
                    <div
                      className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
                        rankResult.isTop10
                          ? 'bg-amber-400/20 border border-amber-300/50 text-amber-300'
                          : 'bg-[#E6EDF5] text-[#0F2744]'
                      }`}
                    >
                      {rankResult.rank === 1 ? (
                        <Crown className="w-6 h-6 animate-crown-pulse" />
                      ) : rankResult.rank <= 3 ? (
                        <Trophy className="w-6 h-6 animate-trophy-float" />
                      ) : (
                        <Award className="w-6 h-6" />
                      )}
                    </div>
                    <div className="animate-rank-slide">
                      <p
                        className={`text-xs font-medium ${
                          rankResult.isTop10 ? 'text-amber-300' : 'text-[#1E3A5F]'
                        }`}
                      >
                        {rankResult.isTop10
                          ? 'Selamat! Anda Masuk 10 Peringkat Tertinggi'
                          : 'Hasil Cek Peringkat · Total 5 Mata Pelajaran'}
                      </p>
                      <div className="flex items-baseline gap-2.5 mt-1">
                        <span
                          className={`text-3xl sm:text-4xl font-mono font-bold tabular-nums ${
                            rankResult.isTop10 ? 'text-white' : 'text-[#0F2744]'
                          }`}
                        >
                          #{rankResult.rank}
                        </span>
                        <span
                          className={`text-sm ${
                            rankResult.isTop10 ? 'text-slate-300' : 'text-slate-600'
                          }`}
                        >
                          dari {rankResult.totalPeserta} peserta · Top {rankResult.percentileTop.toFixed(1)}%
                        </span>
                      </div>
                      <p
                        className={`text-xs mt-1.5 leading-relaxed ${
                          rankResult.isTop10 ? 'text-slate-300' : 'text-slate-600'
                        }`}
                      >
                        {rankResult.rank === 1
                          ? 'Pencapaian tertinggi angkatan SMA Negeri 2 Pasuruan Tahun 2026.'
                          : rankResult.isTop10
                            ? `Selisih ${formatScore(rankResult.gapFromFirst)} poin dari peringkat pertama.`
                            : `Berjarak ${formatScore(rankResult.gapToTop10)} poin dari ambang 10 besar (${formatScore(rankResult.top10Total)}).`}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:flex sm:items-center gap-5 shrink-0">
                    <div>
                      <p className={`text-xs ${rankResult.isTop10 ? 'text-slate-300' : 'text-slate-500'}`}>
                        Total 5 Mapel
                      </p>
                      <p
                        className={`text-xl font-mono font-bold tabular-nums mt-0.5 ${
                          rankResult.isTop10 ? 'text-amber-300' : 'text-[#0F2744]'
                        }`}
                      >
                        {formatScore(rankResult.totalNilai)}
                      </p>
                    </div>
                    <div>
                      <p className={`text-xs ${rankResult.isTop10 ? 'text-slate-300' : 'text-slate-500'}`}>
                        Rata-rata
                      </p>
                      <p
                        className={`text-xl font-mono font-bold tabular-nums mt-0.5 ${
                          rankResult.isTop10 ? 'text-white' : 'text-[#0F2744]'
                        }`}
                      >
                        {formatScore(rankResult.rataRata)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setRankBurstKey((k) => k + 1)}
                      className={`col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                        rankResult.isTop10
                          ? 'bg-white/15 hover:bg-white/25 text-white border border-white/20'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                      }`}
                    >
                      <RotateCw className="w-3.5 h-3.5" />
                      <span>{rankResult.isTop10 ? 'Putar Animasi' : 'Cek Ulang'}</span>
                    </button>
                  </div>
                </div>

                {/* Progress bar toward Top 10 / Rank #1 */}
                <div className="relative z-10 mt-5 pt-4 border-t border-current/10">
                  <div className={`flex items-center justify-between text-[11px] mb-1.5 font-mono tabular-nums ${rankResult.isTop10 ? 'text-slate-300' : 'text-slate-500'}`}>
                    <span>Skor Anda: {formatScore(rankResult.totalNilai)}</span>
                    <span>
                      Rata-rata Sekolah: {formatScore(rankResult.avgSchoolTotal)} · Peringkat #1: {formatScore(rankResult.top1Total)}
                    </span>
                  </div>
                  <div className={`h-2 w-full rounded-full overflow-hidden ${rankResult.isTop10 ? 'bg-white/15' : 'bg-slate-100'}`}>
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        rankResult.isTop10 ? 'bg-amber-400' : 'bg-[#0F2744]'
                      }`}
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(4, (rankResult.totalNilai / Math.max(rankResult.top1Total, 1)) * 100)
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </section>
            )}

            {/* Official Printable Transcript Card */}
            <article className="print-card bg-white border border-slate-200 rounded-xl p-6 sm:p-8">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
                <div className="flex items-center gap-4">
                  <SchoolCrest className="w-12 h-12 shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-slate-500">
                      Kementerian Pendidikan Dasar dan Menengah
                    </p>
                    <h2 className="text-lg font-bold text-[#0F2744]">
                      {SCHOOL_INFO.namaSekolah}
                    </h2>
                    <p className="text-xs text-slate-600">
                      NPSN {SCHOOL_INFO.npsn} · {SCHOOL_INFO.kotaKabupaten} · {SCHOOL_INFO.provinsi}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-6 sm:text-right">
                  <div>
                    <p className="text-xs text-slate-500">Total 5 Mapel</p>
                    <p className="text-2xl font-mono font-semibold tabular-nums text-[#0F2744] mt-0.5">
                      {formatScore(totalNilai)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">Rata-rata</p>
                    <p className="text-2xl font-mono font-semibold tabular-nums text-[#0F2744] mt-0.5">
                      {formatScore(student.rataRata)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Identity Grid */}
              <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 py-6 border-b border-slate-200 text-sm">
                <div>
                  <dt className="text-xs text-slate-500">Nama Peserta</dt>
                  <dd className="font-semibold text-slate-900 mt-1">{student.nama}</dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Nomor Peserta</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900 mt-1">
                    {student.nomorPeserta}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">NISN</dt>
                  <dd className="font-mono tabular-nums font-medium text-slate-900 mt-1">
                    {student.nisn}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-slate-500">Tempat, Tanggal Lahir</dt>
                  <dd className="text-slate-900 mt-1">{student.ttl}</dd>
                </div>
              </dl>

              {/* Score Breakdown Table */}
              <div className="pt-6">
                <h3 className="text-sm font-semibold text-slate-900 mb-3">
                  Rincian Nilai Tes Kemampuan Akademik 2026
                </h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-200 text-left text-xs text-slate-500 font-medium">
                        <th className="py-2.5 pr-4">Kelompok</th>
                        <th className="py-2.5 pr-4">Mata Pelajaran</th>
                        <th className="py-2.5 px-4 text-right">Nilai Anda</th>
                        {meta && <th className="py-2.5 px-4 text-right">Rata-rata Sekolah</th>}
                        <th className="py-2.5 pl-4 text-right">Predikat</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-3 pr-4 text-slate-500">Wajib</td>
                        <td className="py-3 pr-4 font-medium text-slate-900">Bahasa Indonesia</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatScore(student.bahasaIndonesia)}
                        </td>
                        {meta && (
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                            {formatScore(meta.avgBahasaIndonesia)}
                          </td>
                        )}
                        <td className="py-3 pl-4 text-right">
                          <PredikatLabel predikat={student.bahasaIndonesiaPredikat} />
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 text-slate-500">Wajib</td>
                        <td className="py-3 pr-4 font-medium text-slate-900">Bahasa Inggris</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatScore(student.bahasaInggris)}
                        </td>
                        {meta && (
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                            {formatScore(meta.avgBahasaInggris)}
                          </td>
                        )}
                        <td className="py-3 pl-4 text-right">
                          <PredikatLabel predikat={student.bahasaInggrisPredikat} />
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 text-slate-500">Wajib</td>
                        <td className="py-3 pr-4 font-medium text-slate-900">Matematika</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatScore(student.matematika)}
                        </td>
                        {meta && (
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                            {formatScore(meta.avgMatematika)}
                          </td>
                        )}
                        <td className="py-3 pl-4 text-right">
                          <PredikatLabel predikat={student.matematikaPredikat} />
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 text-slate-500">Pilihan 1</td>
                        <td className="py-3 pr-4 font-medium text-slate-900">{student.pilihan1Mapel}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatScore(student.pilihan1Nilai)}
                        </td>
                        {meta && (
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                            {formatScore(meta.avgPilihanMapel?.[student.pilihan1Mapel] ?? meta.avgKeseluruhan)}
                          </td>
                        )}
                        <td className="py-3 pl-4 text-right">
                          <PredikatLabel predikat={student.pilihan1Predikat} />
                        </td>
                      </tr>
                      <tr>
                        <td className="py-3 pr-4 text-slate-500">Pilihan 2</td>
                        <td className="py-3 pr-4 font-medium text-slate-900">{student.pilihan2Mapel}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                          {formatScore(student.pilihan2Nilai)}
                        </td>
                        {meta && (
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-500">
                            {formatScore(meta.avgPilihanMapel?.[student.pilihan2Mapel] ?? meta.avgKeseluruhan)}
                          </td>
                        )}
                        <td className="py-3 pl-4 text-right">
                          <PredikatLabel predikat={student.pilihan2Predikat} />
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Print-only signature footer */}
              <div className="hidden print-only mt-10 pt-6 border-t border-slate-200 flex justify-between text-xs text-slate-700">
                <div>
                  <p>Sumber: {SCHOOL_INFO.sourceUrl}</p>
                  <p>Dicetak: {SCHOOL_INFO.printedAt}</p>
                </div>
                <div className="text-right">
                  <p>Kepala Satuan Pendidikan,</p>
                  <p className="font-semibold mt-12">{SCHOOL_INFO.kepalaSekolah}</p>
                  <p className="font-mono">NIP {SCHOOL_INFO.nipKepalaSekolah}</p>
                </div>
              </div>
            </article>

            {/* Comparison Chart */}
            {meta && (
              <section className="no-print bg-white border border-slate-200 rounded-xl p-6">
                <div className="mb-4">
                  <h3 className="text-base font-semibold text-slate-900">
                    Perbandingan dengan Rata-rata Sekolah
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Perbandingan capaian Anda terhadap rata-rata {meta.totalPeserta} peserta SMA Negeri 2 Pasuruan.
                  </p>
                </div>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                      <XAxis dataKey="mapel" tick={{ fontSize: 12, fill: '#475569' }} />
                      <YAxis domain={[0, 850]} tick={{ fontSize: 11, fill: '#64748B' }} />
                      <Tooltip
                        formatter={(value: unknown, name: unknown) => [
                          typeof value === 'number' ? value.toFixed(2) : String(value),
                          name === 'NilaiAnda' ? 'Nilai Anda' : 'Rata-rata Sekolah',
                        ]}
                        contentStyle={{
                          borderRadius: '8px',
                          border: '1px solid #CBD5E1',
                          fontSize: '12px',
                        }}
                      />
                      <Legend
                        formatter={(val) =>
                          val === 'NilaiAnda' ? 'Nilai Anda' : 'Rata-rata Sekolah'
                        }
                        wrapperStyle={{ fontSize: '12px' }}
                      />
                      <Bar dataKey="NilaiAnda" fill="#0F2744" radius={[4, 4, 0, 0]} maxBarSize={44} />
                      <Bar dataKey="RataSekolah" fill="#94A3B8" radius={[4, 4, 0, 0]} maxBarSize={44} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            <p className="no-print text-xs text-slate-500">
              Jika terdapat ketidaksesuaian data identitas atau nilai, silakan hubungi
              Admin sekolah dengan membawa kartu peserta TKA 2026.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
