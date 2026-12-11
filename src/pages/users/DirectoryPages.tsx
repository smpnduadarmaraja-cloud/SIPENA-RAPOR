import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Download,
  Edit3,
  FileSpreadsheet,
  GraduationCap,
  Plus,
  Search,
  UserCheck,
  UsersRound,
} from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';
import {
  bulkImportParents,
  bulkImportStudents,
  bulkImportTeachers,
  fetchParents,
  fetchStudents,
  fetchTeachers,
  saveParentProfile,
  saveStudentProfile,
  saveTeacherProfile,
} from '../../services/directoryService';
import type {
  BulkParentParsedRow,
  BulkStudentParsedRow,
  BulkTeacherParsedRow,
  GradeLevel,
  ParentProfile,
  ParentRelationship,
  StudentProfile,
  TeacherProfile,
} from '../../types';
import { formatReadableError } from '../../utils/errorHandler';
import {
  downloadParentsTemplate,
  downloadStudentsTemplate,
  downloadTeachersTemplate,
  exportParentsToExcel,
  exportStudentsToExcel,
  exportTeachersToExcel,
  parseAndValidateParentsExcel,
  parseAndValidateStudentsExcel,
  parseAndValidateTeachersExcel,
} from '../../utils/excel';
import { DirectoryBulkImportModal } from '../../components/DirectoryBulkImportModal';
import { Modal } from '../../components/Modal';
import { EmptyState } from '../../components/StatCard';

export function TeachersDirectoryPage() {
  const { profile, hasPermission } = useAuth();
  const { notify } = useNotification();
  const canEdit = hasPermission('teachers.manage');

  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<TeacherProfile | null>(null);

  const [fullName, setFullName] = useState('');
  const [nip, setNip] = useState('');
  const [nuptk, setNuptk] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subjectsText, setSubjectsText] = useState('');
  const [homeroomClass, setHomeroomClass] = useState('');
  const [employmentStatus, setEmploymentStatus] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setTeachers(await fetchTeachers());
    } catch (err) {
      notify('error', 'Gagal Memuat Data Guru', formatReadableError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const openModal = (item?: TeacherProfile) => {
    if (item) {
      setEditing(item);
      setFullName(item.fullName);
      setNip(item.nip);
      setNuptk(item.nuptk);
      setEmail(item.email);
      setPhone(item.phone);
      setSubjectsText((item.assignedSubjects || []).join(', '));
      setHomeroomClass(item.homeroomClass);
      setEmploymentStatus(item.employmentStatus);
      setStatus(item.status);
    } else {
      setEditing(null);
      setFullName('');
      setNip('');
      setNuptk('');
      setEmail('');
      setPhone('');
      setSubjectsText('');
      setHomeroomClass('');
      setEmploymentStatus('');
      setStatus('ACTIVE');
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      await saveTeacherProfile(
        {
          id: editing?.id,
          userId: editing?.userId || '',
          fullName,
          nip,
          nuptk,
          email,
          phone,
          assignedSubjects: subjectsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
          homeroomClass,
          employmentStatus,
          status,
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      notify('success', 'Data Guru Disimpan', `Profil guru ${fullName} berhasil disimpan.`);
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', 'Gagal Menyimpan Guru', formatReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  const filtered = teachers.filter((t) => {
    const q = search.toLowerCase();
    return (
      t.fullName.toLowerCase().includes(q) ||
      t.nip.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Data Guru (Fondasi Profil Fase 1)
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Master profil pendidik sebagai rujukan penautan akun Guru Mata Pelajaran dan Wali Kelas.
            Gunakan template Excel untuk pengisian massal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportTeachersToExcel(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Ekspor Excel
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#1D4ED8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Impor Massal Excel
              </button>
              <button
                type="button"
                onClick={() => openModal()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143058] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4 text-[#E5B94C]" />
                Tambah Data Guru
              </button>
            </>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama guru, NIP, atau ID data..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat data guru...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<UserCheck className="h-5 w-5" />}
              title="Belum Ada Data Guru"
              description="Tambahkan profil guru secara manual atau melalui fitur Impor Massal Excel menggunakan template resmi."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">ID Data</th>
                  <th className="px-4 py-3">Nama Guru</th>
                  <th className="px-4 py-3">NIP / NUPTK</th>
                  <th className="px-4 py-3">Wali Kelas</th>
                  <th className="px-4 py-3">Status Akun Terhubung</th>
                  {canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{t.id}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{t.fullName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {t.nip || t.nuptk || '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{t.homeroomClass || '-'}</td>
                    <td className="px-4 py-3 text-xs">
                      {t.userId ? (
                        <span className="font-semibold text-emerald-700">Terhubung</span>
                      ) : (
                        <span className="text-slate-500">Belum dikaitkan</span>
                      )}
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openModal(t)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1D4ED8]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Profil Guru' : 'Tambah Profil Guru'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">NIP</label>
              <input
                type="text"
                value={nip}
                onChange={(e) => setNip(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">NUPTK</label>
              <input
                type="text"
                value={nuptk}
                onChange={(e) => setNuptk(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Mata Pelajaran (pisahkan koma)
              </label>
              <input
                type="text"
                value={subjectsText}
                onChange={(e) => setSubjectsText(e.target.value)}
                placeholder="Matematika, IPA"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Kelas Binaan (Wali Kelas)
              </label>
              <input
                type="text"
                value={homeroomClass}
                onChange={(e) => setHomeroomClass(e.target.value)}
                placeholder="Contoh: VII-A"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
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
              {saving ? 'Menyimpan...' : 'Simpan Data Guru'}
            </button>
          </div>
        </form>
      </Modal>

      <DirectoryBulkImportModal<BulkTeacherParsedRow>
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Impor Massal Data Guru (Excel)"
        subtitle="Unduh template Excel Data Guru, isi data pendidik secara massal, periksa pratinjau validasi, lalu konfirmasi."
        columnsHint="Kolom: Nama Lengkap (wajib), NIP, NUPTK, Email, Nomor Telepon, Mata Pelajaran, Wali Kelas, Status Kepegawaian, Status."
        onDownloadTemplate={downloadTeachersTemplate}
        onParseFile={async (file) => {
          const raw = await parseAndValidateTeachersExcel(file, teachers);
          return {
            raw,
            preview: raw.map((r) => ({
              rowNumber: r.rowNumber,
              fullName: r.fullName,
              identifierLabel: r.nip || r.nuptk || r.email || '-',
              detailLabel: r.homeroomClass ? `Wali ${r.homeroomClass}` : r.assignedSubjects.join(', ') || '-',
              isValid: r.isValid,
              errors: r.errors,
            })),
          };
        }}
        onConfirmImport={async (rows) => {
          if (!profile) throw new Error('Sesi pengguna tidak ditemukan.');
          const res = await bulkImportTeachers(rows, teachers, {
            uid: profile.uid,
            fullName: profile.fullName,
            role: profile.role,
          });
          notify(
            'success',
            'Impor Data Guru Selesai',
            `${res.successCount} berhasil, ${res.skippedCount} dilewati, ${res.failedCount} gagal.`,
          );
          return res;
        }}
        onCompleted={load}
      />
    </div>
  );
}

export function StudentsDirectoryPage() {
  const { profile, school, hasPermission } = useAuth();
  const { notify } = useNotification();
  const canEdit = hasPermission('students.manage');

  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<StudentProfile | null>(null);

  const [fullName, setFullName] = useState('');
  const [nis, setNis] = useState('');
  const [nisn, setNisn] = useState('');
  const [gender, setGender] = useState<'L' | 'P' | ''>('');
  const [gradeLevel, setGradeLevel] = useState<GradeLevel>('VII');
  const [className, setClassName] = useState('');
  const [status, setStatus] = useState<'ACTIVE' | 'INACTIVE' | 'GRADUATED'>('ACTIVE');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setStudents(await fetchStudents());
    } catch (err) {
      notify('error', 'Gagal Memuat Data Siswa', formatReadableError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const openModal = (item?: StudentProfile) => {
    if (item) {
      setEditing(item);
      setFullName(item.fullName);
      setNis(item.nis);
      setNisn(item.nisn);
      setGender(item.gender);
      setGradeLevel(item.gradeLevel || 'VII');
      setClassName(item.className);
      setStatus(item.status);
    } else {
      setEditing(null);
      setFullName('');
      setNis('');
      setNisn('');
      setGender('');
      setGradeLevel('VII');
      setClassName('');
      setStatus('ACTIVE');
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      await saveStudentProfile(
        {
          id: editing?.id,
          userId: editing?.userId || '',
          fullName,
          nis,
          nisn,
          gender,
          className,
          gradeLevel,
          academicYear: school.activeAcademicYear || '2026/2027',
          status,
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      notify('success', 'Data Peserta Didik Disimpan', `Profil ${fullName} berhasil disimpan.`);
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', 'Gagal Menyimpan Peserta Didik', formatReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  const filtered = students.filter((s) => {
    const q = search.toLowerCase();
    return (
      s.fullName.toLowerCase().includes(q) ||
      s.nisn.toLowerCase().includes(q) ||
      s.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Data Peserta Didik (Fondasi Profil Fase 1)
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Direktori peserta didik kelas VII, VIII, dan IX sebagai rujukan akun Peserta Didik
            serta penautan akun Orang Tua/Wali. Gunakan template Excel untuk pengisian massal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportStudentsToExcel(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Ekspor Excel
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#1D4ED8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Impor Massal Excel
              </button>
              <button
                type="button"
                onClick={() => openModal()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143058] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4 text-[#E5B94C]" />
                Tambah Peserta Didik
              </button>
            </>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama siswa, NISN, atau ID data..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat data peserta didik...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<GraduationCap className="h-5 w-5" />}
              title="Belum Ada Data Peserta Didik"
              description="Tambahkan peserta didik secara manual atau melalui fitur Impor Massal Excel menggunakan template resmi."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">ID Data</th>
                  <th className="px-4 py-3">Nama Peserta Didik</th>
                  <th className="px-4 py-3">NIS / NISN</th>
                  <th className="px-4 py-3">Tingkat & Kelas</th>
                  <th className="px-4 py-3">Akun Terhubung</th>
                  {canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{s.id}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{s.fullName}</td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                      {s.nisn || s.nis || '-'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {s.gradeLevel || '-'} {s.className ? `· ${s.className}` : ''}
                    </td>
                    <td className="px-4 py-3 text-xs">
                      {s.userId ? (
                        <span className="font-semibold text-emerald-700">Terhubung</span>
                      ) : (
                        <span className="text-slate-500">Belum dikaitkan</span>
                      )}
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openModal(s)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1D4ED8]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Peserta Didik' : 'Tambah Peserta Didik'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Jenis Kelamin</label>
              <select
                value={gender}
                onChange={(e) => setGender(e.target.value as 'L' | 'P' | '')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="">-- Pilih --</option>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">NIS</label>
              <input
                type="text"
                value={nis}
                onChange={(e) => setNis(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">NISN</label>
              <input
                type="text"
                value={nisn}
                onChange={(e) => setNisn(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Tingkat Kelas</label>
              <select
                value={gradeLevel}
                onChange={(e) => setGradeLevel(e.target.value as GradeLevel)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="VII">Kelas VII</option>
                <option value="VIII">Kelas VIII</option>
                <option value="IX">Kelas IX</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Nama Rombel / Kelas
              </label>
              <input
                type="text"
                value={className}
                onChange={(e) => setClassName(e.target.value)}
                placeholder="Contoh: VII-A"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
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
              {saving ? 'Menyimpan...' : 'Simpan Peserta Didik'}
            </button>
          </div>
        </form>
      </Modal>

      <DirectoryBulkImportModal<BulkStudentParsedRow>
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Impor Massal Data Peserta Didik (Excel)"
        subtitle="Unduh template Excel Peserta Didik, isi data kelas VII/VIII/IX, periksa pratinjau validasi, lalu konfirmasi."
        columnsHint="Kolom: Nama Lengkap (wajib), NIS, NISN, Jenis Kelamin (L/P), Tingkat (VII/VIII/IX), Nama Kelas, Tahun Pelajaran, Status."
        onDownloadTemplate={downloadStudentsTemplate}
        onParseFile={async (file) => {
          const raw = await parseAndValidateStudentsExcel(
            file,
            students,
            school.activeAcademicYear || '2026/2027',
          );
          return {
            raw,
            preview: raw.map((r) => ({
              rowNumber: r.rowNumber,
              fullName: r.fullName,
              identifierLabel: r.nisn || r.nis || '-',
              detailLabel: `${r.gradeLevel || '-'} ${r.className ? `· ${r.className}` : ''}`,
              isValid: r.isValid,
              errors: r.errors,
            })),
          };
        }}
        onConfirmImport={async (rows) => {
          if (!profile) throw new Error('Sesi pengguna tidak ditemukan.');
          const res = await bulkImportStudents(rows, students, {
            uid: profile.uid,
            fullName: profile.fullName,
            role: profile.role,
          });
          notify(
            'success',
            'Impor Peserta Didik Selesai',
            `${res.successCount} berhasil, ${res.skippedCount} dilewati, ${res.failedCount} gagal.`,
          );
          return res;
        }}
        onCompleted={load}
      />
    </div>
  );
}

export function ParentsDirectoryPage() {
  const { profile, hasPermission } = useAuth();
  const { notify } = useNotification();
  const canEdit = hasPermission('parents.manage');

  const [parents, setParents] = useState<ParentProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editing, setEditing] = useState<ParentProfile | null>(null);

  const [fullName, setFullName] = useState('');
  const [nik, setNik] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState<ParentRelationship>('AYAH');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setParents(await fetchParents());
    } catch (err) {
      notify('error', 'Gagal Memuat Data Orang Tua', formatReadableError(err));
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  const openModal = (item?: ParentProfile) => {
    if (item) {
      setEditing(item);
      setFullName(item.fullName);
      setNik(item.nik);
      setEmail(item.email);
      setPhone(item.phone);
      setRelationship(item.relationship);
    } else {
      setEditing(null);
      setFullName('');
      setNik('');
      setEmail('');
      setPhone('');
      setRelationship('AYAH');
    }
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSaving(true);
    try {
      await saveParentProfile(
        {
          id: editing?.id,
          userId: editing?.userId || '',
          fullName,
          nik,
          email,
          phone,
          relationship,
          status: 'ACTIVE',
        },
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      notify('success', 'Data Orang Tua Disimpan', `Profil ${fullName} berhasil disimpan.`);
      setModalOpen(false);
      await load();
    } catch (err) {
      notify('error', 'Gagal Menyimpan', formatReadableError(err));
    } finally {
      setSaving(false);
    }
  };

  const filtered = parents.filter((p) => {
    const q = search.toLowerCase();
    return (
      p.fullName.toLowerCase().includes(q) ||
      p.nik.toLowerCase().includes(q) ||
      p.id.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Data Orang Tua/Wali (Fondasi Profil Fase 1)
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Direktori profil orang tua atau wali peserta didik sebelum atau sesudah penautan akun
            pada Manajemen Pengguna. Gunakan template Excel untuk pengisian massal.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportParentsToExcel(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Ekspor Excel
          </button>
          {canEdit && (
            <>
              <button
                type="button"
                onClick={() => setImportOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#1D4ED8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="h-4 w-4" />
                Impor Massal Excel
              </button>
              <button
                type="button"
                onClick={() => openModal()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143058] whitespace-nowrap shrink-0"
              >
                <Plus className="h-4 w-4 text-[#E5B94C]" />
                Tambah Orang Tua/Wali
              </button>
            </>
          )}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 p-4">
          <div className="relative max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama orang tua/wali, NIK, atau ID data..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat data orang tua...</div>
        ) : filtered.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={<UsersRound className="h-5 w-5" />}
              title="Belum Ada Data Orang Tua/Wali"
              description="Tambahkan profil orang tua/wali secara manual atau melalui fitur Impor Massal Excel menggunakan template resmi."
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">ID Data</th>
                  <th className="px-4 py-3">Nama Orang Tua / Wali</th>
                  <th className="px-4 py-3">Hubungan</th>
                  <th className="px-4 py-3">Kontak</th>
                  {canEdit && <th className="px-4 py-3 text-right">Aksi</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-xs text-slate-600">{p.id}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{p.fullName}</td>
                    <td className="px-4 py-3 text-slate-700">{p.relationship}</td>
                    <td className="px-4 py-3 text-xs text-slate-600">
                      {p.phone || p.email || '-'}
                    </td>
                    {canEdit && (
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => openModal(p)}
                          className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1D4ED8]"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Edit Data Orang Tua/Wali' : 'Tambah Data Orang Tua/Wali'}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Hubungan</label>
              <select
                value={relationship}
                onChange={(e) => setRelationship(e.target.value as ParentRelationship)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="AYAH">Ayah</option>
                <option value="IBU">Ibu</option>
                <option value="WALI">Wali</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">NIK</label>
              <input
                type="text"
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Nomor Telepon</label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-sm font-medium text-slate-700">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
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
              {saving ? 'Menyimpan...' : 'Simpan Data'}
            </button>
          </div>
        </form>
      </Modal>

      <DirectoryBulkImportModal<BulkParentParsedRow>
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Impor Massal Data Orang Tua / Wali (Excel)"
        subtitle="Unduh template Excel Orang Tua/Wali, isi data orang tua secara massal, periksa pratinjau validasi, lalu konfirmasi."
        columnsHint="Kolom: Nama Lengkap (wajib), Hubungan (AYAH/IBU/WALI), NIK, Email, Nomor Telepon, Status."
        onDownloadTemplate={downloadParentsTemplate}
        onParseFile={async (file) => {
          const raw = await parseAndValidateParentsExcel(file, parents);
          return {
            raw,
            preview: raw.map((r) => ({
              rowNumber: r.rowNumber,
              fullName: r.fullName,
              identifierLabel: r.nik || r.email || '-',
              detailLabel: `${r.relationship} · ${r.phone || '-'}`,
              isValid: r.isValid,
              errors: r.errors,
            })),
          };
        }}
        onConfirmImport={async (rows) => {
          if (!profile) throw new Error('Sesi pengguna tidak ditemukan.');
          const res = await bulkImportParents(rows, parents, {
            uid: profile.uid,
            fullName: profile.fullName,
            role: profile.role,
          });
          notify(
            'success',
            'Impor Data Orang Tua Selesai',
            `${res.successCount} berhasil, ${res.skippedCount} dilewati, ${res.failedCount} gagal.`,
          );
          return res;
        }}
        onCompleted={load}
      />
    </div>
  );
}
