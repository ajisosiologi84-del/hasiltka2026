import { useState } from 'react';
import { Save, X } from 'lucide-react';
import {
  ELECTIVE_SUBJECTS,
  VALIDATION,
  computeAverage,
  type Predikat,
  type StudentRecord,
} from '../types/tka';
import { validateStudentInput } from '../lib/firestoreService';

interface StudentFormModalProps {
  initialStudent: StudentRecord | null;
  nextNoUrut: number;
  onClose: () => void;
  onSave: (student: StudentRecord, isNew: boolean, prevNoPes?: string) => Promise<void>;
}

const PREDIKAT_OPTIONS: Predikat[] = [...VALIDATION.PREDIKAT_LIST];

export function StudentFormModal({
  initialStudent,
  nextNoUrut,
  onClose,
  onSave,
}: StudentFormModalProps) {
  const isNew = !initialStudent;
  const [noUrut, setNoUrut] = useState(initialStudent?.noUrut ?? nextNoUrut);
  const [nomorPeserta, setNomorPeserta] = useState(initialStudent?.nomorPeserta ?? '');
  const [nisn, setNisn] = useState(initialStudent?.nisn ?? '');
  const [nama, setNama] = useState(initialStudent?.nama ?? '');
  const [ttl, setTtl] = useState(initialStudent?.ttl ?? '');

  const [bi, setBi] = useState(initialStudent ? String(initialStudent.bahasaIndonesia) : '');
  const [biP, setBiP] = useState<Predikat>(initialStudent?.bahasaIndonesiaPredikat ?? 'Memadai');
  const [be, setBe] = useState(initialStudent ? String(initialStudent.bahasaInggris) : '');
  const [beP, setBeP] = useState<Predikat>(initialStudent?.bahasaInggrisPredikat ?? 'Memadai');
  const [mt, setMt] = useState(initialStudent ? String(initialStudent.matematika) : '');
  const [mtP, setMtP] = useState<Predikat>(initialStudent?.matematikaPredikat ?? 'Memadai');

  const [p1Mapel, setP1Mapel] = useState(initialStudent?.pilihan1Mapel ?? ELECTIVE_SUBJECTS[0]);
  const [p1Val, setP1Val] = useState(initialStudent ? String(initialStudent.pilihan1Nilai) : '');
  const [p1P, setP1P] = useState<Predikat>(initialStudent?.pilihan1Predikat ?? 'Memadai');

  const [p2Mapel, setP2Mapel] = useState(initialStudent?.pilihan2Mapel ?? ELECTIVE_SUBJECTS[1]);
  const [p2Val, setP2Val] = useState(initialStudent ? String(initialStudent.pilihan2Nilai) : '');
  const [p2P, setP2P] = useState<Predikat>(initialStudent?.pilihan2Predikat ?? 'Memadai');

  const [keterangan, setKeterangan] = useState(initialStudent?.keterangan ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const candidate: StudentRecord = {
      noUrut: Number(noUrut),
      nomorPeserta: nomorPeserta.trim().toUpperCase(),
      nisn: nisn.trim(),
      nama: nama.trim(),
      ttl: ttl.trim(),
      bahasaIndonesia: Number(bi),
      bahasaIndonesiaPredikat: biP,
      bahasaInggris: Number(be),
      bahasaInggrisPredikat: beP,
      matematika: Number(mt),
      matematikaPredikat: mtP,
      pilihan1Mapel: p1Mapel,
      pilihan1Nilai: Number(p1Val),
      pilihan1Predikat: p1P,
      pilihan2Mapel: p2Mapel,
      pilihan2Nilai: Number(p2Val),
      pilihan2Predikat: p2P,
      keterangan: keterangan.trim(),
      rataRata: 0,
    };
    candidate.rataRata = computeAverage(candidate);

    const validationError = validateStudentInput(candidate);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSaving(true);
    try {
      await onSave(candidate, isNew, initialStudent?.nomorPeserta);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data siswa.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[1px] flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={isNew ? 'Tambah Data Peserta' : 'Edit Data Peserta'}
    >
      <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-4">
          <h2 className="text-base font-bold text-slate-900">
            {isNew ? 'Tambah Data Peserta Baru' : `Edit Nilai — ${initialStudent.nama}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form"
            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {error && (
            <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">No. Urut</label>
              <input
                type="number"
                required
                min={1}
                max={9999}
                value={noUrut}
                onChange={(e) => setNoUrut(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">NISN</label>
              <input
                type="text"
                required
                disabled={!isNew}
                maxLength={12}
                value={nisn}
                onChange={(e) => setNisn(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg disabled:bg-slate-100 disabled:text-slate-500 focus:border-[#0F2744] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nomor Peserta</label>
              <input
                type="text"
                required
                maxLength={32}
                value={nomorPeserta}
                onChange={(e) => setNomorPeserta(e.target.value.toUpperCase())}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Peserta</label>
              <input
                type="text"
                required
                maxLength={VALIDATION.MAX_NAME_LEN}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Tempat, Tanggal Lahir</label>
              <input
                type="text"
                required
                maxLength={VALIDATION.MAX_TTL_LEN}
                value={ttl}
                onChange={(e) => setTtl(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-800 mb-3">Mata Pelajaran Wajib</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { label: 'Bahasa Indonesia', val: bi, setVal: setBi, pred: biP, setPred: setBiP },
                { label: 'Bahasa Inggris', val: be, setVal: setBe, pred: beP, setPred: setBeP },
                { label: 'Matematika', val: mt, setVal: setMt, pred: mtP, setPred: setMtP },
              ].map((field) => (
                <div key={field.label} className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">{field.label}</label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={1000}
                    required
                    value={field.val}
                    onChange={(e) => field.setVal(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
                  />
                  <select
                    value={field.pred}
                    onChange={(e) => field.setPred(e.target.value as Predikat)}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:border-[#0F2744] focus:outline-none"
                  >
                    {PREDIKAT_OPTIONS.map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200">
            <p className="text-xs font-semibold text-slate-800 mb-3">Mata Pelajaran Pilihan</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Pilihan 1', mapel: p1Mapel, setMapel: setP1Mapel, val: p1Val, setVal: setP1Val, pred: p1P, setPred: setP1P },
                { label: 'Pilihan 2', mapel: p2Mapel, setMapel: setP2Mapel, val: p2Val, setVal: setP2Val, pred: p2P, setPred: setP2P },
              ].map((field) => (
                <div key={field.label} className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700">{field.label}</label>
                  <select
                    value={field.mapel}
                    onChange={(e) => field.setMapel(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:border-[#0F2744] focus:outline-none"
                  >
                    {ELECTIVE_SUBJECTS.map((sub) => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="0.01"
                      min={0}
                      max={1000}
                      required
                      placeholder="Nilai"
                      value={field.val}
                      onChange={(e) => field.setVal(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
                    />
                    <select
                      value={field.pred}
                      onChange={(e) => field.setPred(e.target.value as Predikat)}
                      className="w-full px-2.5 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:border-[#0F2744] focus:outline-none"
                    >
                      {PREDIKAT_OPTIONS.map((p) => (
                        <option key={p} value={p}>{p}</option>
                      ))}
                    </select>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Keterangan <span className="text-slate-400 font-normal">(opsional)</span>
            </label>
            <input
              type="text"
              maxLength={VALIDATION.MAX_KET_LEN}
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#0F2744] focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#0F2744] hover:bg-[#1E3A5F] disabled:opacity-60 rounded-lg transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Data'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
