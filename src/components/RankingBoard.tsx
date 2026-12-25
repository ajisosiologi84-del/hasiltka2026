import { useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  Medal,
  RotateCw,
  Search,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  computeIstimewaRanking,
  computeRankedStudents,
  computeSubjectLeaderboards,
  exportStudentsToCsv,
  formatScore,
  type IstimewaRankedStudent,
  type RankedStudent,
  type StudentRecord,
} from '../types/tka';
import { PredikatLabel } from './PredikatLabel';
import { Top10Confetti } from './Top10Confetti';

type RankingSection = 'rata-rata' | 'istimewa' | 'per-mapel';
type MetricMode = 'average' | 'total';
type MapelFilterGroup = 'Semua' | 'Wajib' | 'Pilihan';

interface RankingBoardProps {
  students: StudentRecord[];
  onSelectStudent: (student: StudentRecord) => void;
}

const PAGE_SIZE = 25;

export function RankingBoard({ students, onSelectStudent }: RankingBoardProps) {
  const [section, setSection] = useState<RankingSection>('rata-rata');
  const [metricMode, setMetricMode] = useState<MetricMode>('average');
  const [burstKey, setBurstKey] = useState(1);

  // Average tab search & pagination
  const [avgSearch, setAvgSearch] = useState('');
  const [avgPage, setAvgPage] = useState(1);

  // Istimewa tab search
  const [istSearch, setIstSearch] = useState('');

  // Per-mapel tab filters
  const [mapelGroup, setMapelGroup] = useState<MapelFilterGroup>('Semua');
  const [mapelSearch, setMapelSearch] = useState('');

  const ranked = useMemo(() => computeRankedStudents(students), [students]);
  const istimewaRanked = useMemo(() => computeIstimewaRanking(students), [students]);
  const subjectBoards = useMemo(() => computeSubjectLeaderboards(students), [students]);

  const handleSelectSection = (next: RankingSection) => {
    setSection(next);
    setBurstKey((k) => k + 1);
  };

  const handleReplay = () => {
    setBurstKey((k) => k + 1);
  };

  // --- Data for Tab 1: Rata-rata 5 Mapel ---
  const avgTop1 = ranked[0] ?? null;
  const avgTop2 = ranked[1] ?? null;
  const avgTop3 = ranked[2] ?? null;
  const avgRank4to10 = ranked.slice(3, 10);

  const avgFiltered = useMemo(() => {
    const q = avgSearch.trim().toLowerCase();
    if (!q) return ranked;
    return ranked.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.nomorPeserta.toLowerCase().includes(q) ||
        String(s.rank) === q
    );
  }, [ranked, avgSearch]);

  const avgTotalPages = Math.max(1, Math.ceil(avgFiltered.length / PAGE_SIZE));
  const avgCurrentPage = Math.min(avgPage, avgTotalPages);
  const avgPageRows = avgFiltered.slice(
    (avgCurrentPage - 1) * PAGE_SIZE,
    avgCurrentPage * PAGE_SIZE
  );

  const primaryVal = (s: RankedStudent) =>
    metricMode === 'average' ? formatScore(s.rataRata) : formatScore(s.totalNilai);
  const secondaryLabel = (s: RankedStudent) =>
    metricMode === 'average'
      ? `Total ${formatScore(s.totalNilai)}`
      : `Rata-rata ${formatScore(s.rataRata)}`;
  const gapVal = (s: RankedStudent) =>
    metricMode === 'average' ? s.gapFromFirst / 5 : s.gapFromFirst;

  // --- Data for Tab 2: Capaian Istimewa ---
  const istimewaWithAny = useMemo(
    () => istimewaRanked.filter((s) => s.istimewaCount > 0),
    [istimewaRanked]
  );
  const istTop1 = istimewaRanked[0] ?? null;
  const istTop2 = istimewaRanked[1] ?? null;
  const istTop3 = istimewaRanked[2] ?? null;
  const istRank4to10 = istimewaRanked.slice(3, 10);

  const istFiltered = useMemo(() => {
    const q = istSearch.trim().toLowerCase();
    if (!q) return istimewaWithAny;
    return istimewaWithAny.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.istimewaMapels.some((m) => m.toLowerCase().includes(q))
    );
  }, [istimewaWithAny, istSearch]);

  // --- Data for Tab 3: 3 Besar per Mapel ---
  const filteredBoards = useMemo(() => {
    const q = mapelSearch.trim().toLowerCase();
    return subjectBoards.filter((b) => {
      if (mapelGroup !== 'Semua' && b.kelompok !== mapelGroup) return false;
      if (q) {
        const hitMapel = b.mapel.toLowerCase().includes(q);
        const hitStudent = b.top3.some((e) => e.student.nama.toLowerCase().includes(q));
        if (!hitMapel && !hitStudent) return false;
      }
      return true;
    });
  }, [subjectBoards, mapelGroup, mapelSearch]);

  const exportIstimewaCsv = () => {
    const headers = [
      'Peringkat',
      'Nama Peserta',
      'NISN',
      'Jumlah Istimewa',
      'Jumlah Baik',
      'Mapel Istimewa',
      'Total 5 Mapel',
      'Rata-rata 5 Mapel',
    ];
    const esc = (v: string | number) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows = istimewaWithAny.map((s) =>
      [
        s.rank,
        s.nama,
        `'${s.nisn}`,
        s.istimewaCount,
        s.baikCount,
        s.istimewaMapels.join(' | '),
        s.totalNilai.toFixed(2),
        s.rataRata.toFixed(2),
      ]
        .map(esc)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Peringkat_Capaian_Istimewa_TKA_2026.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportPerMapelCsv = () => {
    const headers = [
      'Kelompok',
      'Mata Pelajaran',
      'Peringkat',
      'Nama Peserta',
      'NISN',
      'Nilai',
      'Predikat',
    ];
    const esc = (v: string | number) => {
      const s = String(v ?? '');
      return s.includes(',') || s.includes('"') ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const rows: string[] = [];
    for (const b of subjectBoards) {
      for (const e of b.top3) {
        rows.push(
          [
            b.kelompok,
            b.mapel,
            e.rank,
            e.student.nama,
            `'${e.student.nisn}`,
            e.nilai.toFixed(2),
            e.predikat,
          ]
            .map(esc)
            .join(',')
        );
      }
    }
    const csv = '\uFEFF' + [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'Top_3_Per_Mapel_TKA_2026.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const avgPodiumOrder: Array<{
    student: RankedStudent | null;
    place: 1 | 2 | 3;
    heightClass: string;
    delayMs: number;
    accentBorder: string;
    badgeBg: string;
    labelText: string;
    textColor: string;
  }> = [
    {
      student: avgTop2,
      place: 2,
      heightClass: 'lg:min-h-[245px]',
      delayMs: 260,
      accentBorder: 'border-slate-300/45',
      badgeBg: 'bg-slate-200 text-slate-900',
      labelText: 'Peringkat 2',
      textColor: 'text-slate-200',
    },
    {
      student: avgTop1,
      place: 1,
      heightClass: 'lg:min-h-[285px]',
      delayMs: 460,
      accentBorder: 'border-amber-300/75',
      badgeBg: 'bg-amber-400 text-[#0A192F]',
      labelText: 'Peringkat 1',
      textColor: 'text-amber-300',
    },
    {
      student: avgTop3,
      place: 3,
      heightClass: 'lg:min-h-[225px]',
      delayMs: 120,
      accentBorder: 'border-orange-300/50',
      badgeBg: 'bg-orange-300 text-[#0A192F]',
      labelText: 'Peringkat 3',
      textColor: 'text-orange-200',
    },
  ];

  const istPodiumOrder: Array<{
    student: IstimewaRankedStudent | null;
    place: 1 | 2 | 3;
    heightClass: string;
    delayMs: number;
    accentBorder: string;
    badgeBg: string;
    labelText: string;
  }> = [
    {
      student: istTop2,
      place: 2,
      heightClass: 'lg:min-h-[250px]',
      delayMs: 260,
      accentBorder: 'border-slate-300/45',
      badgeBg: 'bg-slate-200 text-slate-900',
      labelText: 'Peringkat 2',
    },
    {
      student: istTop1,
      place: 1,
      heightClass: 'lg:min-h-[290px]',
      delayMs: 460,
      accentBorder: 'border-emerald-300/75',
      badgeBg: 'bg-emerald-300 text-[#062E24]',
      labelText: 'Peringkat 1',
    },
    {
      student: istTop3,
      place: 3,
      heightClass: 'lg:min-h-[235px]',
      delayMs: 120,
      accentBorder: 'border-amber-300/50',
      badgeBg: 'bg-amber-300 text-[#0A192F]',
      labelText: 'Peringkat 3',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Primary Category Switcher: 3 Requested Ranking Modes */}
      <div className="bg-white border border-slate-200 rounded-xl p-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
        <div
          role="tablist"
          aria-label="Kategori peringkat TKA 2026"
          className="grid grid-cols-1 sm:grid-cols-3 gap-1 flex-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={section === 'rata-rata'}
            onClick={() => handleSelectSection('rata-rata')}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              section === 'rata-rata'
                ? 'bg-[#0F2744] text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Trophy className="w-4 h-4 shrink-0" />
            <span>10 Besar Rata-rata 5 Mapel</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'istimewa'}
            onClick={() => handleSelectSection('istimewa')}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              section === 'istimewa'
                ? 'bg-[#065F46] text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>10 Besar Capaian Istimewa</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'per-mapel'}
            onClick={() => handleSelectSection('per-mapel')}
            className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              section === 'per-mapel'
                ? 'bg-[#0F2744] text-white'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
            }`}
          >
            <BookOpen className="w-4 h-4 shrink-0" />
            <span>3 Besar Tiap Mapel</span>
          </button>
        </div>

        <div className="flex items-center gap-2 px-1 shrink-0">
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Putar Animasi</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (section === 'rata-rata') {
                exportStudentsToCsv(ranked, 'Peringkat_Rata_Rata_TKA_2026.csv');
              } else if (section === 'istimewa') {
                exportIstimewaCsv();
              } else {
                exportPerMapelCsv();
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2744] hover:bg-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>

      {/* SECTION 1: 10 Besar Berdasarkan Rata-rata 5 Mapel */}
      {section === 'rata-rata' && (
        <>
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-xs text-slate-600">
              Urutan berdasarkan rata-rata (dan total akumulasi) 5 mata pelajaran TKA 2026.
            </p>
            <div
              role="tablist"
              aria-label="Tampilan nilai utama"
              className="inline-flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg"
            >
              <button
                type="button"
                role="tab"
                aria-selected={metricMode === 'average'}
                onClick={() => setMetricMode('average')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  metricMode === 'average'
                    ? 'bg-white text-[#0F2744] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Rata-rata 5 Mapel
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={metricMode === 'total'}
                onClick={() => setMetricMode('total')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                  metricMode === 'total'
                    ? 'bg-white text-[#0F2744] shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Total 5 Mapel
              </button>
            </div>
          </div>

          <section className="relative overflow-hidden bg-gradient-to-b from-[#0A192F] via-[#0F2744] to-[#163459] text-white rounded-2xl p-6 sm:p-8 border border-[#1E3A5F]">
            <Top10Confetti burstKey={burstKey} count={32} />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-medium text-amber-300 tracking-wide">
                  Peringkat 10 Besar · Rata-rata 5 Mata Pelajaran
                </p>
                <h2
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1"
                  style={{ textWrap: 'balance' }}
                >
                  10 Besar Nilai TKA 2026
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">
                  Berdasarkan {metricMode === 'average' ? 'rata-rata' : 'total akumulasi'} nilai Bahasa Indonesia, Bahasa Inggris, Matematika, Pilihan 1, dan Pilihan 2.
                </p>
              </div>
              {avgTop1 && (
                <div className="sm:text-right shrink-0">
                  <p className="text-xs text-slate-300">Capaian Tertinggi</p>
                  <p className="text-2xl font-mono font-semibold tabular-nums text-amber-300">
                    {primaryVal(avgTop1)}
                  </p>
                </div>
              )}
            </div>

            <div
              key={`avg-podium-${burstKey}`}
              className="relative z-10 grid grid-cols-1 lg:grid-cols-3 gap-4 items-end mb-8"
            >
              {avgPodiumOrder.map(
                ({ student, place, heightClass, delayMs, accentBorder, badgeBg, labelText, textColor }) => {
                  if (!student) return null;
                  const isFirst = place === 1;
                  const Icon = isFirst ? Crown : place === 2 ? Trophy : Medal;
                  return (
                    <button
                      key={`${place}-${student.nisn}`}
                      type="button"
                      onClick={() => onSelectStudent(student)}
                      style={{ animationDelay: `${delayMs}ms` }}
                      className={`animate-podium-rise rank-sheen rank-sheen-dark w-full text-left flex flex-col justify-between p-5 sm:p-6 rounded-xl border ${accentBorder} ${
                        isFirst ? 'bg-white/[0.11] order-first lg:order-none' : 'bg-white/[0.06]'
                      } ${heightClass} hover:bg-white/[0.15] transition-colors`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold ${badgeBg}`}
                          >
                            <Icon className={`w-3.5 h-3.5 shrink-0 ${isFirst ? 'animate-crown-pulse' : ''}`} />
                            <span>{labelText}</span>
                          </span>
                          <span className={`font-mono text-xs tabular-nums ${textColor}`}>
                            #{student.rank}
                          </span>
                        </div>
                        {isFirst && (
                          <div className="mb-3 hidden lg:flex items-center">
                            <Trophy className="w-7 h-7 text-amber-300 animate-trophy-float" />
                          </div>
                        )}
                        <h3 className="text-base sm:text-lg font-bold text-white leading-snug line-clamp-2">
                          {student.nama}
                        </h3>
                        <p className="text-xs font-mono tabular-nums text-slate-300 mt-1">
                          NISN {student.nisn}
                        </p>
                        <p className="text-xs text-slate-300 mt-2 line-clamp-1">
                          {student.pilihan1Mapel} · {student.pilihan2Mapel}
                        </p>
                      </div>
                      <div className="pt-4 mt-4 border-t border-white/15 flex items-baseline justify-between gap-2">
                        <div>
                          <p
                            className={`text-2xl sm:text-3xl font-mono font-bold tabular-nums ${
                              isFirst ? 'text-amber-300' : 'text-white'
                            }`}
                          >
                            {primaryVal(student)}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-slate-300 mt-0.5">
                            {secondaryLabel(student)}
                          </p>
                        </div>
                        <span className="text-[11px] text-slate-300 whitespace-nowrap">Detail</span>
                      </div>
                    </button>
                  );
                }
              )}
            </div>

            {avgRank4to10.length > 0 && (
              <div key={`avg-list-${burstKey}`} className="relative z-10">
                <div className="flex items-center gap-2 mb-3 text-xs font-medium text-slate-300">
                  <Award className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Peringkat 4 hingga 10</span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                  {avgRank4to10.map((student, idx) => (
                    <button
                      key={student.nisn}
                      type="button"
                      onClick={() => onSelectStudent(student)}
                      style={{ animationDelay: `${560 + idx * 70}ms` }}
                      className="animate-rank-slide rank-sheen rank-sheen-dark w-full text-left flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.13] border border-white/15 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono tabular-nums text-sm font-bold text-amber-200 w-7 shrink-0">
                          #{student.rank}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {student.nama}
                          </p>
                          <p className="text-[11px] text-slate-300 truncate mt-0.5">
                            {student.pilihan1Mapel} · {student.pilihan2Mapel}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-sm font-bold text-white">
                          {primaryVal(student)}
                        </p>
                        <p className="font-mono tabular-nums text-[11px] text-slate-300">
                          {secondaryLabel(student)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Full Ranking Table 1 - 344 */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Cek Peringkat Lengkap ({ranked.length} Peserta)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Cari nama, NISN, nomor peserta, atau angka peringkat (misal: 12).
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={avgSearch}
                  onChange={(e) => {
                    setAvgSearch(e.target.value);
                    setAvgPage(1);
                  }}
                  placeholder="Cari nama, NISN, atau peringkat..."
                  className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-[13px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    <th className="py-3 pl-4 pr-3 w-20">Peringkat</th>
                    <th className="py-3 px-3 min-w-[210px]">Nama Peserta / NISN</th>
                    <th className="py-3 px-3 min-w-[180px]">Mata Pelajaran Pilihan</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Rata-rata</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Total 5 Mapel</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Selisih #1</th>
                    <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Persentil</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {avgPageRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                        Peserta tidak ditemukan.
                      </td>
                    </tr>
                  ) : (
                    avgPageRows.map((s) => {
                      const isTop10 = s.rank <= 10;
                      const gap = gapVal(s);
                      return (
                        <tr
                          key={s.nisn}
                          onClick={() => onSelectStudent(s)}
                          className={`cursor-pointer transition-colors ${
                            isTop10 ? 'bg-amber-50/45 hover:bg-amber-50' : 'hover:bg-[#F2F5FA]'
                          }`}
                        >
                          <td className="py-3 pl-4 pr-3 font-mono tabular-nums font-bold">
                            <span
                              className={`inline-flex items-center gap-1.5 ${
                                s.rank === 1
                                  ? 'text-amber-700'
                                  : s.rank <= 3
                                    ? 'text-[#0F2744]'
                                    : isTop10
                                      ? 'text-[#1E3A5F]'
                                      : 'text-slate-600'
                              }`}
                            >
                              {s.rank === 1 ? (
                                <Crown className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                              ) : s.rank <= 3 ? (
                                <Trophy className="w-3.5 h-3.5 text-[#0F2744] shrink-0" />
                              ) : isTop10 ? (
                                <Award className="w-3.5 h-3.5 text-[#1E3A5F] shrink-0" />
                              ) : null}
                              <span>#{s.rank}</span>
                            </span>
                          </td>
                          <td className="py-3 px-3">
                            <p className="font-medium text-slate-900">{s.nama}</p>
                            <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                              {s.nisn} · No. {s.noUrut}
                            </p>
                          </td>
                          <td className="py-3 px-3 text-xs text-slate-600">
                            <p className="truncate max-w-[200px]">{s.pilihan1Mapel}</p>
                            <p className="truncate max-w-[200px] text-slate-500">{s.pilihan2Mapel}</p>
                          </td>
                          <td
                            className={`py-3 px-3 text-right font-mono tabular-nums ${
                              metricMode === 'average'
                                ? 'font-bold text-[#0F2744]'
                                : 'font-medium text-slate-700'
                            }`}
                          >
                            {formatScore(s.rataRata)}
                          </td>
                          <td
                            className={`py-3 px-3 text-right font-mono tabular-nums ${
                              metricMode === 'total'
                                ? 'font-bold text-[#0F2744]'
                                : 'font-medium text-slate-700'
                            }`}
                          >
                            {formatScore(s.totalNilai)}
                          </td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-500">
                            {gap === 0 ? '0.00' : `-${formatScore(gap)}`}
                          </td>
                          <td className="py-3 pl-3 pr-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                            Top {s.percentileTop.toFixed(1)}%
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-slate-200 flex items-center justify-between gap-4 text-xs text-slate-600">
              <span className="font-mono tabular-nums">
                Halaman {avgCurrentPage} / {avgTotalPages} · {avgFiltered.length} peserta
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={avgCurrentPage <= 1}
                  onClick={() => setAvgPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Sebelumnya</span>
                </button>
                <button
                  type="button"
                  disabled={avgCurrentPage >= avgTotalPages}
                  onClick={() => setAvgPage((p) => Math.min(avgTotalPages, p + 1))}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40 transition-colors"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        </>
      )}

      {/* SECTION 2: 10 Besar Berdasarkan Perolehan Capaian Istimewa */}
      {section === 'istimewa' && (
        <>
          <section className="relative overflow-hidden bg-gradient-to-b from-[#062E24] via-[#0A3D30] to-[#0F4F3E] text-white rounded-2xl p-6 sm:p-8 border border-emerald-700/60">
            <Top10Confetti burstKey={burstKey} count={30} />

            <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
              <div>
                <p className="text-xs font-medium text-emerald-300 tracking-wide">
                  Peringkat 10 Besar · Perolehan Predikat Istimewa
                </p>
                <h2
                  className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1"
                  style={{ textWrap: 'balance' }}
                >
                  10 Besar Capaian Istimewa
                </h2>
                <p className="text-xs sm:text-sm text-emerald-100/85 mt-1">
                  Diurutkan dari jumlah predikat Istimewa terbanyak (maks. 5 mapel), lalu jumlah predikat Baik dan total nilai 5 mapel sebagai penentu seri.
                </p>
              </div>
              <div className="sm:text-right shrink-0">
                <p className="text-xs text-emerald-200">Peserta Meraih Istimewa</p>
                <p className="text-2xl font-mono font-semibold tabular-nums text-emerald-300">
                  {istimewaWithAny.length} Siswa
                </p>
              </div>
            </div>

            <div
              key={`ist-podium-${burstKey}`}
              className="relative z-10 grid grid-cols-1 lg:grid-cols-3 gap-4 items-end mb-8"
            >
              {istPodiumOrder.map(
                ({ student, place, heightClass, delayMs, accentBorder, badgeBg, labelText }) => {
                  if (!student) return null;
                  const isFirst = place === 1;
                  const Icon = isFirst ? Crown : place === 2 ? Trophy : Medal;
                  return (
                    <button
                      key={`ist-${place}-${student.nisn}`}
                      type="button"
                      onClick={() => onSelectStudent(student)}
                      style={{ animationDelay: `${delayMs}ms` }}
                      className={`animate-podium-rise rank-sheen rank-sheen-dark w-full text-left flex flex-col justify-between p-5 sm:p-6 rounded-xl border ${accentBorder} ${
                        isFirst ? 'bg-white/[0.12] order-first lg:order-none' : 'bg-white/[0.06]'
                      } ${heightClass} hover:bg-white/[0.16] transition-colors`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-4">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold ${badgeBg}`}
                          >
                            <Icon className={`w-3.5 h-3.5 shrink-0 ${isFirst ? 'animate-crown-pulse' : ''}`} />
                            <span>{labelText}</span>
                          </span>
                          <span className="font-mono text-xs tabular-nums text-emerald-200">
                            #{student.rank}
                          </span>
                        </div>
                        <h3 className="text-base sm:text-lg font-bold text-white leading-snug line-clamp-2">
                          {student.nama}
                        </h3>
                        <p className="text-xs font-mono tabular-nums text-emerald-100/80 mt-1">
                          NISN {student.nisn}
                        </p>
                        <p className="text-xs text-emerald-100/90 mt-2.5 leading-relaxed">
                          {student.istimewaMapels.length > 0
                            ? student.istimewaMapels.join(' · ')
                            : 'Belum ada mapel Istimewa'}
                        </p>
                      </div>
                      <div className="pt-4 mt-4 border-t border-white/15 flex items-baseline justify-between gap-2">
                        <div>
                          <p className={`text-2xl sm:text-3xl font-mono font-bold tabular-nums ${isFirst ? 'text-emerald-300' : 'text-white'}`}>
                            {student.istimewaCount}{' '}
                            <span className="text-sm font-normal text-emerald-100/80">/ 5 Istimewa</span>
                          </p>
                          <p className="text-xs font-mono tabular-nums text-emerald-100/80 mt-0.5">
                            {student.baikCount} Baik · Rata-rata {formatScore(student.rataRata)}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                }
              )}
            </div>

            {istRank4to10.length > 0 && (
              <div key={`ist-list-${burstKey}`} className="relative z-10">
                <div className="flex items-center gap-2 mb-3 text-xs font-medium text-emerald-200">
                  <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
                  <span>Peringkat 4 hingga 10</span>
                </div>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                  {istRank4to10.map((student, idx) => (
                    <button
                      key={`ist-row-${student.nisn}`}
                      type="button"
                      onClick={() => onSelectStudent(student)}
                      style={{ animationDelay: `${560 + idx * 70}ms` }}
                      className="animate-rank-slide rank-sheen rank-sheen-dark w-full text-left flex items-center justify-between gap-3 px-4 py-3 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/15 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono tabular-nums text-sm font-bold text-emerald-300 w-7 shrink-0">
                          #{student.rank}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-white truncate">
                            {student.nama}
                          </p>
                          <p className="text-[11px] text-emerald-100/80 truncate mt-0.5">
                            {student.istimewaMapels.length > 0
                              ? student.istimewaMapels.join(' · ')
                              : '—'}
                          </p>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono tabular-nums text-sm font-bold text-emerald-300">
                          {student.istimewaCount} Istimewa
                        </p>
                        <p className="font-mono tabular-nums text-[11px] text-emerald-100/80">
                          {student.baikCount} Baik · {formatScore(student.rataRata)}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Seluruh Peraih Predikat Istimewa ({istimewaWithAny.length} Peserta)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Daftar peserta yang meraih minimal 1 mata pelajaran berpredikat Istimewa.
                </p>
              </div>
              <div className="relative w-full sm:w-80">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={istSearch}
                  onChange={(e) => setIstSearch(e.target.value)}
                  placeholder="Cari nama, NISN, atau mata pelajaran..."
                  className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs sm:text-[13px] border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-left text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                    <th className="py-3 pl-4 pr-3 w-20">Peringkat</th>
                    <th className="py-3 px-3 min-w-[200px]">Nama Peserta / NISN</th>
                    <th className="py-3 px-3 min-w-[220px]">Mata Pelajaran Istimewa</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Istimewa</th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">Baik</th>
                    <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Rata-rata</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {istFiltered.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-slate-500">
                        Tidak ada data yang cocok dengan pencarian.
                      </td>
                    </tr>
                  ) : (
                    istFiltered.map((s) => (
                      <tr
                        key={s.nisn}
                        onClick={() => onSelectStudent(s)}
                        className={`cursor-pointer transition-colors ${
                          s.rank <= 10 ? 'bg-emerald-50/45 hover:bg-emerald-50' : 'hover:bg-[#F2F5FA]'
                        }`}
                      >
                        <td className="py-3 pl-4 pr-3 font-mono tabular-nums font-bold text-[#065F46]">
                          #{s.rank}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-medium text-slate-900">{s.nama}</p>
                          <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                            {s.nisn}
                          </p>
                        </td>
                        <td className="py-3 px-3 text-xs text-slate-700 leading-relaxed">
                          {s.istimewaMapels.join(' · ')}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums font-bold text-[#065F46]">
                          {s.istimewaCount}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600">
                          {s.baikCount}
                        </td>
                        <td className="py-3 pl-3 pr-4 text-right font-mono tabular-nums font-semibold text-[#0F2744]">
                          {formatScore(s.rataRata)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* SECTION 3: 3 Besar Ranking Tertinggi Setiap Mata Pelajaran */}
      {section === 'per-mapel' && (
        <div className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div
              role="tablist"
              aria-label="Filter kelompok mata pelajaran"
              className="inline-flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg self-start"
            >
              {(['Semua', 'Wajib', 'Pilihan'] as MapelFilterGroup[]).map((grp) => (
                <button
                  key={grp}
                  type="button"
                  role="tab"
                  aria-selected={mapelGroup === grp}
                  onClick={() => setMapelGroup(grp)}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    mapelGroup === grp
                      ? 'bg-white text-[#0F2744] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {grp === 'Semua'
                    ? `Semua (${subjectBoards.length})`
                    : grp === 'Wajib'
                      ? 'Wajib (3)'
                      : `Pilihan (${subjectBoards.length - 3})`}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={mapelSearch}
                onChange={(e) => setMapelSearch(e.target.value)}
                placeholder="Cari mata pelajaran atau nama juara..."
                className="w-full pl-9 pr-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:border-[#0F2744] focus:outline-none"
              />
            </div>
          </div>

          {filteredBoards.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
              Mata pelajaran atau nama peserta tidak ditemukan.
            </div>
          ) : (
            <div
              key={`mapel-grid-${burstKey}-${mapelGroup}`}
              className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5"
            >
              {filteredBoards.map((board, bIdx) => (
                <article
                  key={board.mapel}
                  style={{ animationDelay: `${Math.min(bIdx * 45, 500)}ms` }}
                  className="animate-podium-rise bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="px-5 py-4 border-b border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-slate-500">
                        {board.kelompok} · {board.pesertaCount} peserta
                      </p>
                      <h3 className="text-sm font-bold text-[#0F2744] mt-0.5 leading-snug">
                        {board.mapel}
                      </h3>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-[10px] text-slate-500">Rata-rata</p>
                      <p className="font-mono tabular-nums text-xs font-semibold text-slate-700">
                        {formatScore(board.rataRata)}
                      </p>
                    </div>
                  </div>

                  <div className="divide-y divide-slate-100 flex-1">
                    {board.top3.map((entry, eIdx) => {
                      const isGold = entry.rank === 1;
                      const isSilver = entry.rank === 2;
                      const Icon = isGold ? Crown : isSilver ? Trophy : Medal;
                      const iconColor = isGold
                        ? 'text-amber-600'
                        : isSilver
                          ? 'text-slate-500'
                          : 'text-orange-700';

                      return (
                        <button
                          key={`${board.mapel}-${entry.student.nisn}-${eIdx}`}
                          type="button"
                          onClick={() => onSelectStudent(entry.student)}
                          className={`w-full text-left px-5 py-3.5 flex items-center justify-between gap-3 transition-colors ${
                            isGold ? 'bg-amber-50/35 hover:bg-amber-50/70' : 'hover:bg-[#F2F5FA]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5 min-w-0">
                            <span className={`inline-flex items-center gap-1 font-mono tabular-nums text-xs font-bold shrink-0 mt-0.5 w-9 ${iconColor}`}>
                              <Icon className="w-3.5 h-3.5 shrink-0" />
                              <span>#{entry.rank}</span>
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-[13px] font-semibold text-slate-900 truncate">
                                {entry.student.nama}
                              </p>
                              <p className="text-[11px] font-mono tabular-nums text-slate-500 mt-0.5">
                                {entry.student.nisn}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className={`font-mono tabular-nums text-sm font-bold ${isGold ? 'text-[#0F2744]' : 'text-slate-800'}`}>
                              {formatScore(entry.nilai)}
                            </p>
                            <div className="mt-0.5">
                              <PredikatLabel predikat={entry.predikat} compact />
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
