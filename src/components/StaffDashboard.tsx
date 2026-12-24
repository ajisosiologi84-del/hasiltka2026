import { useEffect, useMemo, useState } from 'react';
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
  ArrowUpDown,
  BarChart3,
  ChevronLeft,
  ChevronRight,
  Database,
  Download,
  ExternalLink,
  FileText,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Table2,
  Trophy,
  X,
} from 'lucide-react';
import { SCHOOL_INFO, SEED_STUDENTS } from '../data/dkhtkaStudents';
import {
  deleteStudentRecord,
  fetchAllStudents,
  getSchoolMeta,
  saveStudentRecord,
  syncAllSeedStudentsToFirestore,
} from '../lib/firestoreService';
import {
  ELECTIVE_SUBJECTS,
  PDF_DOCUMENT_URL,
  computeRankedStudents,
  computeTotalScore,
  exportStudentsToCsv,
  formatScore,
  round2,
  type Predikat,
  type SchoolMeta,
  type StudentRecord,
  type UserProfile,
} from '../types/tka';
import { AdminPanel } from './AdminPanel';
import { PredikatLabel } from './PredikatLabel';
import { RankingBoard } from './RankingBoard';
import { SchoolCrest } from './SchoolCrest';
import { StudentDetailModal } from './StudentDetailModal';
import { StudentFormModal } from './StudentFormModal';

type TabKey = 'ringkasan' | 'peringkat' | 'nilai' | 'pdf' | 'admin';
type SortKey =
  | 'noUrut'
  | 'nama'
  | 'bahasaIndonesia'
  | 'bahasaInggris'
  | 'matematika'
  | 'pilihan1Nilai'
  | 'pilihan2Nilai'
  | 'rataRata';

interface StaffDashboardProps {
  profile: UserProfile;
  sharedGuruToken?: string | null;
  onLogout: () => Promise<void>;
}

const PAGE_SIZE = 25;

export function StaffDashboard({
  profile,
  sharedGuruToken,
  onLogout,
}: StaffDashboardProps) {
  const isAdmin = profile.role === 'admin' && !sharedGuruToken;
  const [activeTab, setActiveTab] = useState<TabKey>('ringkasan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [meta, setMeta] = useState<SchoolMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [isSyncing, setIsSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState<{ done: number; total: number } | null>(null);

  // Filter & Sort state
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedMapel, setSelectedMapel] = useState('Semua');
  const [selectedPredikat, setSelectedPredikat] = useState<'Semua' | Predikat>('Semua');
  const [sortKey, setSortKey] = useState<SortKey>('noUrut');
  const [sortAsc, setSortAsc] = useState(true);
  const [page, setPage] = useState(1);

  // Modals
  const [selectedStudent, setSelectedStudent] = useState<StudentRecord | null>(null);
  const [formModalState, setFormModalState] = useState<{
    open: boolean;
    student: StudentRecord | null;
  }>({ open: false, student: null });
  const [deleteCandidate, setDeleteCandidate] = useState<StudentRecord | null>(null);
  const [bannerMsg, setBannerMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (sharedGuruToken) {
        const resp = await fetch('/api/guru/data', {
          headers: { Authorization: `Bearer ${sharedGuruToken}` },
        });
        const json = (await resp.json()) as {
          students?: StudentRecord[];
          meta?: SchoolMeta;
          error?: string;
        };
        if (!resp.ok || !json.students) {
          throw new Error(json.error || 'Sesi akun Guru tidak valid. Silakan masuk ulang.');
        }
        setMeta(json.meta ?? null);
        setStudents(json.students);
      } else {
        const [metaData, rows] = await Promise.all([getSchoolMeta(), fetchAllStudents()]);
        setMeta(metaData);
        setStudents(rows);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal mengambil data nilai dari database.'
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSyncSeedData = async () => {
    if (!isAdmin) return;
    setIsSyncing(true);
    setBannerMsg(null);
    setSyncProgress({ done: 0, total: SEED_STUDENTS.length });
    try {
      const updatedMeta = await syncAllSeedStudentsToFirestore(profile, (done, total) => {
        setSyncProgress({ done, total });
      });
      setMeta(updatedMeta);
      const rows = await fetchAllStudents();
      setStudents(rows);
      setBannerMsg({
        type: 'ok',
        text: `Berhasil menyinkronkan ${rows.length} data peserta DKHTKA 2026 ke database.`,
      });
    } catch (err) {
      setBannerMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menyinkronkan data ke Firestore.',
      });
    } finally {
      setIsSyncing(false);
      setSyncProgress(null);
    }
  };

  const handleSaveStudent = async (
    student: StudentRecord,
    isNew: boolean,
    prevNoPes?: string
  ) => {
    const nextList = isNew
      ? [...students.filter((s) => s.nisn !== student.nisn), student]
      : students.map((s) => (s.nisn === student.nisn ? student : s));
    nextList.sort((a, b) => a.noUrut - b.noUrut);

    const updatedMeta = await saveStudentRecord(profile, student, isNew, nextList, prevNoPes);
    setStudents(nextList);
    setMeta(updatedMeta);
    setSelectedStudent(null);
    setBannerMsg({
      type: 'ok',
      text: `Data ${student.nama} (${student.nisn}) berhasil disimpan.`,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteCandidate) return;
    const remaining = students.filter((s) => s.nisn !== deleteCandidate.nisn);
    try {
      const updatedMeta = await deleteStudentRecord(profile, deleteCandidate, remaining);
      setStudents(remaining);
      setMeta(updatedMeta);
      setSelectedStudent(null);
      setBannerMsg({
        type: 'ok',
        text: `Data ${deleteCandidate.nama} berhasil dihapus.`,
      });
    } catch (err) {
      setBannerMsg({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus data peserta.',
      });
    } finally {
      setDeleteCandidate(null);
    }
  };

  // Filtered & sorted rows
  const filteredStudents = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    const list = students.filter((s) => {
      if (q) {
        const hit =
          s.nama.toLowerCase().includes(q) ||
          s.nisn.toLowerCase().includes(q) ||
          s.nomorPeserta.toLowerCase().includes(q) ||
          s.ttl.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (selectedMapel !== 'Semua') {
        if (s.pilihan1Mapel !== selectedMapel && s.pilihan2Mapel !== selectedMapel) {
          return false;
        }
      }
      if (selectedPredikat !== 'Semua') {
        const matchPred =
          s.bahasaIndonesiaPredikat === selectedPredikat ||
          s.bahasaInggrisPredikat === selectedPredikat ||
          s.matematikaPredikat === selectedPredikat ||
          s.pilihan1Predikat === selectedPredikat ||
          s.pilihan2Predikat === selectedPredikat;
        if (!matchPred) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'string' && typeof bv === 'string') {
        return sortAsc ? av.localeCompare(bv, 'id') : bv.localeCompare(av, 'id');
      }
      return sortAsc ? Number(av) - Number(bv) : Number(bv) - Number(av);
    });
    return list;
  }, [students, searchTerm, selectedMapel, selectedPredikat, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filteredStudents.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filteredStudents.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'noUrut' || key === 'nama');
    }
    setPage(1);
  };

  // Analytics calculations
  const analytics = useMemo(() => {
    if (students.length === 0) return null;
    const sum = (arr: number[]) => arr.reduce((a, b) => a + b, 0);
    const avgBI = round2(sum(students.map((s) => s.bahasaIndonesia)) / students.length);
    const avgBE = round2(sum(students.map((s) => s.bahasaInggris)) / students.length);
    const avgMT = round2(sum(students.map((s) => s.matematika)) / students.length);
    const avgAll = round2(sum(students.map((s) => s.rataRata)) / students.length);

    const sortedByAvg = [...students].sort((a, b) => b.rataRata - a.rataRata);
    const highest = sortedByAvg[0];
    const lowest = sortedByAvg[sortedByAvg.length - 1];

    const countPred = (
      fn: (s: StudentRecord) => Predikat
    ): Record<Predikat, number> => {
      const c: Record<Predikat, number> = {
        Istimewa: 0,
        Baik: 0,
        Memadai: 0,
        Kurang: 0,
      };
      for (const s of students) c[fn(s)] += 1;
      return c;
    };

    const pBI = countPred((s) => s.bahasaIndonesiaPredikat);
    const pBE = countPred((s) => s.bahasaInggrisPredikat);
    const pMT = countPred((s) => s.matematikaPredikat);
    const pP1 = countPred((s) => s.pilihan1Predikat);
    const pP2 = countPred((s) => s.pilihan2Predikat);

    const distributionChart = [
      { mapel: 'B. Indonesia', ...pBI },
      { mapel: 'B. Inggris', ...pBE },
      { mapel: 'Matematika', ...pMT },
      { mapel: 'Pilihan 1', ...pP1 },
      { mapel: 'Pilihan 2', ...pP2 },
    ];

    const electiveMap: Record<string, { sum: number; count: number; max: number }> = {};
    for (const s of students) {
      for (const [m, v] of [
        [s.pilihan1Mapel, s.pilihan1Nilai] as const,
        [s.pilihan2Mapel, s.pilihan2Nilai] as const,
      ]) {
        if (!electiveMap[m]) electiveMap[m] = { sum: 0, count: 0, max: -Infinity };
        electiveMap[m].sum += v;
        electiveMap[m].count += 1;
        if (v > electiveMap[m].max) electiveMap[m].max = v;
      }
    }

    const electiveStats = Object.entries(electiveMap)
      .map(([mapel, d]) => ({
        mapel,
        peserta: d.count,
        rataRata: round2(d.sum / d.count),
        tertinggi: round2(d.max),
      }))
      .sort((a, b) => b.rataRata - a.rataRata);

    const totalIstimewa =
      pBI.Istimewa + pBE.Istimewa + pMT.Istimewa + pP1.Istimewa + pP2.Istimewa;

    return {
      avgBI,
      avgBE,
      avgMT,
      avgAll,
      highest,
      lowest,
      totalIstimewa,
      distributionChart,
      electiveStats,
      topFive: sortedByAvg.slice(0, 5),
      coreChart: [
        { mapel: 'B. Indonesia', rataRata: avgBI },
        { mapel: 'B. Inggris', rataRata: avgBE },
        { mapel: 'Matematika', rataRata: avgMT },
        { mapel: 'Rata-rata Total', rataRata: avgAll },
      ],
    };
  }, [students]);

  const rankByNisn = useMemo(() => {
    const list = computeRankedStudents(students);
    return new Map(list.map((r) => [r.nisn, r]));
  }, [students]);

  const navItems: Array<{ key: TabKey; label: string; Icon: typeof BarChart3; adminOnly?: boolean }> = [
    { key: 'ringkasan', label: 'Ringkasan', Icon: BarChart3 },
    { key: 'peringkat', label: 'Peringkat', Icon: Trophy },
    { key: 'nilai', label: 'Data Nilai', Icon: Table2 },
    { key: 'pdf', label: 'Dokumen PDF', Icon: FileText },
    { key: 'admin', label: 'Kelola Admin', Icon: ShieldCheck, adminOnly: true },
  ];

  const visibleNav = navItems.filter((item) => !item.adminOnly || isAdmin);

  const pageTitle: Record<TabKey, string> = {
    ringkasan: 'Ringkasan & Analitik Angkatan',
    peringkat: 'Peringkat & Top 10 Terbaik',
    nilai: 'Database Nilai Peserta TKA 2026',
    pdf: 'Dokumen Resmi DKHTKA (PDF)',
    admin: 'Pengelolaan Database & Akses',
  };

  return (
    <div className="min-h-screen bg-[#F6F8FB] flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#0F2744] text-white">
        <div className="px-6 py-6 border-b border-white/10">
          <div className="flex items-center gap-3">
            <SchoolCrest className="w-9 h-9 shrink-0" variant="white" />
            <div className="min-w-0">
              <p className="text-sm font-bold tracking-tight text-white whitespace-nowrap truncate">
                DKHTKA 2026
              </p>
              <p className="text-[11px] text-slate-300 truncate">
                SMAN 2 Pasuruan
              </p>
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1" aria-label="Menu utama">
          {visibleNav.map(({ key, label, Icon }) => {
            const active = activeTab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-white/15 text-white'
                    : 'text-slate-300 hover:bg-white/8 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-5 border-t border-white/10 space-y-3">
          <div className="min-w-0">
            <p className="text-xs font-medium text-white truncate">{profile.displayName}</p>
            <p className="text-[11px] text-slate-400 truncate mt-0.5">{profile.email}</p>
            <p className="text-[11px] text-slate-300 mt-1">
              Peran: {isAdmin ? 'Admin' : 'Guru'}
            </p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-white/10 hover:bg-white/20 rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#0F2744] text-white flex flex-col z-10">
            <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <SchoolCrest className="w-8 h-8 shrink-0" variant="white" />
                <span className="text-sm font-bold">DKHTKA 2026</span>
              </div>
              <button
                type="button"
                aria-label="Tutup menu"
                onClick={() => setMobileMenuOpen(false)}
                className="p-1.5 text-slate-300 hover:text-white"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 px-3 py-4 space-y-1">
              {visibleNav.map(({ key, label, Icon }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setActiveTab(key);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg ${
                    activeTab === key
                      ? 'bg-white/15 text-white'
                      : 'text-slate-300 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </nav>
            <div className="px-5 py-4 border-t border-white/10">
              <p className="text-xs font-medium text-white truncate">{profile.displayName}</p>
              <p className="text-[11px] text-slate-400 truncate mt-0.5">{profile.email}</p>
              <button
                type="button"
                onClick={onLogout}
                className="mt-3 w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium bg-white/10 hover:bg-white/20 rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Keluar</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="no-print bg-white border-b border-slate-200 sticky top-0 z-20">
          <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                aria-label="Buka menu navigasi"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900 rounded-lg"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="min-w-0">
                <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 truncate">
                  {pageTitle[activeTab]}
                </h1>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={loadData}
                disabled={loading}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Muat Ulang</span>
              </button>
              {students.length > 0 && (
                <button
                  type="button"
                  onClick={() => exportStudentsToCsv(filteredStudents)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2744] hover:bg-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Unduh CSV</span>
                </button>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 lg:py-8 max-w-[1360px] w-full mx-auto space-y-6">
          {bannerMsg && (
            <div
              role="status"
              className={`p-3.5 rounded-lg border text-sm flex items-center justify-between gap-3 ${
                bannerMsg.type === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : 'bg-red-50 border-red-200 text-red-900'
              }`}
            >
              <span>{bannerMsg.text}</span>
              <button
                type="button"
                onClick={() => setBannerMsg(null)}
                aria-label="Tutup pesan"
                className="p-1 hover:bg-black/5 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {error && (
            <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-900">
              {error}
            </div>
          )}

          {/* Empty Database Callout (First run before Admin sync) */}
          {!loading && students.length === 0 && activeTab !== 'pdf' && activeTab !== 'admin' && (
            <section className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center max-w-2xl mx-auto">
              <Database className="w-10 h-10 text-[#0F2744] mx-auto mb-4" />
              <h2 className="text-lg font-bold text-slate-900">
                Database Firestore Belum Berisi Data Nilai
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed mt-2">
                Seluruh {SEED_STUDENTS.length} data peserta dari PDF DKHTKA SMA Negeri 2
                Pasuruan telah siap diimpor ke database Firestore.
              </p>
              {isAdmin ? (
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={handleSyncSeedData}
                  className="mt-6 inline-flex items-center gap-2 px-5 py-2.5 bg-[#0F2744] hover:bg-[#1E3A5F] disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
                >
                  <Database className="w-4 h-4" />
                  <span>
                    {isSyncing && syncProgress
                      ? `Menyinkronkan ${syncProgress.done}/${syncProgress.total}...`
                      : `Impor ${SEED_STUDENTS.length} Data DKHTKA Sekarang`}
                  </span>
                </button>
              ) : (
                <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mt-5 inline-block">
                  Silakan minta Admin sekolah ({SCHOOL_INFO.namaSekolah}) untuk
                  melakukan sinkronisasi awal data DKHTKA 2026.
                </p>
              )}
            </section>
          )}

          {/* Tab 1: Ringkasan & Analitik */}
          {activeTab === 'ringkasan' && loading && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
              ))}
            </div>
          )}

          {activeTab === 'ringkasan' && !loading && analytics && (
            <div className="space-y-6">
              {/* 4-column KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Total Peserta</p>
                  <p className="text-2xl sm:text-3xl font-mono font-semibold tabular-nums text-[#0F2744] mt-1">
                    {students.length}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">NPSN {SCHOOL_INFO.npsn}</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Rata-rata Keseluruhan</p>
                  <p className="text-2xl sm:text-3xl font-mono font-semibold tabular-nums text-[#0F2744] mt-1">
                    {formatScore(analytics.avgAll)}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">5 mata pelajaran</p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Rata-rata Tertinggi</p>
                  <p className="text-2xl sm:text-3xl font-mono font-semibold tabular-nums text-[#065F46] mt-1">
                    {formatScore(analytics.highest.rataRata)}
                  </p>
                  <p className="text-xs text-slate-600 mt-1 truncate" title={analytics.highest.nama}>
                    {analytics.highest.nama}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-5">
                  <p className="text-xs text-slate-500">Capaian Istimewa</p>
                  <p className="text-2xl sm:text-3xl font-mono font-semibold tabular-nums text-[#0F2744] mt-1">
                    {analytics.totalIstimewa}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">Total nilai predikat Istimewa</p>
                </div>
              </div>

              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Rata-rata Mata Pelajaran Wajib
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 mb-4">
                    Perbandingan skor rata-rata sekolah
                  </p>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.coreChart}
                        margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="mapel" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis domain={[0, 800]} tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip
                          formatter={(v: unknown) => [
                            typeof v === 'number' ? v.toFixed(2) : String(v),
                            'Rata-rata',
                          ]}
                          contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#CBD5E1' }}
                        />
                        <Bar dataKey="rataRata" fill="#0F2744" radius={[4, 4, 0, 0]} maxBarSize={48} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>

                <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-sm font-semibold text-slate-900">
                    Distribusi Predikat per Kelompok Ujian
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5 mb-4">
                    Jumlah peserta berdasarkan kategori Istimewa, Baik, Memadai, dan Kurang
                  </p>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={analytics.distributionChart}
                        margin={{ top: 8, right: 12, left: -16, bottom: 4 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                        <XAxis dataKey="mapel" tick={{ fontSize: 11, fill: '#475569' }} />
                        <YAxis tick={{ fontSize: 11, fill: '#64748B' }} />
                        <Tooltip
                          contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#CBD5E1' }}
                        />
                        <Legend wrapperStyle={{ fontSize: '11px' }} />
                        <Bar dataKey="Istimewa" stackId="a" fill="#059669" />
                        <Bar dataKey="Baik" stackId="a" fill="#2563EB" />
                        <Bar dataKey="Memadai" stackId="a" fill="#D97706" />
                        <Bar dataKey="Kurang" stackId="a" fill="#DC2626" radius={[4, 4, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </section>
              </div>

              {/* Bottom 2-column summary: Elective Stats + Top 5 */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
                  <h2 className="text-sm font-semibold text-slate-900 mb-3">
                    Rekap Mata Pelajaran Pilihan (13 Mapel)
                  </h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-xs text-slate-500 font-medium">
                          <th className="py-2 pr-3">Mata Pelajaran</th>
                          <th className="py-2 px-3 text-right">Pemilih</th>
                          <th className="py-2 px-3 text-right">Rata-rata</th>
                          <th className="py-2 pl-3 text-right">Tertinggi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {analytics.electiveStats.map((row) => (
                          <tr
                            key={row.mapel}
                            className="hover:bg-slate-50 cursor-pointer"
                            onClick={() => {
                              setSelectedMapel(row.mapel);
                              setPage(1);
                              setActiveTab('nilai');
                            }}
                          >
                            <td className="py-2 pr-3 text-slate-900 font-medium">{row.mapel}</td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600">
                              {row.peserta}
                            </td>
                            <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-[#0F2744]">
                              {formatScore(row.rataRata)}
                            </td>
                            <td className="py-2 pl-3 text-right font-mono tabular-nums text-slate-700">
                              {formatScore(row.tertinggi)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>

                <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <h2 className="text-sm font-semibold text-slate-900">
                      5 Peserta Rata-rata Tertinggi
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('peringkat')}
                      className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap"
                    >
                      Lihat Top 10 & Peringkat
                    </button>
                  </div>
                  <ol className="divide-y divide-slate-100">
                    {analytics.topFive.map((s, idx) => (
                      <li key={s.nisn}>
                        <button
                          type="button"
                          onClick={() => setSelectedStudent(s)}
                          className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-slate-50 rounded-md px-2 -mx-2 transition-colors"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="font-mono tabular-nums text-xs font-semibold text-slate-400 w-5">
                              {idx + 1}.
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-medium text-slate-900 truncate">
                                {s.nama}
                              </p>
                              <p className="text-xs text-slate-500 truncate">
                                {s.pilihan1Mapel} · {s.pilihan2Mapel}
                              </p>
                            </div>
                          </div>
                          <span className="font-mono tabular-nums text-sm font-semibold text-[#0F2744] shrink-0">
                            {formatScore(s.rataRata)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            </div>
          )}

          {/* Tab 1b: Peringkat & Animasi Top 10 */}
          {activeTab === 'peringkat' && !loading && students.length > 0 && (
            <RankingBoard
              students={students}
              onSelectStudent={(s) => setSelectedStudent(s)}
            />
          )}

          {/* Tab 2: Data Nilai Table */}
          {activeTab === 'nilai' && students.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              {/* Filter Toolbar */}
              <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center gap-3">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={searchTerm}
                    onChange={(e) => {
                      setSearchTerm(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Cari nama, NISN, nomor peserta, atau kota lahir..."
                    className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <select
                    aria-label="Filter mata pelajaran pilihan"
                    value={selectedMapel}
                    onChange={(e) => {
                      setSelectedMapel(e.target.value);
                      setPage(1);
                    }}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 focus:border-[#0F2744] focus:outline-none"
                  >
                    <option value="Semua">Semua Mapel Pilihan</option>
                    {ELECTIVE_SUBJECTS.map((m) => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>

                  <select
                    aria-label="Filter predikat"
                    value={selectedPredikat}
                    onChange={(e) => {
                      setSelectedPredikat(e.target.value as 'Semua' | Predikat);
                      setPage(1);
                    }}
                    className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white text-slate-700 focus:border-[#0F2744] focus:outline-none"
                  >
                    <option value="Semua">Semua Predikat</option>
                    <option value="Istimewa">Memiliki Istimewa</option>
                    <option value="Baik">Memiliki Baik</option>
                    <option value="Memadai">Memiliki Memadai</option>
                    <option value="Kurang">Memiliki Kurang</option>
                  </select>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => setFormModalState({ open: true, student: null })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2744] hover:bg-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Siswa</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="px-4 sm:px-5 py-2.5 bg-slate-50/70 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600">
                <span>
                  Menampilkan{' '}
                  <strong className="font-mono tabular-nums text-slate-900">
                    {filteredStudents.length}
                  </strong>{' '}
                  dari {students.length} peserta
                  {selectedMapel !== 'Semua' ? ` · ${selectedMapel}` : ''}
                </span>
                {(searchTerm || selectedMapel !== 'Semua' || selectedPredikat !== 'Semua') && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchTerm('');
                      setSelectedMapel('Semua');
                      setSelectedPredikat('Semua');
                      setPage(1);
                    }}
                    className="text-[#1E3A5F] hover:underline font-medium"
                  >
                    Reset Filter
                  </button>
                )}
              </div>

              {/* Data Grid */}
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-[13px] border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 bg-white text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                      <th className="py-3 pl-4 pr-2 w-12">
                        <button type="button" onClick={() => toggleSort('noUrut')} className="inline-flex items-center gap-1 hover:text-slate-900">
                          No <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-2 min-w-[200px]">
                        <button type="button" onClick={() => toggleSort('nama')} className="inline-flex items-center gap-1 hover:text-slate-900">
                          Peserta / NISN <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-2 text-right whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort('bahasaIndonesia')} className="inline-flex items-center gap-1 hover:text-slate-900">
                          B. Indo <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-2 text-right whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort('bahasaInggris')} className="inline-flex items-center gap-1 hover:text-slate-900">
                          B. Inggris <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-2 text-right whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort('matematika')} className="inline-flex items-center gap-1 hover:text-slate-900">
                          MTK <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-2 text-right whitespace-nowrap min-w-[140px]">
                        <button type="button" onClick={() => toggleSort('pilihan1Nilai')} className="inline-flex items-center gap-1 hover:text-slate-900">
                          Pilihan 1 <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 px-2 text-right whitespace-nowrap min-w-[140px]">
                        <button type="button" onClick={() => toggleSort('pilihan2Nilai')} className="inline-flex items-center gap-1 hover:text-slate-900">
                          Pilihan 2 <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                      <th className="py-3 pl-2 pr-4 text-right whitespace-nowrap">
                        <button type="button" onClick={() => toggleSort('rataRata')} className="inline-flex items-center gap-1 hover:text-slate-900">
                          Total / Rata-rata <ArrowUpDown className="w-3 h-3" />
                        </button>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {pageRows.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-sm text-slate-500">
                          Tidak ada peserta yang sesuai dengan pencarian atau filter Anda.
                        </td>
                      </tr>
                    ) : (
                      pageRows.map((s) => (
                        <tr
                          key={s.nisn}
                          onClick={() => setSelectedStudent(s)}
                          className="hover:bg-[#F2F5FA] cursor-pointer transition-colors"
                        >
                          <td className="py-2.5 pl-4 pr-2 font-mono tabular-nums text-slate-500 align-top">
                            <p>{s.noUrut}</p>
                            {rankByNisn.get(s.nisn) && (
                              <p className="text-[10px] font-semibold text-[#1E3A5F]">
                                #{rankByNisn.get(s.nisn)!.rank}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-2 align-top">
                            <p className="font-medium text-slate-900 leading-snug">{s.nama}</p>
                            <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                              {s.nisn} · {s.nomorPeserta}
                            </p>
                          </td>
                          <td className="py-2.5 px-2 text-right align-top">
                            <p className="font-mono tabular-nums font-medium text-slate-900">
                              {formatScore(s.bahasaIndonesia)}
                            </p>
                            <div className="mt-0.5">
                              <PredikatLabel predikat={s.bahasaIndonesiaPredikat} compact />
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right align-top">
                            <p className="font-mono tabular-nums font-medium text-slate-900">
                              {formatScore(s.bahasaInggris)}
                            </p>
                            <div className="mt-0.5">
                              <PredikatLabel predikat={s.bahasaInggrisPredikat} compact />
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right align-top">
                            <p className="font-mono tabular-nums font-medium text-slate-900">
                              {formatScore(s.matematika)}
                            </p>
                            <div className="mt-0.5">
                              <PredikatLabel predikat={s.matematikaPredikat} compact />
                            </div>
                          </td>
                          <td className="py-2.5 px-2 text-right align-top">
                            <p className="font-mono tabular-nums font-medium text-slate-900">
                              {formatScore(s.pilihan1Nilai)}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate max-w-[140px] ml-auto" title={s.pilihan1Mapel}>
                              {s.pilihan1Mapel}
                            </p>
                          </td>
                          <td className="py-2.5 px-2 text-right align-top">
                            <p className="font-mono tabular-nums font-medium text-slate-900">
                              {formatScore(s.pilihan2Nilai)}
                            </p>
                            <p className="text-[11px] text-slate-500 truncate max-w-[140px] ml-auto" title={s.pilihan2Mapel}>
                              {s.pilihan2Mapel}
                            </p>
                          </td>
                          <td className="py-2.5 pl-2 pr-4 text-right align-top">
                            <p className="font-mono tabular-nums font-semibold text-[#0F2744]">
                              {formatScore(computeTotalScore(s))}
                            </p>
                            <p className="text-[11px] font-mono tabular-nums text-slate-500">
                              {formatScore(s.rataRata)}
                            </p>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Footer */}
              <div className="px-4 sm:px-5 py-3 border-t border-slate-200 flex items-center justify-between gap-4 text-xs text-slate-600">
                <span className="font-mono tabular-nums">
                  Halaman {currentPage} / {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Sebelumnya</span>
                  </button>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors"
                  >
                    <span>Berikutnya</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Tab 3: Original PDF Viewer */}
          {activeTab === 'pdf' && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    Arsip Resmi DKHTKA — {SCHOOL_INFO.namaSekolah}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Dicetak dari {SCHOOL_INFO.sourceUrl} · {SCHOOL_INFO.printedAt} · Oleh {SCHOOL_INFO.printedBy}
                  </p>
                </div>
                <a
                  href={PDF_DOCUMENT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2744] hover:bg-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Buka PDF di Tab Baru</span>
                </a>
              </div>
              <div className="bg-slate-100 h-[72vh] w-full">
                <iframe
                  src={PDF_DOCUMENT_URL}
                  title="Dokumen Resmi DKHTKA 2026 SMA Negeri 2 Pasuruan"
                  className="w-full h-full border-0"
                />
              </div>
            </section>
          )}

          {/* Tab 4: Admin Panel */}
          {activeTab === 'admin' && isAdmin && (
            <AdminPanel
              profile={profile}
              meta={meta}
              isSyncing={isSyncing}
              syncProgress={syncProgress}
              onSyncSeedData={handleSyncSeedData}
            />
          )}
        </main>
      </div>

      {/* Student Detail Modal */}
      {selectedStudent && (
        <StudentDetailModal
          student={selectedStudent}
          meta={meta}
          rankInfo={
            rankByNisn.get(selectedStudent.nisn)
              ? {
                  rank: rankByNisn.get(selectedStudent.nisn)!.rank,
                  totalPeserta: students.length,
                  totalNilai: rankByNisn.get(selectedStudent.nisn)!.totalNilai,
                }
              : undefined
          }
          isAdmin={isAdmin}
          onClose={() => setSelectedStudent(null)}
          onEdit={(s) => {
            setSelectedStudent(null);
            setFormModalState({ open: true, student: s });
          }}
          onDelete={(s) => setDeleteCandidate(s)}
        />
      )}

      {/* Admin Add/Edit Modal */}
      {formModalState.open && isAdmin && (
        <StudentFormModal
          initialStudent={formModalState.student}
          nextNoUrut={
            students.length > 0 ? Math.max(...students.map((s) => s.noUrut)) + 1 : 1
          }
          onClose={() => setFormModalState({ open: false, student: null })}
          onSave={handleSaveStudent}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteCandidate && isAdmin && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 shadow-xl">
            <h3 className="text-base font-bold text-slate-900">Hapus Data Peserta?</h3>
            <p className="text-sm text-slate-600 mt-2 leading-relaxed">
              Anda akan menghapus data nilai milik{' '}
              <strong className="text-slate-900">{deleteCandidate.nama}</strong> (NISN{' '}
              <span className="font-mono">{deleteCandidate.nisn}</span>) secara permanen
              dari database Firestore.
            </p>
            <div className="flex items-center justify-end gap-2 mt-6">
              <button
                type="button"
                onClick={() => setDeleteCandidate(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg"
              >
                Ya, Hapus Data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
