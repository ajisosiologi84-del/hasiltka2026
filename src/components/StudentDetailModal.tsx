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
import { Award, Crown, Pencil, Printer, Trash2, Trophy, X } from 'lucide-react';
import { SCHOOL_INFO } from '../data/dkhtkaStudents';
import {
  computeTotalScore,
  formatScore,
  type SchoolMeta,
  type StudentRecord,
} from '../types/tka';
import { PredikatLabel } from './PredikatLabel';
import { SchoolCrest } from './SchoolCrest';

interface StudentDetailModalProps {
  student: StudentRecord;
  meta: SchoolMeta | null;
  rankInfo?: { rank: number; totalPeserta: number; totalNilai: number };
  isAdmin: boolean;
  onClose: () => void;
  onEdit: (student: StudentRecord) => void;
  onDelete: (student: StudentRecord) => void;
}

export function StudentDetailModal({
  student,
  meta,
  rankInfo,
  isAdmin,
  onClose,
  onEdit,
  onDelete,
}: StudentDetailModalProps) {
  const totalNilai = rankInfo?.totalNilai ?? computeTotalScore(student);
  const isTop10 = rankInfo ? rankInfo.rank <= 10 : false;
  const chartData = [
    {
      mapel: 'B. Indo',
      Siswa: student.bahasaIndonesia,
      Sekolah: meta?.avgBahasaIndonesia ?? 0,
    },
    {
      mapel: 'B. Inggris',
      Siswa: student.bahasaInggris,
      Sekolah: meta?.avgBahasaInggris ?? 0,
    },
    {
      mapel: 'Matematika',
      Siswa: student.matematika,
      Sekolah: meta?.avgMatematika ?? 0,
    },
    {
      mapel: 'Pilihan 1',
      Siswa: student.pilihan1Nilai,
      Sekolah: meta?.avgPilihanMapel?.[student.pilihan1Mapel] ?? meta?.avgKeseluruhan ?? 0,
    },
    {
      mapel: 'Pilihan 2',
      Siswa: student.pilihan2Nilai,
      Sekolah: meta?.avgPilihanMapel?.[student.pilihan2Mapel] ?? meta?.avgKeseluruhan ?? 0,
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={`Detail nilai ${student.nama}`}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <SchoolCrest className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <p className="text-xs text-slate-500">
                No. Urut {student.noUrut} · NISN {student.nisn}
              </p>
              <h2 className="text-base font-bold text-slate-900 truncate">
                {student.nama}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail nilai"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          {rankInfo && (
            <div
              className={`rounded-xl p-4 flex flex-wrap items-center justify-between gap-4 ${
                isTop10
                  ? 'rank-sheen rank-sheen-dark bg-[#0F2744] text-white'
                  : 'bg-slate-50 border border-slate-200 text-slate-900'
              }`}
            >
              <div className="flex items-center gap-3">
                {rankInfo.rank === 1 ? (
                  <Crown className="w-6 h-6 text-amber-300 shrink-0 animate-crown-pulse" />
                ) : rankInfo.rank <= 3 ? (
                  <Trophy className="w-6 h-6 text-amber-300 shrink-0" />
                ) : isTop10 ? (
                  <Award className="w-6 h-6 text-amber-300 shrink-0" />
                ) : (
                  <Award className="w-5 h-5 text-[#1E3A5F] shrink-0" />
                )}
                <div>
                  <p className={`text-xs ${isTop10 ? 'text-slate-300' : 'text-slate-500'}`}>
                    Peringkat Angkatan {isTop10 ? '· Top 10 Terbaik' : ''}
                  </p>
                  <p className="text-xl font-mono font-bold tabular-nums">
                    #{rankInfo.rank}{' '}
                    <span className={`text-xs font-normal ${isTop10 ? 'text-slate-300' : 'text-slate-500'}`}>
                      dari {rankInfo.totalPeserta} peserta
                    </span>
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className={`text-xs ${isTop10 ? 'text-slate-300' : 'text-slate-500'}`}>
                  Total 5 Mata Pelajaran
                </p>
                <p className={`text-xl font-mono font-bold tabular-nums ${isTop10 ? 'text-amber-300' : 'text-[#0F2744]'}`}>
                  {formatScore(totalNilai)}
                </p>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pb-5 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Nomor Peserta</p>
              <p className="font-mono tabular-nums font-medium text-slate-900 mt-0.5">
                {student.nomorPeserta}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Tempat, Tanggal Lahir</p>
              <p className="text-slate-900 mt-0.5">{student.ttl}</p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Rata-rata 5 Mata Pelajaran</p>
              <p className="text-xl font-mono font-semibold tabular-nums text-[#0F2744] mt-0.5">
                {formatScore(student.rataRata)}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Nilai 5 Mata Pelajaran</p>
              <p className="text-xl font-mono font-semibold tabular-nums text-[#0F2744] mt-0.5">
                {formatScore(totalNilai)}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500 font-medium">
                  <th className="py-2 pr-3">Kelompok</th>
                  <th className="py-2 pr-3">Mata Pelajaran</th>
                  <th className="py-2 px-3 text-right">Nilai</th>
                  <th className="py-2 pl-3 text-right">Predikat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 pr-3 text-slate-500">Wajib</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">Bahasa Indonesia</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                    {formatScore(student.bahasaIndonesia)}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <PredikatLabel predikat={student.bahasaIndonesiaPredikat} />
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-slate-500">Wajib</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">Bahasa Inggris</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                    {formatScore(student.bahasaInggris)}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <PredikatLabel predikat={student.bahasaInggrisPredikat} />
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-slate-500">Wajib</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">Matematika</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                    {formatScore(student.matematika)}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <PredikatLabel predikat={student.matematikaPredikat} />
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-slate-500">Pilihan 1</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">{student.pilihan1Mapel}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                    {formatScore(student.pilihan1Nilai)}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <PredikatLabel predikat={student.pilihan1Predikat} />
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 text-slate-500">Pilihan 2</td>
                  <td className="py-2.5 pr-3 font-medium text-slate-900">{student.pilihan2Mapel}</td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                    {formatScore(student.pilihan2Nilai)}
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <PredikatLabel predikat={student.pilihan2Predikat} />
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {meta && (
            <div className="no-print pt-2">
              <p className="text-xs font-medium text-slate-600 mb-2">
                Perbandingan Nilai vs Rata-rata {SCHOOL_INFO.namaSekolah}
              </p>
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                    <XAxis dataKey="mapel" tick={{ fontSize: 11, fill: '#475569' }} />
                    <YAxis domain={[0, 850]} tick={{ fontSize: 10, fill: '#64748B' }} />
                    <Tooltip
                      formatter={(val: unknown, name: unknown) => [
                        typeof val === 'number' ? val.toFixed(2) : String(val),
                        name === 'Siswa' ? 'Nilai Peserta' : 'Rata-rata Sekolah',
                      ]}
                      contentStyle={{ fontSize: '12px', borderRadius: '8px', borderColor: '#CBD5E1' }}
                    />
                    <Legend
                      formatter={(v) => (v === 'Siswa' ? 'Nilai Peserta' : 'Rata-rata Sekolah')}
                      wrapperStyle={{ fontSize: '11px' }}
                    />
                    <Bar dataKey="Siswa" fill="#0F2744" radius={[3, 3, 0, 0]} maxBarSize={36} />
                    <Bar dataKey="Sekolah" fill="#94A3B8" radius={[3, 3, 0, 0]} maxBarSize={36} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}

          <div className="no-print flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-200">
            <div className="flex items-center gap-2">
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={() => onEdit(student)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Edit Nilai</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDelete(student)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus</span>
                  </button>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F2744] hover:bg-[#1E3A5F] rounded-lg transition-colors"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Kartu Nilai</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
