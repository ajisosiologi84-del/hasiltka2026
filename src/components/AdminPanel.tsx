import { useEffect, useState } from 'react';
import {
  Database,
  RefreshCw,
  Trash2,
  Unlink,
  UserPlus,
} from 'lucide-react';
import { SEED_STUDENTS } from '../data/dkhtkaStudents';
import {
  addTeacherAllowlistEntry,
  fetchAllUserProfiles,
  fetchAuditLogs,
  fetchTeacherAllowlist,
  removeTeacherAllowlistEntry,
  unlinkUserNisnByAdmin,
  updateUserRoleByAdmin,
} from '../lib/firestoreService';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  formatTimestamp,
  type AuditLog,
  type SchoolMeta,
  type TeacherAllowlistEntry,
  type UserProfile,
  type UserRole,
} from '../types/tka';

interface AdminPanelProps {
  profile: UserProfile;
  meta: SchoolMeta | null;
  isSyncing: boolean;
  syncProgress: { done: number; total: number } | null;
  onSyncSeedData: () => Promise<void>;
}

export function AdminPanel({
  profile,
  meta,
  isSyncing,
  syncProgress,
  onSyncSeedData,
}: AdminPanelProps) {
  const [teachers, setTeachers] = useState<TeacherAllowlistEntry[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [teacherEmail, setTeacherEmail] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [teacherMapel, setTeacherMapel] = useState('');
  const [submittingTeacher, setSubmittingTeacher] = useState(false);

  const loadAdminData = async () => {
    setLoading(true);
    try {
      const [tList, uList, lList] = await Promise.all([
        fetchTeacherAllowlist(),
        fetchAllUserProfiles(),
        fetchAuditLogs(),
      ]);
      setTeachers(tList);
      setUsers(uList);
      setLogs(lList);
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal memuat data administrator.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, []);

  const handleAddTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmittingTeacher(true);
    try {
      await addTeacherAllowlistEntry(profile, teacherEmail, teacherName, teacherMapel);
      setTeacherEmail('');
      setTeacherName('');
      setTeacherMapel('');
      setFeedback({ type: 'ok', text: 'Email Guru berhasil ditambahkan ke daftar akses.' });
      await loadAdminData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menambahkan email Guru.',
      });
    } finally {
      setSubmittingTeacher(false);
    }
  };

  const handleRemoveTeacher = async (entry: TeacherAllowlistEntry) => {
    setFeedback(null);
    try {
      await removeTeacherAllowlistEntry(profile, entry.email);
      setFeedback({ type: 'ok', text: `Akses Guru untuk ${entry.email} telah dihapus.` });
      await loadAdminData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal menghapus akses Guru.',
      });
    }
  };

  const handleChangeRole = async (target: UserProfile, newRole: UserRole) => {
    setFeedback(null);
    try {
      await updateUserRoleByAdmin(profile, target, newRole);
      setFeedback({
        type: 'ok',
        text: `Peran ${target.email} diperbarui menjadi ${newRole.toUpperCase()}.`,
      });
      await loadAdminData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal mengubah peran pengguna.',
      });
    }
  };

  const handleUnlinkNisn = async (target: UserProfile) => {
    setFeedback(null);
    try {
      await unlinkUserNisnByAdmin(profile, target);
      setFeedback({
        type: 'ok',
        text: `Tautan NISN pada akun ${target.email} berhasil dilepas.`,
      });
      await loadAdminData();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Gagal melepas tautan NISN.',
      });
    }
  };

  const syncPct = syncProgress
    ? Math.round((syncProgress.done / Math.max(syncProgress.total, 1)) * 100)
    : 0;

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className={`p-3.5 rounded-lg border text-sm ${
            feedback.type === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Database Sync Section */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="max-w-xl">
            <h2 className="text-base font-semibold text-slate-900">
              Sinkronisasi Database DKHTKA 2026
            </h2>
            <p className="text-sm text-slate-600 mt-1 leading-relaxed">
              Impor seluruh {SEED_STUDENTS.length} data peserta resmi dari lampiran PDF
              DKHTKA SMA Negeri 2 Pasuruan ke database Firestore agar dapat diakses oleh
              Siswa (cek mandiri) dan Guru.
            </p>
            <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
              Status Firestore: {meta ? `${meta.totalPeserta} peserta tersinkron` : 'Belum disinkronkan'}
              {meta?.syncedAt ? ` · ${formatTimestamp(meta.syncedAt)}` : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={isSyncing}
            onClick={async () => {
              await onSyncSeedData();
              await loadAdminData();
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0F2744] hover:bg-[#1E3A5F] disabled:opacity-60 text-white text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <Database className="w-4 h-4 shrink-0" />
            <span>
              {isSyncing
                ? `Menyinkronkan ${syncProgress?.done ?? 0}/${syncProgress?.total ?? SEED_STUDENTS.length}...`
                : meta && meta.totalPeserta > 0
                  ? 'Sinkronkan Ulang 344 Data'
                  : 'Impor 344 Data DKHTKA'}
            </span>
          </button>
        </div>

        {isSyncing && syncProgress && (
          <div className="mt-4">
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0F2744] transition-all duration-150"
                style={{ width: `${syncPct}%` }}
              />
            </div>
            <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
              {syncProgress.done} dari {syncProgress.total} peserta ({syncPct}%)
            </p>
          </div>
        )}
      </section>

      {/* Teacher Allowlist Management */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Daftar Email Guru Terotorisasi
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            Tambahkan alamat email Google Guru agar otomatis memperoleh akses penuh ke
            seluruh nilai, analitik angkatan, dan unduhan CSV saat masuk.
          </p>
        </div>

        <form onSubmit={handleAddTeacher} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input
            type="email"
            required
            placeholder="Email Google Guru"
            value={teacherEmail}
            onChange={(e) => setTeacherEmail(e.target.value)}
            className="md:col-span-4 px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
          />
          <input
            type="text"
            required
            placeholder="Nama Lengkap Guru"
            value={teacherName}
            onChange={(e) => setTeacherName(e.target.value)}
            className="md:col-span-3 px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
          />
          <input
            type="text"
            placeholder="Mapel / Jabatan (opsional)"
            value={teacherMapel}
            onChange={(e) => setTeacherMapel(e.target.value)}
            className="md:col-span-3 px-3.5 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
          />
          <button
            type="submit"
            disabled={submittingTeacher}
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-[#0F2744] hover:bg-[#1E3A5F] disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Tambah</span>
          </button>
        </form>

        <div className="overflow-x-auto border-t border-slate-100 pt-2">
          {loading ? (
            <p className="text-xs text-slate-500 py-4">Memuat daftar Guru...</p>
          ) : teachers.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">
              Belum ada email Guru yang ditambahkan.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500 font-medium">
                  <th className="py-2 pr-4">Nama Guru</th>
                  <th className="py-2 pr-4">Email Google</th>
                  <th className="py-2 pr-4">Mata Pelajaran</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {teachers.map((t) => (
                  <tr key={t.email} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{t.nama}</td>
                    <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">{t.email}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{t.mapel || '—'}</td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveTeacher(t)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-md transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Registered User Profiles */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Akun Pengguna Terdaftar
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Kelola peran akun yang pernah masuk serta lepas tautan NISN bila siswa
              perlu memverifikasi ulang.
            </p>
          </div>
          <button
            type="button"
            onClick={loadAdminData}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Muat Ulang</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <p className="text-xs text-slate-500 py-4">Memuat daftar akun...</p>
          ) : users.length === 0 ? (
            <p className="text-sm text-slate-500 py-4">Belum ada akun terdaftar.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500 font-medium">
                  <th className="py-2 pr-4">Pengguna</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Peran</th>
                  <th className="py-2 pr-4">NISN Tertaut</th>
                  <th className="py-2 text-right">Pengelolaan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => {
                  const isRootAdmin = u.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
                  return (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{u.displayName}</td>
                      <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">{u.email}</td>
                      <td className="py-2.5 pr-4">
                        {isRootAdmin ? (
                          <span className="text-xs font-semibold text-[#0F2744]">Admin Utama</span>
                        ) : (
                          <select
                            aria-label={`Ubah peran ${u.email}`}
                            value={u.role}
                            onChange={(e) => handleChangeRole(u, e.target.value as UserRole)}
                            className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white focus:border-[#0F2744] focus:outline-none"
                          >
                            <option value="siswa">Siswa</option>
                            <option value="guru">Guru</option>
                            <option value="admin">Admin</option>
                          </select>
                        )}
                      </td>
                      <td className="py-2.5 pr-4 font-mono tabular-nums text-xs text-slate-600">
                        {u.linkedNisn || '—'}
                      </td>
                      <td className="py-2.5 text-right">
                        {u.linkedNisn ? (
                          <button
                            type="button"
                            onClick={() => handleUnlinkNisn(u)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Unlink className="w-3.5 h-3.5" />
                            <span>Lepas NISN</span>
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Audit Logs */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900">
          Log Aktivitas Administrator
        </h2>
        <div className="overflow-x-auto">
          {loading ? (
            <p className="text-xs text-slate-500 py-3">Memuat log aktivitas...</p>
          ) : logs.length === 0 ? (
            <p className="text-sm text-slate-500 py-3">
              Belum ada aktivitas administratif tercatat.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs text-slate-500 font-medium">
                  <th className="py-2 pr-4">Waktu</th>
                  <th className="py-2 pr-4">Aksi</th>
                  <th className="py-2 pr-4">Ringkasan</th>
                  <th className="py-2">Oleh</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/70">
                    <td className="py-2 pr-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                      {formatTimestamp(log.createdAt)}
                    </td>
                    <td className="py-2 pr-4 font-mono text-xs text-[#0F2744] whitespace-nowrap">
                      {log.action}
                    </td>
                    <td className="py-2 pr-4 text-slate-700">{log.summary}</td>
                    <td className="py-2 font-mono text-xs text-slate-500 whitespace-nowrap">
                      {log.actorEmail}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
