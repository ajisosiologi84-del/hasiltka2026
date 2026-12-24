import rawData from './dkhtkaRaw.json';
import {
  computeAverage,
  computeTotalScore,
  round2,
  type RawStudentRecord,
  type SchoolMeta,
  type StudentRecord,
} from '../types/tka';

export const SCHOOL_INFO = {
  provinsi: '05 - JAWA TIMUR',
  kotaKabupaten: '07 - KOTA PASURUAN',
  satuanPendidikan: '0005 - SMA NEGERI 2 PASURUAN',
  namaSekolah: 'SMA NEGERI 2 PASURUAN',
  npsn: '20535465',
  kepalaSekolah: 'TRISNURINI TANTRIANINGRUM, S.Pd., M.M.',
  nipKepalaSekolah: '196703241990032001',
  printedAt: 'Rabu, 23 Desember 2026 Jam 14:38:56',
  printedBy: 'U05070005',
  sourceUrl: 'https://tka.kemendikdasmen.go.id',
} as const;

export const SEED_STUDENTS: StudentRecord[] = (rawData as RawStudentRecord[]).map((row) => ({
  ...row,
  rataRata: computeAverage(row),
}));

export const SEED_SORTED_TOTALS: number[] = SEED_STUDENTS.map((s) =>
  computeTotalScore(s)
).sort((a, b) => b - a);

export function computeSchoolMeta(
  students: StudentRecord[],
  syncedBy: string
): Omit<SchoolMeta, 'syncedAt'> {
  const total = students.length;
  if (total === 0) {
    return {
      npsn: SCHOOL_INFO.npsn,
      namaSekolah: SCHOOL_INFO.namaSekolah,
      provinsi: SCHOOL_INFO.provinsi,
      kotaKabupaten: SCHOOL_INFO.kotaKabupaten,
      kepalaSekolah: SCHOOL_INFO.kepalaSekolah,
      nipKepalaSekolah: SCHOOL_INFO.nipKepalaSekolah,
      totalPeserta: 0,
      avgBahasaIndonesia: 0,
      avgBahasaInggris: 0,
      avgMatematika: 0,
      avgKeseluruhan: 0,
      maxRataRata: 0,
      minRataRata: 0,
      avgPilihanMapel: {},
      sortedTotals: [],
      printedAt: SCHOOL_INFO.printedAt,
      syncedBy,
    };
  }

  let sumBI = 0;
  let sumBE = 0;
  let sumMat = 0;
  let sumAvg = 0;
  let maxAvg = -Infinity;
  let minAvg = Infinity;

  const mapelSums: Record<string, { total: number; count: number }> = {};

  for (const s of students) {
    sumBI += s.bahasaIndonesia;
    sumBE += s.bahasaInggris;
    sumMat += s.matematika;
    sumAvg += s.rataRata;
    if (s.rataRata > maxAvg) maxAvg = s.rataRata;
    if (s.rataRata < minAvg) minAvg = s.rataRata;

    if (!mapelSums[s.pilihan1Mapel]) mapelSums[s.pilihan1Mapel] = { total: 0, count: 0 };
    mapelSums[s.pilihan1Mapel].total += s.pilihan1Nilai;
    mapelSums[s.pilihan1Mapel].count += 1;

    if (!mapelSums[s.pilihan2Mapel]) mapelSums[s.pilihan2Mapel] = { total: 0, count: 0 };
    mapelSums[s.pilihan2Mapel].total += s.pilihan2Nilai;
    mapelSums[s.pilihan2Mapel].count += 1;
  }

  const avgPilihanMapel: Record<string, number> = {};
  for (const [key, val] of Object.entries(mapelSums)) {
    avgPilihanMapel[key] = round2(val.total / val.count);
  }

  const sortedTotals = students
    .map((s) => computeTotalScore(s))
    .sort((a, b) => b - a);

  return {
    npsn: SCHOOL_INFO.npsn,
    namaSekolah: SCHOOL_INFO.namaSekolah,
    provinsi: SCHOOL_INFO.provinsi,
    kotaKabupaten: SCHOOL_INFO.kotaKabupaten,
    kepalaSekolah: SCHOOL_INFO.kepalaSekolah,
    nipKepalaSekolah: SCHOOL_INFO.nipKepalaSekolah,
    totalPeserta: total,
    avgBahasaIndonesia: round2(sumBI / total),
    avgBahasaInggris: round2(sumBE / total),
    avgMatematika: round2(sumMat / total),
    avgKeseluruhan: round2(sumAvg / total),
    maxRataRata: round2(maxAvg),
    minRataRata: round2(minAvg),
    avgPilihanMapel,
    sortedTotals,
    printedAt: SCHOOL_INFO.printedAt,
    syncedBy,
  };
}
