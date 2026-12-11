import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CalendarDays, CalendarRange, Plus } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';
import {
  fetchAcademicYears,
  fetchSemesters,
  saveAcademicYear,
  saveSemester,
} from '../../services/academicService';
import type { AcademicYear, Semester } from '../../types';
import { formatReadableError } from '../../utils/errorHandler';
import { Modal } from '../../components/Modal';
import { EmptyState } from '../../components/StatCard';

export function AcademicYearsPage() {
  const { profile, hasPermission } = useAuth();
  const { notify } = useNotification();
  const canEdit = hasPermission('academic.manage');

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [label, setLabel] = useState('2026/2027');
  const [startYear, setStartYear] = useState(2026);
  const [endYear, setEndYear] = useState(2027);
  const [status, setStatus] = useState<'ACTIVE' | 'UPCOMING' | 'ARCHIVED'>('UPCOMING');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setYears(await fetchAcademicYears());
    } catch (err) {
      notify('error', 'Gagal Memuat Tahun Pelajaran', formatReadableError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      await saveAcademicYear(
        {
          label,
          startYear,
          endYear,
          isActive: status === 'ACTIVE',
          status,
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      notify('success', 'Tahun Pelajaran Disimpan', `Tahun pelajaran ${label} berhasil disimpan.`);
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', 'Gagal Menyimpan', formatReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">Tahun Pelajaran</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Struktur periode tahun pelajaran akademik dimulai dari 2026/2027 untuk pengelompokan
            penilaian dan rapor.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143058] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 text-[#E5B94C]" />
            Tambah Tahun Pelajaran
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat tahun pelajaran...</div>
        ) : years.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CalendarRange className="h-5 w-5" />}
              title="Belum Ada Tahun Pelajaran"
              description="Tambahkan tahun pelajaran awal 2026/2027."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Tahun Pelajaran</th>
                  <th className="px-4 py-3">Tahun Mulai</th>
                  <th className="px-4 py-3">Tahun Selesai</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {years.map((y) => (
                  <tr key={y.id}>
                    <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">{y.label}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">{y.startYear}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">{y.endYear}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span className={y.isActive ? 'text-emerald-700' : 'text-slate-600'}>
                        {y.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Tahun Pelajaran" size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Label Tahun Pelajaran</label>
            <input
              type="text"
              required
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              placeholder="2026/2027"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700">Tahun Mulai</label>
              <input
                type="number"
                required
                value={startYear}
                onChange={(e) => setStartYear(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Tahun Selesai</label>
              <input
                type="number"
                required
                value={endYear}
                onChange={(e) => setEndYear(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'UPCOMING' | 'ARCHIVED')}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ACTIVE">Aktif</option>
              <option value="UPCOMING">Akan Datang</option>
              <option value="ARCHIVED">Arsip</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-sm font-semibold text-white"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export function SemestersPage() {
  const { profile, hasPermission } = useAuth();
  const { notify } = useNotification();
  const canEdit = hasPermission('academic.manage');

  const [years, setYears] = useState<AcademicYear[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  const [academicYearId, setAcademicYearId] = useState('');
  const [name, setName] = useState<'Ganjil' | 'Genap'>('Ganjil');
  const [status, setStatus] = useState<'ACTIVE' | 'UPCOMING' | 'CLOSED'>('UPCOMING');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [yList, sList] = await Promise.all([fetchAcademicYears(), fetchSemesters()]);
      setYears(yList);
      setSemesters(sList);
      if (yList[0] && !academicYearId) setAcademicYearId(yList[0].id);
    } catch (err) {
      notify('error', 'Gagal Memuat Semester', formatReadableError(err));
    } finally {
      setLoading(false);
    }
  }, [academicYearId, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const yearLabelMap = new Map(years.map((y) => [y.id, y.label]));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile || !academicYearId) return;
    setSaving(true);
    try {
      await saveSemester(
        {
          academicYearId,
          name,
          semesterNumber: name === 'Ganjil' ? 1 : 2,
          isActive: status === 'ACTIVE',
          status,
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      notify('success', 'Semester Disimpan', `Semester ${name} berhasil disimpan.`);
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', 'Gagal Menyimpan Semester', formatReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">Semester</h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Struktur semester Ganjil dan Genap yang terhubung dengan tahun pelajaran.
          </p>
        </div>
        {canEdit && years.length > 0 && (
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143058] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4 text-[#E5B94C]" />
            Tambah Semester
          </button>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat data semester...</div>
        ) : semesters.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<CalendarDays className="h-5 w-5" />}
              title="Belum Ada Semester"
              description="Tambahkan semester setelah tahun pelajaran tersedia."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Tahun Pelajaran</th>
                  <th className="px-4 py-3">Semester</th>
                  <th className="px-4 py-3">Urutan</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {semesters.map((s) => (
                  <tr key={s.id}>
                    <td className="px-4 py-3 font-medium text-slate-900 tabular-nums">
                      {yearLabelMap.get(s.academicYearId) || s.academicYearId}
                    </td>
                    <td className="px-4 py-3 font-semibold text-slate-900">Semester {s.name}</td>
                    <td className="px-4 py-3 font-mono text-xs tabular-nums">{s.semesterNumber}</td>
                    <td className="px-4 py-3 text-xs font-semibold">
                      <span className={s.isActive ? 'text-emerald-700' : 'text-slate-600'}>
                        {s.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Tambah Semester" size="md">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">Tahun Pelajaran</label>
            <select
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Semester</label>
            <select
              value={name}
              onChange={(e) => setName(e.target.value as 'Ganjil' | 'Genap')}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="Ganjil">Ganjil (1)</option>
              <option value="Genap">Genap (2)</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as 'ACTIVE' | 'UPCOMING' | 'CLOSED')}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              <option value="ACTIVE">Aktif</option>
              <option value="UPCOMING">Akan Datang</option>
              <option value="CLOSED">Ditutup</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-sm font-semibold text-white"
            >
              {saving ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
