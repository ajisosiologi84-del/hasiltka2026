export type UserRole = 'siswa' | 'guru' | 'admin';

export type Predikat = 'Istimewa' | 'Baik' | 'Memadai' | 'Kurang';

export type AuditAction =
  | 'SYNC_BULK'
  | 'CREATE_STUDENT'
  | 'UPDATE_STUDENT'
  | 'DELETE_STUDENT'
  | 'ADD_TEACHER'
  | 'REMOVE_TEACHER'
  | 'UPDATE_ROLE'
  | 'UNLINK_NISN';

export interface RawStudentRecord {
  noUrut: number;
  nomorPeserta: string;
  nisn: string;
  nama: string;
  ttl: string;
  bahasaIndonesia: number;
  bahasaIndonesiaPredikat: Predikat;
  bahasaInggris: number;
  bahasaInggrisPredikat: Predikat;
  matematika: number;
  matematikaPredikat: Predikat;
  pilihan1Mapel: string;
  pilihan1Nilai: number;
  pilihan1Predikat: Predikat;
  pilihan2Mapel: string;
  pilihan2Nilai: number;
  pilihan2Predikat: Predikat;
  keterangan: string;
}

export interface StudentRecord extends RawStudentRecord {
  rataRata: number;
  updatedAt?: unknown;
}

export interface StudentClaim {
  claimKey: string;
  nisn: string;
  nomorPeserta: string;
  noUrut: number;
  nama: string;
  ttl: string;
  bahasaIndonesia: number;
  bahasaIndonesiaPredikat: Predikat;
  bahasaInggris: number;
  bahasaInggrisPredikat: Predikat;
  matematika: number;
  matematikaPredikat: Predikat;
  pilihan1Mapel: string;
  pilihan1Nilai: number;
  pilihan1Predikat: Predikat;
  pilihan2Mapel: string;
  pilihan2Nilai: number;
  pilihan2Predikat: Predikat;
  rataRata: number;
  keterangan: string;
  updatedAt?: unknown;
}

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  linkedNisn?: string;
  linkedClaimKey?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherAllowlistEntry {
  email: string;
  nama: string;
  mapel: string;
  addedBy: string;
  createdAt?: unknown;
}

export interface SchoolMeta {
  npsn: string;
  namaSekolah: string;
  provinsi: string;
  kotaKabupaten: string;
  kepalaSekolah: string;
  nipKepalaSekolah: string;
  totalPeserta: number;
  avgBahasaIndonesia: number;
  avgBahasaInggris: number;
  avgMatematika: number;
  avgKeseluruhan: number;
  maxRataRata: number;
  minRataRata: number;
  avgPilihanMapel?: Record<string, number>;
  sortedTotals?: number[];
  printedAt: string;
  syncedAt?: unknown;
  syncedBy: string;
}

export interface RankedStudent extends StudentRecord {
  totalNilai: number;
  rank: number;
  percentileTop: number;
  gapFromFirst: number;
}

export interface PersonalRankResult {
  rank: number;
  totalPeserta: number;
  totalNilai: number;
  rataRata: number;
  percentileTop: number;
  top1Total: number;
  top10Total: number;
  avgSchoolTotal: number;
  gapFromFirst: number;
  gapToTop10: number;
  isTop10: boolean;
}

export interface IstimewaRankedStudent extends StudentRecord {
  istimewaCount: number;
  baikCount: number;
  istimewaMapels: string[];
  totalNilai: number;
  rank: number;
}

export interface SubjectTopEntry {
  rank: number;
  nilai: number;
  predikat: Predikat;
  student: StudentRecord;
}

export interface SubjectLeaderboard {
  mapel: string;
  kelompok: 'Wajib' | 'Pilihan';
  pesertaCount: number;
  rataRata: number;
  top3: SubjectTopEntry[];
}

export interface AuditLog {
  id?: string;
  action: AuditAction;
  summary: string;
  actorUid: string;
  actorEmail: string;
  createdAt?: unknown;
}

export const BOOTSTRAPPED_ADMIN_EMAIL = 'ajisosiologi84@gmail.com';

export const PDF_DOCUMENT_URL =
  '/assets/aistudio/DKHTKA_U05070005_20535465_23122026143856_a86233a7.pdf';

/** Validation constants mirrored verbatim from firebase-blueprint.json */
export const VALIDATION = {
  ID_PATTERN: /^[a-zA-Z0-9_\-]+$/,
  NISN_PATTERN: /^[0-9]+$/,
  NOMOR_PESERTA_PATTERN: /^[A-Z0-9\-]+$/,
  EMAIL_PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  MAX_NAME_LEN: 120,
  MAX_TTL_LEN: 120,
  MAX_MAPEL_LEN: 80,
  MAX_KET_LEN: 160,
  MAX_EMAIL_LEN: 160,
  MAX_SUMMARY_LEN: 240,
  MIN_SCORE: 0,
  MAX_SCORE: 1000,
  PREDIKAT_LIST: ['Istimewa', 'Baik', 'Memadai', 'Kurang'] as const,
};

export const ELECTIVE_SUBJECTS = [
  'Antropologi',
  'Bahasa Indonesia Tingkat Lanjut',
  'Bahasa Inggris Tingkat Lanjut',
  'Bahasa Jepang',
  'Biologi',
  'Ekonomi',
  'Fisika',
  'Geografi',
  'Kimia',
  'Matematika Tingkat Lanjut',
  'Pendidikan Pancasila dan Kewarganegaraan',
  'Sejarah',
  'Sosiologi',
] as const;

export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeTotalScore(
  s: Pick<
    RawStudentRecord,
    'bahasaIndonesia' | 'bahasaInggris' | 'matematika' | 'pilihan1Nilai' | 'pilihan2Nilai'
  >
): number {
  return round2(
    s.bahasaIndonesia +
      s.bahasaInggris +
      s.matematika +
      s.pilihan1Nilai +
      s.pilihan2Nilai
  );
}

export function computeAverage(
  s: Pick<
    RawStudentRecord,
    'bahasaIndonesia' | 'bahasaInggris' | 'matematika' | 'pilihan1Nilai' | 'pilihan2Nilai'
  >
): number {
  return round2(computeTotalScore(s) / 5);
}

export function computeRankedStudents(students: StudentRecord[]): RankedStudent[] {
  const withTotals = students.map((s) => ({
    ...s,
    totalNilai: computeTotalScore(s),
  }));

  withTotals.sort((a, b) => {
    if (b.totalNilai !== a.totalNilai) return b.totalNilai - a.totalNilai;
    return a.noUrut - b.noUrut;
  });

  const top1 = withTotals[0]?.totalNilai ?? 0;
  const totalCount = Math.max(withTotals.length, 1);

  let currentRank = 1;
  return withTotals.map((item, idx) => {
    if (idx > 0 && item.totalNilai < withTotals[idx - 1].totalNilai) {
      currentRank = idx + 1;
    }
    const percentileTop = round2((currentRank / totalCount) * 100);
    return {
      ...item,
      rank: currentRank,
      percentileTop,
      gapFromFirst: round2(Math.max(0, top1 - item.totalNilai)),
    };
  });
}

export function computePersonalRankFromTotals(
  student: Pick<
    RawStudentRecord,
    'bahasaIndonesia' | 'bahasaInggris' | 'matematika' | 'pilihan1Nilai' | 'pilihan2Nilai'
  >,
  sortedTotalsDesc: number[]
): PersonalRankResult {
  const totalNilai = computeTotalScore(student);
  const rataRata = round2(totalNilai / 5);
  const list = [...sortedTotalsDesc].sort((a, b) => b - a);
  const totalPeserta = Math.max(list.length, 1);

  const strictlyHigher = list.filter((v) => v > totalNilai + 0.001).length;
  const rank = strictlyHigher + 1;
  const top1Total = list[0] ?? totalNilai;
  const top10Total = list[Math.min(9, list.length - 1)] ?? totalNilai;
  const avgSchoolTotal =
    list.length > 0 ? round2(list.reduce((a, b) => a + b, 0) / list.length) : totalNilai;

  return {
    rank,
    totalPeserta,
    totalNilai,
    rataRata,
    percentileTop: round2((rank / totalPeserta) * 100),
    top1Total: round2(top1Total),
    top10Total: round2(top10Total),
    avgSchoolTotal,
    gapFromFirst: round2(Math.max(0, top1Total - totalNilai)),
    gapToTop10: round2(Math.max(0, top10Total - totalNilai)),
    isTop10: rank <= 10,
  };
}

export function computeIstimewaRanking(students: StudentRecord[]): IstimewaRankedStudent[] {
  const enriched = students.map((s) => {
    const items: Array<[string, Predikat]> = [
      ['B. Indonesia', s.bahasaIndonesiaPredikat],
      ['B. Inggris', s.bahasaInggrisPredikat],
      ['Matematika', s.matematikaPredikat],
      [s.pilihan1Mapel, s.pilihan1Predikat],
      [s.pilihan2Mapel, s.pilihan2Predikat],
    ];
    const istimewaMapels = items.filter(([, p]) => p === 'Istimewa').map(([name]) => name);
    const baikCount = items.filter(([, p]) => p === 'Baik').length;
    return {
      ...s,
      istimewaCount: istimewaMapels.length,
      baikCount,
      istimewaMapels,
      totalNilai: computeTotalScore(s),
    };
  });

  enriched.sort((a, b) => {
    if (b.istimewaCount !== a.istimewaCount) return b.istimewaCount - a.istimewaCount;
    if (b.baikCount !== a.baikCount) return b.baikCount - a.baikCount;
    if (b.totalNilai !== a.totalNilai) return b.totalNilai - a.totalNilai;
    return a.noUrut - b.noUrut;
  });

  let currentRank = 1;
  return enriched.map((item, idx) => {
    if (idx > 0) {
      const prev = enriched[idx - 1];
      if (
        item.istimewaCount < prev.istimewaCount ||
        (item.istimewaCount === prev.istimewaCount && item.baikCount < prev.baikCount) ||
        (item.istimewaCount === prev.istimewaCount &&
          item.baikCount === prev.baikCount &&
          item.totalNilai < prev.totalNilai)
      ) {
        currentRank = idx + 1;
      }
    }
    return {
      ...item,
      rank: currentRank,
    };
  });
}

export function computeSubjectLeaderboards(students: StudentRecord[]): SubjectLeaderboard[] {
  if (students.length === 0) return [];

  const buckets = new Map<
    string,
    { kelompok: 'Wajib' | 'Pilihan'; entries: Array<{ student: StudentRecord; nilai: number; predikat: Predikat; total: number }> }
  >();

  const pushEntry = (
    mapel: string,
    kelompok: 'Wajib' | 'Pilihan',
    student: StudentRecord,
    nilai: number,
    predikat: Predikat,
    total: number
  ) => {
    let bucket = buckets.get(mapel);
    if (!bucket) {
      bucket = { kelompok, entries: [] };
      buckets.set(mapel, bucket);
    }
    bucket.entries.push({ student, nilai, predikat, total });
  };

  for (const s of students) {
    const total = computeTotalScore(s);
    pushEntry('Bahasa Indonesia', 'Wajib', s, s.bahasaIndonesia, s.bahasaIndonesiaPredikat, total);
    pushEntry('Bahasa Inggris', 'Wajib', s, s.bahasaInggris, s.bahasaInggrisPredikat, total);
    pushEntry('Matematika', 'Wajib', s, s.matematika, s.matematikaPredikat, total);
    pushEntry(s.pilihan1Mapel, 'Pilihan', s, s.pilihan1Nilai, s.pilihan1Predikat, total);
    pushEntry(s.pilihan2Mapel, 'Pilihan', s, s.pilihan2Nilai, s.pilihan2Predikat, total);
  }

  const orderedNames = [
    'Bahasa Indonesia',
    'Bahasa Inggris',
    'Matematika',
    ...ELECTIVE_SUBJECTS.filter((name) => buckets.has(name)),
    ...Array.from(buckets.keys()).filter(
      (k) =>
        k !== 'Bahasa Indonesia' &&
        k !== 'Bahasa Inggris' &&
        k !== 'Matematika' &&
        !(ELECTIVE_SUBJECTS as readonly string[]).includes(k)
    ),
  ];

  return orderedNames
    .filter((name) => buckets.has(name))
    .map((mapel) => {
      const bucket = buckets.get(mapel)!;
      const sorted = [...bucket.entries].sort((a, b) => {
        if (b.nilai !== a.nilai) return b.nilai - a.nilai;
        if (b.total !== a.total) return b.total - a.total;
        return a.student.noUrut - b.student.noUrut;
      });

      const sum = sorted.reduce((acc, item) => acc + item.nilai, 0);
      let currentRank = 1;
      const rankedEntries: SubjectTopEntry[] = sorted.slice(0, 3).map((item, idx) => {
        if (idx > 0 && item.nilai < sorted[idx - 1].nilai) {
          currentRank = idx + 1;
        }
        return {
          rank: currentRank,
          nilai: item.nilai,
          predikat: item.predikat,
          student: item.student,
        };
      });

      return {
        mapel,
        kelompok: bucket.kelompok,
        pesertaCount: sorted.length,
        rataRata: round2(sum / sorted.length),
        top3: rankedEntries,
      };
    });
}

export function buildClaimKey(nisn: string, nomorPeserta: string): string {
  return `${nisn.trim()}_${nomorPeserta.trim().toUpperCase()}`;
}

export function formatScore(value: number): string {
  return value.toFixed(2);
}

export function formatTimestamp(ts: unknown): string {
  if (!ts) return '—';
  if (typeof ts === 'string') return ts;
  if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: () => Date }).toDate === 'function') {
    const d = (ts as { toDate: () => Date }).toDate();
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(d);
  }
  return '—';
}

export function exportStudentsToCsv(students: StudentRecord[], filename = 'DKHTKA_2026_SMAN2_Pasuruan.csv'): void {
  const ranked = computeRankedStudents(students);
  const rankMap = new Map(ranked.map((r) => [r.nisn, r]));

  const headers = [
    'Peringkat',
    'No Urut',
    'Nomor Peserta',
    'NISN',
    'Nama Peserta',
    'Tempat Tanggal Lahir',
    'Bahasa Indonesia',
    'Predikat B. Indonesia',
    'Bahasa Inggris',
    'Predikat B. Inggris',
    'Matematika',
    'Predikat Matematika',
    'Pilihan 1 Mapel',
    'Pilihan 1 Nilai',
    'Predikat Pilihan 1',
    'Pilihan 2 Mapel',
    'Pilihan 2 Nilai',
    'Predikat Pilihan 2',
    'Total 5 Mapel',
    'Rata-rata 5 Mapel',
    'Keterangan',
  ];

  const escape = (val: string | number) => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = students.map((s) => {
    const r = rankMap.get(s.nisn);
    const total = r?.totalNilai ?? computeTotalScore(s);
    return [
      r?.rank ?? '',
      s.noUrut,
      s.nomorPeserta,
      `'${s.nisn}`,
      s.nama,
      s.ttl,
      s.bahasaIndonesia.toFixed(2),
      s.bahasaIndonesiaPredikat,
      s.bahasaInggris.toFixed(2),
      s.bahasaInggrisPredikat,
      s.matematika.toFixed(2),
      s.matematikaPredikat,
      s.pilihan1Mapel,
      s.pilihan1Nilai.toFixed(2),
      s.pilihan1Predikat,
      s.pilihan2Mapel,
      s.pilihan2Nilai.toFixed(2),
      s.pilihan2Predikat,
      total.toFixed(2),
      s.rataRata.toFixed(2),
      s.keterangan,
    ]
      .map(escape)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
