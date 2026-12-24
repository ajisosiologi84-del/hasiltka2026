import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  VALIDATION,
  buildClaimKey,
  computeAverage,
  type AuditAction,
  type AuditLog,
  type Predikat,
  type SchoolMeta,
  type StudentClaim,
  type StudentRecord,
  type TeacherAllowlistEntry,
  type UserProfile,
  type UserRole,
} from '../types/tka';
import { SEED_STUDENTS, computeSchoolMeta } from '../data/dkhtkaStudents';
import { db, handleFirestoreError, OperationType } from './firebase';

const META_DOC_ID = 'dkhtka_2026';

export function validateStudentInput(input: {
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
}): string | null {
  if (!Number.isInteger(input.noUrut) || input.noUrut < 1 || input.noUrut > 9999) {
    return 'No. Urut harus berupa bilangan bulat antara 1 dan 9999.';
  }
  const nopes = input.nomorPeserta.trim().toUpperCase();
  if (nopes.length < 10 || nopes.length > 32 || !VALIDATION.NOMOR_PESERTA_PATTERN.test(nopes)) {
    return 'Nomor Peserta tidak valid (10-32 karakter huruf kapital, angka, atau tanda hubung).';
  }
  const nisn = input.nisn.trim();
  if (nisn.length < 8 || nisn.length > 12 || !VALIDATION.NISN_PATTERN.test(nisn)) {
    return 'NISN harus berupa 8 hingga 12 digit angka.';
  }
  if (input.nama.trim().length < 2 || input.nama.trim().length > VALIDATION.MAX_NAME_LEN) {
    return 'Nama peserta wajib diisi (2-120 karakter).';
  }
  if (input.ttl.trim().length < 4 || input.ttl.trim().length > VALIDATION.MAX_TTL_LEN) {
    return 'Tempat, tanggal lahir wajib diisi (4-120 karakter).';
  }
  const scoreFields: Array<[string, number, Predikat]> = [
    ['Bahasa Indonesia', input.bahasaIndonesia, input.bahasaIndonesiaPredikat],
    ['Bahasa Inggris', input.bahasaInggris, input.bahasaInggrisPredikat],
    ['Matematika', input.matematika, input.matematikaPredikat],
    ['Pilihan 1', input.pilihan1Nilai, input.pilihan1Predikat],
    ['Pilihan 2', input.pilihan2Nilai, input.pilihan2Predikat],
  ];
  for (const [label, score, pred] of scoreFields) {
    if (typeof score !== 'number' || Number.isNaN(score) || score < VALIDATION.MIN_SCORE || score > VALIDATION.MAX_SCORE) {
      return `Nilai ${label} harus berada antara 0 dan 1000.`;
    }
    if (!VALIDATION.PREDIKAT_LIST.includes(pred)) {
      return `Predikat ${label} tidak valid.`;
    }
  }
  if (input.pilihan1Mapel.trim().length < 2 || input.pilihan1Mapel.trim().length > VALIDATION.MAX_MAPEL_LEN) {
    return 'Mata pelajaran Pilihan 1 wajib diisi.';
  }
  if (input.pilihan2Mapel.trim().length < 2 || input.pilihan2Mapel.trim().length > VALIDATION.MAX_MAPEL_LEN) {
    return 'Mata pelajaran Pilihan 2 wajib diisi.';
  }
  if (input.keterangan.trim().length > VALIDATION.MAX_KET_LEN) {
    return 'Keterangan maksimal 160 karakter.';
  }
  return null;
}

function toStudentPayload(s: StudentRecord) {
  return {
    noUrut: Math.round(s.noUrut),
    nomorPeserta: s.nomorPeserta.trim().toUpperCase(),
    nisn: s.nisn.trim(),
    nama: s.nama.trim().slice(0, VALIDATION.MAX_NAME_LEN),
    ttl: s.ttl.trim().slice(0, VALIDATION.MAX_TTL_LEN),
    bahasaIndonesia: s.bahasaIndonesia,
    bahasaIndonesiaPredikat: s.bahasaIndonesiaPredikat,
    bahasaInggris: s.bahasaInggris,
    bahasaInggrisPredikat: s.bahasaInggrisPredikat,
    matematika: s.matematika,
    matematikaPredikat: s.matematikaPredikat,
    pilihan1Mapel: s.pilihan1Mapel.trim().slice(0, VALIDATION.MAX_MAPEL_LEN),
    pilihan1Nilai: s.pilihan1Nilai,
    pilihan1Predikat: s.pilihan1Predikat,
    pilihan2Mapel: s.pilihan2Mapel.trim().slice(0, VALIDATION.MAX_MAPEL_LEN),
    pilihan2Nilai: s.pilihan2Nilai,
    pilihan2Predikat: s.pilihan2Predikat,
    rataRata: computeAverage(s),
    keterangan: (s.keterangan || '').trim().slice(0, VALIDATION.MAX_KET_LEN),
    updatedAt: serverTimestamp(),
  };
}

function toClaimPayload(s: StudentRecord) {
  const nopes = s.nomorPeserta.trim().toUpperCase();
  const nisn = s.nisn.trim();
  const claimKey = buildClaimKey(nisn, nopes);
  return {
    claimKey,
    nisn,
    nomorPeserta: nopes,
    noUrut: Math.round(s.noUrut),
    nama: s.nama.trim().slice(0, VALIDATION.MAX_NAME_LEN),
    ttl: s.ttl.trim().slice(0, VALIDATION.MAX_TTL_LEN),
    bahasaIndonesia: s.bahasaIndonesia,
    bahasaIndonesiaPredikat: s.bahasaIndonesiaPredikat,
    bahasaInggris: s.bahasaInggris,
    bahasaInggrisPredikat: s.bahasaInggrisPredikat,
    matematika: s.matematika,
    matematikaPredikat: s.matematikaPredikat,
    pilihan1Mapel: s.pilihan1Mapel.trim().slice(0, VALIDATION.MAX_MAPEL_LEN),
    pilihan1Nilai: s.pilihan1Nilai,
    pilihan1Predikat: s.pilihan1Predikat,
    pilihan2Mapel: s.pilihan2Mapel.trim().slice(0, VALIDATION.MAX_MAPEL_LEN),
    pilihan2Nilai: s.pilihan2Nilai,
    pilihan2Predikat: s.pilihan2Predikat,
    rataRata: computeAverage(s),
    keterangan: (s.keterangan || '').trim().slice(0, VALIDATION.MAX_KET_LEN),
    updatedAt: serverTimestamp(),
  };
}

export async function ensureUserProfile(user: User): Promise<UserProfile> {
  const emailLower = (user.email || '').trim().toLowerCase();
  const profileRef = doc(db, 'user_profiles', user.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `user_profiles/${user.uid}`);
  }

  let isAllowlisted = false;
  if (emailLower && user.emailVerified && emailLower !== BOOTSTRAPPED_ADMIN_EMAIL) {
    try {
      const allowSnap = await getDoc(doc(db, 'teacher_allowlist', emailLower));
      isAllowlisted = allowSnap.exists();
    } catch {
      isAllowlisted = false;
    }
  }

  if (existingSnap && existingSnap.exists()) {
    const profile = existingSnap.data() as UserProfile;
    // Upgrade allowlisted teacher automatically if currently siswa
    if (profile.role === 'siswa' && isAllowlisted) {
      try {
        await updateDoc(profileRef, {
          role: 'guru',
          updatedAt: serverTimestamp(),
        });
        return { ...profile, role: 'guru' };
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, `user_profiles/${user.uid}`);
      }
    }
    return profile;
  }

  const isBootstrappedAdmin =
    user.emailVerified && emailLower === BOOTSTRAPPED_ADMIN_EMAIL;

  let role: UserRole = 'siswa';
  if (isBootstrappedAdmin) {
    role = 'admin';
  } else if (isAllowlisted) {
    role = 'guru';
  }

  const displayName = (user.displayName || emailLower.split('@')[0] || 'Pengguna')
    .trim()
    .slice(0, VALIDATION.MAX_NAME_LEN);

  const newProfileData = {
    uid: user.uid,
    email: emailLower,
    displayName,
    role,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(profileRef, newProfileData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `user_profiles/${user.uid}`);
  }

  return {
    uid: user.uid,
    email: emailLower,
    displayName,
    role,
  };
}

export async function getSchoolMeta(): Promise<SchoolMeta | null> {
  const path = `school_meta/${META_DOC_ID}`;
  try {
    const snap = await getDoc(doc(db, 'school_meta', META_DOC_ID));
    if (!snap.exists()) return null;
    return snap.data() as SchoolMeta;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllStudents(): Promise<StudentRecord[]> {
  const path = 'students';
  try {
    const q = query(collection(db, 'students'), orderBy('noUrut', 'asc'), limit(450));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StudentRecord);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStudentByNisn(nisn: string): Promise<StudentRecord | null> {
  const cleanNisn = nisn.trim();
  const path = `students/${cleanNisn}`;
  try {
    const snap = await getDoc(doc(db, 'students', cleanNisn));
    if (!snap.exists()) return null;
    return snap.data() as StudentRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function verifyAndLinkStudentClaim(
  uid: string,
  nisn: string,
  nomorPeserta: string
): Promise<{ claim: StudentClaim | null; notFound: boolean }> {
  const cleanNisn = nisn.trim();
  const cleanNoPes = nomorPeserta.trim().toUpperCase();
  const claimKey = buildClaimKey(cleanNisn, cleanNoPes);
  const path = `student_claims/${claimKey}`;

  let snap;
  try {
    snap = await getDoc(doc(db, 'student_claims', claimKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap || !snap.exists()) {
    return { claim: null, notFound: true };
  }

  const claim = snap.data() as StudentClaim;
  if (claim.nisn !== cleanNisn || claim.nomorPeserta !== cleanNoPes) {
    return { claim: null, notFound: true };
  }

  try {
    await updateDoc(doc(db, 'user_profiles', uid), {
      linkedNisn: cleanNisn,
      linkedClaimKey: claimKey,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `user_profiles/${uid}`);
  }

  return { claim, notFound: false };
}

export async function logAdminAction(
  actor: UserProfile,
  action: AuditAction,
  summary: string
): Promise<void> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `audit_logs/${logId}`;
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      action,
      summary: summary.trim().slice(0, VALIDATION.MAX_SUMMARY_LEN),
      actorUid: actor.uid,
      actorEmail: actor.email,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function syncAllSeedStudentsToFirestore(
  actor: UserProfile,
  onProgress: (done: number, total: number) => void
): Promise<SchoolMeta> {
  const total = SEED_STUDENTS.length;
  const chunkSize = 100; // 100 students = 200 writes per batch (well below 500 limit)

  for (let i = 0; i < total; i += chunkSize) {
    const slice = SEED_STUDENTS.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const student of slice) {
      const sRef = doc(db, 'students', student.nisn);
      const claimKey = buildClaimKey(student.nisn, student.nomorPeserta);
      const cRef = doc(db, 'student_claims', claimKey);
      batch.set(sRef, toStudentPayload(student));
      batch.set(cRef, toClaimPayload(student));
    }
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'students_batch_sync');
    }
    onProgress(Math.min(i + slice.length, total), total);
  }

  const metaBase = computeSchoolMeta(SEED_STUDENTS, actor.uid);
  try {
    await setDoc(doc(db, 'school_meta', META_DOC_ID), {
      ...metaBase,
      syncedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `school_meta/${META_DOC_ID}`);
  }

  await logAdminAction(
    actor,
    'SYNC_BULK',
    `Sinkronisasi ${total} data peserta DKHTKA 2026 ke Firestore selesai.`
  );

  return {
    ...metaBase,
    syncedAt: new Date().toISOString(),
  };
}

export async function refreshSchoolMetaFromStudents(
  students: StudentRecord[],
  actorUid: string
): Promise<SchoolMeta> {
  const metaBase = computeSchoolMeta(students, actorUid);
  try {
    await setDoc(doc(db, 'school_meta', META_DOC_ID), {
      ...metaBase,
      syncedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `school_meta/${META_DOC_ID}`);
  }
  return {
    ...metaBase,
    syncedAt: new Date().toISOString(),
  };
}

export async function saveStudentRecord(
  actor: UserProfile,
  student: StudentRecord,
  isNew: boolean,
  allStudentsAfter: StudentRecord[],
  previousNomorPeserta?: string
): Promise<SchoolMeta> {
  const err = validateStudentInput(student);
  if (err) throw new Error(err);

  const normalized: StudentRecord = {
    ...student,
    nomorPeserta: student.nomorPeserta.trim().toUpperCase(),
    nisn: student.nisn.trim(),
    nama: student.nama.trim(),
    ttl: student.ttl.trim(),
    pilihan1Mapel: student.pilihan1Mapel.trim(),
    pilihan2Mapel: student.pilihan2Mapel.trim(),
    keterangan: (student.keterangan || '').trim(),
    rataRata: computeAverage(student),
  };

  const batch = writeBatch(db);
  batch.set(doc(db, 'students', normalized.nisn), toStudentPayload(normalized));

  const newClaimKey = buildClaimKey(normalized.nisn, normalized.nomorPeserta);
  batch.set(doc(db, 'student_claims', newClaimKey), toClaimPayload(normalized));

  if (!isNew && previousNomorPeserta && previousNomorPeserta.toUpperCase() !== normalized.nomorPeserta) {
    const oldClaimKey = buildClaimKey(normalized.nisn, previousNomorPeserta);
    batch.delete(doc(db, 'student_claims', oldClaimKey));
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `students/${normalized.nisn}`);
  }

  const updatedMeta = await refreshSchoolMetaFromStudents(allStudentsAfter, actor.uid);

  await logAdminAction(
    actor,
    isNew ? 'CREATE_STUDENT' : 'UPDATE_STUDENT',
    `${isNew ? 'Menambah' : 'Memperbarui'} data ${normalized.nama} (NISN ${normalized.nisn}).`
  );

  return updatedMeta;
}

export async function deleteStudentRecord(
  actor: UserProfile,
  student: StudentRecord,
  remainingStudents: StudentRecord[]
): Promise<SchoolMeta> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'students', student.nisn));
  const claimKey = buildClaimKey(student.nisn, student.nomorPeserta);
  batch.delete(doc(db, 'student_claims', claimKey));

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${student.nisn}`);
  }

  const updatedMeta = await refreshSchoolMetaFromStudents(remainingStudents, actor.uid);

  await logAdminAction(
    actor,
    'DELETE_STUDENT',
    `Menghapus data ${student.nama} (NISN ${student.nisn}).`
  );

  return updatedMeta;
}

export async function fetchTeacherAllowlist(): Promise<TeacherAllowlistEntry[]> {
  try {
    const q = query(collection(db, 'teacher_allowlist'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as TeacherAllowlistEntry)
      .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'teacher_allowlist');
  }
}

export async function addTeacherAllowlistEntry(
  actor: UserProfile,
  email: string,
  nama: string,
  mapel: string
): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  if (!VALIDATION.EMAIL_PATTERN.test(emailLower) || emailLower.length > VALIDATION.MAX_EMAIL_LEN) {
    throw new Error('Format email Google Guru tidak valid.');
  }
  if (nama.trim().length < 2 || nama.trim().length > VALIDATION.MAX_NAME_LEN) {
    throw new Error('Nama Guru wajib diisi (2-120 karakter).');
  }
  if (mapel.trim().length > VALIDATION.MAX_MAPEL_LEN) {
    throw new Error('Mata pelajaran maksimal 80 karakter.');
  }

  try {
    await setDoc(doc(db, 'teacher_allowlist', emailLower), {
      email: emailLower,
      nama: nama.trim(),
      mapel: mapel.trim(),
      addedBy: actor.uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teacher_allowlist/${emailLower}`);
  }

  await logAdminAction(
    actor,
    'ADD_TEACHER',
    `Menambahkan akses Guru untuk ${nama.trim()} (${emailLower}).`
  );
}

export async function removeTeacherAllowlistEntry(
  actor: UserProfile,
  email: string
): Promise<void> {
  const emailLower = email.trim().toLowerCase();
  try {
    await deleteDoc(doc(db, 'teacher_allowlist', emailLower));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teacher_allowlist/${emailLower}`);
  }

  await logAdminAction(
    actor,
    'REMOVE_TEACHER',
    `Menghapus akses Guru untuk ${emailLower}.`
  );
}

export async function fetchAllUserProfiles(): Promise<UserProfile[]> {
  try {
    const q = query(collection(db, 'user_profiles'), limit(200));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .sort((a, b) => a.email.localeCompare(b.email, 'id'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'user_profiles');
  }
}

export async function updateUserRoleByAdmin(
  actor: UserProfile,
  target: UserProfile,
  newRole: UserRole
): Promise<void> {
  try {
    await updateDoc(doc(db, 'user_profiles', target.uid), {
      role: newRole,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `user_profiles/${target.uid}`);
  }

  await logAdminAction(
    actor,
    'UPDATE_ROLE',
    `Mengubah peran ${target.email} menjadi ${newRole.toUpperCase()}.`
  );
}

export async function unlinkUserNisnByAdmin(
  actor: UserProfile,
  target: UserProfile
): Promise<void> {
  try {
    await updateDoc(doc(db, 'user_profiles', target.uid), {
      linkedNisn: '',
      linkedClaimKey: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `user_profiles/${target.uid}`);
  }

  await logAdminAction(
    actor,
    'UNLINK_NISN',
    `Melepas tautan NISN dari akun ${target.email}.`
  );
}

export async function fetchAuditLogs(): Promise<AuditLog[]> {
  try {
    const q = query(collection(db, 'audit_logs'), orderBy('createdAt', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<AuditLog, 'id'>),
    }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'audit_logs');
  }
}
