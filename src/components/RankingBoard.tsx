import { useMemo, useState } from 'react';
import {
  Award,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  Medal,
  RotateCw,
  Search,
  Trophy,
} from 'lucide-react';
import {
  computeRankedStudents,
  exportStudentsToCsv,
  formatScore,
  type RankedStudent,
  type StudentRecord,
} from '../types/tka';
import { Top10Confetti } from './Top10Confetti';

type MetricMode = 'total' | 'average';

interface RankingBoardProps {
  students: StudentRecord[];
  onSelectStudent: (student: StudentRecord) => void;
}

const PAGE_SIZE = 25;

export function RankingBoard({ students, onSelectStudent }: RankingBoardProps) {
  const [metricMode, setMetricMode] = useState<MetricMode>('total');
  const [burstKey, setBurstKey] = useState(1);
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(1);

  const ranked = useMemo(() => computeRankedStudents(students), [students]);
  const top1 = ranked[0] ?? null;
  const top2 = ranked[1] ?? null;
  const top3 = ranked[2] ?? null;
  const rank4to10 = ranked.slice(3, 10);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return ranked;
    return ranked.filter(
      (s) =>
        s.nama.toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q) ||
        s.nomorPeserta.toLowerCase().includes(q) ||
        String(s.rank) === q
    );
  }, [ranked, searchTerm]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const primaryVal = (s: RankedStudent) =>
    metricMode === 'total' ? formatScore(s.totalNilai) : formatScore(s.rataRata);
  const secondaryLabel = (s: RankedStudent) =>
    metricMode === 'total'
      ? `Rata-rata ${formatScore(s.rataRata)}`
      : `Total ${formatScore(s.totalNilai)}`;
  const gapVal = (s: RankedStudent) =>
    metricMode === 'total' ? s.gapFromFirst : s.gapFromFirst / 5;

  const podiumOrder: Array<{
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
      student: top2,
      place: 2,
      heightClass: 'lg:min-h-[245px]',
      delayMs: 260,
      accentBorder: 'border-slate-300/45',
      badgeBg: 'bg-slate-200 text-slate-900',
      labelText: 'Peringkat 2',
      textColor: 'text-slate-200',
    },
    {
      student: top1,
      place: 1,
      heightClass: 'lg:min-h-[285px]',
      delayMs: 460,
      accentBorder: 'border-amber-300/75',
      badgeBg: 'bg-amber-400 text-[#0A192F]',
      labelText: 'Peringkat 1',
      textColor: 'text-amber-300',
    },
    {
      student: top3,
      place: 3,
      heightClass: 'lg:min-h-[225px]',
      delayMs: 120,
      accentBorder: 'border-orange-300/50',
      badgeBg: 'bg-orange-300 text-[#0A192F]',
      labelText: 'Peringkat 3',
      textColor: 'text-orange-200',
    },
  ];

  const handleReplay = () => {
    setBurstKey((k) => k + 1);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar: Metric Mode Switch + Replay + Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          role="tablist"
          aria-label="Pilih dasar tampilan peringkat"
          className="inline-flex items-center gap-1 p-1 bg-slate-200/75 rounded-lg self-start"
        >
          <button
            type="button"
            role="tab"
            aria-selected={metricMode === 'total'}
            onClick={() => setMetricMode('total')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              metricMode === 'total'
                ? 'bg-white text-[#0F2744] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Total 5 Mapel
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={metricMode === 'average'}
            onClick={() => setMetricMode('average')}
            className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              metricMode === 'average'
                ? 'bg-white text-[#0F2744] shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rata-rata 5 Mapel
          </button>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleReplay}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>Putar Animasi Top 10</span>
          </button>
          <button
            type="button"
            onClick={() => exportStudentsToCsv(ranked, 'Peringkat_TKA_2026_SMAN2_Pasuruan.csv')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#0F2744] hover:bg-[#1E3A5F] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
        </div>
      </div>

      {/* Special Animated Top 10 Stage */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#0A192F] via-[#0F2744] to-[#163459] text-white rounded-2xl p-6 sm:p-8 border border-[#1E3A5F]">
        <Top10Confetti burstKey={burstKey} count={32} />

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <p className="text-xs font-medium text-amber-300 tracking-wide">
              Apresiasi Capaian Tertinggi · TKA 2026
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight text-white mt-1"
              style={{ textWrap: 'balance' }}
            >
              10 Peringkat Tertinggi Angkatan
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1">
              Berdasarkan {metricMode === 'total' ? 'total akumulasi' : 'nilai rata-rata'} 5 mata pelajaran
              (B. Indonesia, B. Inggris, Matematika, Pilihan 1, Pilihan 2) dari {ranked.length} peserta.
            </p>
          </div>
          {top1 && (
            <div className="sm:text-right shrink-0">
              <p className="text-xs text-slate-300">Rekor Tertinggi</p>
              <p className="text-2xl font-mono font-semibold tabular-nums text-amber-300">
                {primaryVal(top1)}
              </p>
            </div>
          )}
        </div>

        {/* Top 3 Podium Cards */}
        <div
          key={`podium-${burstKey}`}
          className="relative z-10 grid grid-cols-1 lg:grid-cols-3 gap-4 items-end mb-8"
        >
          {podiumOrder.map(({ student, place, heightClass, delayMs, accentBorder, badgeBg, labelText, textColor }) => {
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
                  isFirst
                    ? 'bg-white/[0.11] order-first lg:order-none'
                    : 'bg-white/[0.06]'
                } ${heightClass} hover:bg-white/[0.15] transition-colors`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold ${badgeBg}`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isFirst ? 'animate-crown-pulse' : ''
                        }`}
                      />
                      <span>{labelText}</span>
                    </span>
                    <span className={`font-mono text-xs tabular-nums ${textColor}`}>
                      #{student.rank}
                    </span>
                  </div>

                  {isFirst && (
                    <div className="mb-3 hidden lg:flex items-center justify-start">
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
                    <p className={`text-2xl sm:text-3xl font-mono font-bold tabular-nums ${isFirst ? 'text-amber-300' : 'text-white'}`}>
                      {primaryVal(student)}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-300 mt-0.5">
                      {secondaryLabel(student)}
                    </p>
                  </div>
                  <span className="text-[11px] text-slate-300 whitespace-nowrap">
                    Lihat Detail
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Ranks 4 - 10 Staggered Animated Grid */}
        {rank4to10.length > 0 && (
          <div key={`list-${burstKey}`} className="relative z-10">
            <div className="flex items-center gap-2 mb-3 text-xs font-medium text-slate-300">
              <Award className="w-4 h-4 text-amber-300 shrink-0" />
              <span>Peringkat 4 hingga 10</span>
            </div>
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {rank4to10.map((student, idx) => (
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

      {/* Full Searchable Ranking Table (1 - 344) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Cek Peringkat Lengkap ({ranked.length} Peserta)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Cari nama, NISN, nomor peserta, atau ketik angka peringkat (misal: 15).
            </p>
          </div>
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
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
                <th className="py-3 px-3 text-right whitespace-nowrap">Total 5 Mapel</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Rata-rata</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Selisih #1</th>
                <th className="py-3 pl-3 pr-4 text-right whitespace-nowrap">Persentil</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    Peserta tidak ditemukan. Coba kata kunci lain.
                  </td>
                </tr>
              ) : (
                pageRows.map((s) => {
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
                          metricMode === 'total'
                            ? 'font-bold text-[#0F2744]'
                            : 'font-medium text-slate-700'
                        }`}
                      >
                        {formatScore(s.totalNilai)}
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
            Halaman {currentPage} / {totalPages} · {filtered.length} peserta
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
    </div>
  );
}
