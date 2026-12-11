import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Archive,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileSpreadsheet,
  KeyRound,
  Plus,
  Search,
  Upload,
  UserCheck,
  UserX,
  XCircle,
} from 'lucide-react';
import { ACCOUNT_STATUS_LABELS, ROLE_LABELS } from '../../config/constants';
import { useAuth } from '../../contexts/AuthContext';
import { useNotification } from '../../contexts/NotificationContext';
import { fetchParents, fetchStudents, fetchTeachers } from '../../services/directoryService';
import {
  createManualUser,
  executeBulkUserImport,
  fetchAllUsers,
  fetchPendingInvites,
  revokePendingInvite,
  toggleUserAccountStatus,
  triggerAdminPasswordReset,
  updateManagedUser,
} from '../../services/userService';
import type {
  AccountStatus,
  BulkImportParsedRow,
  IdentityType,
  ImportBatch,
  ImportBatchItem,
  LinkedEntityType,
  ParentProfile,
  ParentRelationship,
  StudentProfile,
  TeacherProfile,
  UserInvite,
  UserProfile,
  UserRole,
} from '../../types';
import { formatReadableError } from '../../utils/errorHandler';
import {
  downloadBulkUserTemplate,
  exportUsersToExcel,
  parseAndValidateUserExcel,
} from '../../utils/excel';
import { formatDateTimeID, isValidEmail } from '../../utils/validation';
import { Modal } from '../../components/Modal';
import { EmptyState } from '../../components/StatCard';

const ALL_ROLES: UserRole[] = [
  'ADMINISTRATOR',
  'KEPALA_SEKOLAH',
  'WAKASEK_KURIKULUM',
  'GURU_MAPEL',
  'WALI_KELAS',
  'ORANG_TUA',
  'PESERTA_DIDIK',
];

export function UserManagementPage() {
  const { profile, hasPermission } = useAuth();
  const { notify } = useNotification();

  const canManage = hasPermission('users.manage');
  const canImport = hasPermission('users.import');

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [invites, setInvites] = useState<UserInvite[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [parents, setParents] = useState<ParentProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'USERS' | 'INVITES'>('USERS');
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  // Detail modal
  const [detailUser, setDetailUser] = useState<UserProfile | null>(null);

  // Manual create / edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserProfile | null>(null);
  const [formFullName, setFormFullName] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formRole, setFormRole] = useState<UserRole>('GURU_MAPEL');
  const [formIdentityType, setFormIdentityType] = useState<IdentityType>('NIP');
  const [formIdentityNumber, setFormIdentityNumber] = useState('');
  const [formLinkedEntityId, setFormLinkedEntityId] = useState('');
  const [formLinkedStudentIds, setFormLinkedStudentIds] = useState<string[]>([]);
  const [formParentRel, setFormParentRel] = useState<ParentRelationship>('WALI');
  const [formStatus, setFormStatus] = useState<'ACTIVE' | 'INACTIVE'>('ACTIVE');
  const [formSaving, setFormSaving] = useState(false);

  // Confirm status modal
  const [statusTarget, setStatusTarget] = useState<{
    user: UserProfile;
    nextStatus: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
  } | null>(null);
  const [statusUpdating, setStatusUpdating] = useState(false);

  // Bulk Excel import modal
  const [importOpen, setImportOpen] = useState(false);
  const [importFileName, setImportFileName] = useState('');
  const [parsedRows, setParsedRows] = useState<BulkImportParsedRow[]>([]);
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    batchId: string;
    summary: ImportBatch;
    items: ImportBatchItem[];
  } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [userList, inviteList, teacherList, studentList, parentList] = await Promise.all([
        fetchAllUsers(),
        canManage ? fetchPendingInvites().catch(() => []) : Promise.resolve([]),
        fetchTeachers().catch(() => []),
        fetchStudents().catch(() => []),
        fetchParents().catch(() => []),
      ]);
      setUsers(userList);
      setInvites(inviteList);
      setTeachers(teacherList);
      setStudents(studentList);
      setParents(parentList);
    } catch (err) {
      notify('error', 'Gagal Memuat Pengguna', formatReadableError(err));
    } finally {
      setLoading(false);
    }
  }, [canManage, notify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (statusFilter !== 'ALL' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.identityNumber || '').toLowerCase().includes(q)
      );
    });
  }, [users, searchQuery, roleFilter, statusFilter]);

  const pendingInvites = useMemo(
    () => invites.filter((inv) => inv.status === 'PENDING'),
    [invites],
  );

  const openCreateModal = () => {
    setEditingUser(null);
    setFormFullName('');
    setFormEmail('');
    setFormRole('GURU_MAPEL');
    setFormIdentityType('NIP');
    setFormIdentityNumber('');
    setFormLinkedEntityId('');
    setFormLinkedStudentIds([]);
    setFormParentRel('WALI');
    setFormStatus('ACTIVE');
    setFormOpen(true);
  };

  const openEditModal = (user: UserProfile) => {
    setEditingUser(user);
    setFormFullName(user.fullName);
    setFormEmail(user.email);
    setFormRole(user.role);
    setFormIdentityType(user.identityType);
    setFormIdentityNumber(user.identityNumber || '');
    setFormLinkedEntityId(user.linkedEntityId || '');
    setFormLinkedStudentIds([]);
    setFormStatus(user.status === 'INACTIVE' || user.status === 'ARCHIVED' ? 'INACTIVE' : 'ACTIVE');
    setFormOpen(true);
  };

  const resolveLinkedEntityType = (role: UserRole): LinkedEntityType => {
    if (role === 'GURU_MAPEL' || role === 'WALI_KELAS') return 'TEACHER';
    if (role === 'PESERTA_DIDIK') return 'STUDENT';
    if (role === 'ORANG_TUA') return 'PARENT';
    return 'NONE';
  };

  const handleManualSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!profile) return;

    if (formFullName.trim().length < 2) {
      notify('error', 'Validasi Gagal', 'Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!editingUser && !isValidEmail(formEmail)) {
      notify('error', 'Validasi Gagal', 'Format alamat email tidak valid.');
      return;
    }
    if (!editingUser && formRole === 'ORANG_TUA' && formLinkedStudentIds.length === 0) {
      notify(
        'error',
        'Kaitan Anak Diperlukan',
        'Untuk akun Orang Tua/Wali, kaitkan minimal satu data peserta didik yang telah terdaftar.',
      );
      return;
    }
    if (!editingUser && formRole === 'PESERTA_DIDIK' && !formLinkedEntityId) {
      notify(
        'error',
        'Data Siswa Diperlukan',
        'Untuk akun Peserta Didik, pilih satu data peserta didik yang tepat.',
      );
      return;
    }

    const existingEmailSet = new Set([
      ...users.map((u) => u.email.toLowerCase()),
      ...pendingInvites.map((i) => i.email.toLowerCase()),
    ]);
    if (!editingUser && existingEmailSet.has(formEmail.trim().toLowerCase())) {
      notify('error', 'Email Duplikat', 'Alamat email tersebut sudah terdaftar atau memiliki undangan aktif.');
      return;
    }

    setFormSaving(true);
    try {
      const linkedType = resolveLinkedEntityType(formRole);
      if (editingUser) {
        await updateManagedUser(
          editingUser.uid,
          {
            fullName: formFullName,
            role: formRole,
            identityType: formIdentityType,
            identityNumber: formIdentityNumber,
            linkedEntityId: formLinkedEntityId,
            linkedEntityType: linkedType,
            status: formStatus as AccountStatus,
          },
          editingUser.role,
          { uid: profile.uid, fullName: profile.fullName, role: profile.role },
        );
        notify('success', 'Pengguna Diperbarui', `Data akun ${formFullName} berhasil disimpan.`);
      } else {
        const res = await createManualUser(
          {
            fullName: formFullName,
            email: formEmail,
            role: formRole,
            identityType: formIdentityType,
            identityNumber: formIdentityNumber,
            linkedEntityId: formLinkedEntityId,
            linkedEntityType: linkedType,
            linkedStudentIds: formLinkedStudentIds,
            parentRelationship: formParentRel,
            status: formStatus,
          },
          { uid: profile.uid, fullName: profile.fullName, role: profile.role },
        );
        notify('success', 'Akun Dibuat', res.message);
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      notify('error', 'Operasi Gagal', formatReadableError(err));
    } finally {
      setFormSaving(false);
    }
  };

  const handleConfirmStatusChange = async () => {
    if (!statusTarget || !profile) return;
    if (statusTarget.user.uid === profile.uid && statusTarget.nextStatus !== 'ACTIVE') {
      notify('error', 'Operasi Ditolak', 'Anda tidak dapat menonaktifkan akun Anda sendiri yang sedang digunakan.');
      setStatusTarget(null);
      return;
    }

    setStatusUpdating(true);
    try {
      await toggleUserAccountStatus(statusTarget.user, statusTarget.nextStatus, {
        uid: profile.uid,
        fullName: profile.fullName,
        role: profile.role,
      });
      notify(
        'success',
        'Status Akun Diperbarui',
        `Status akun ${statusTarget.user.fullName} diubah menjadi ${ACCOUNT_STATUS_LABELS[statusTarget.nextStatus]}.`,
      );
      setStatusTarget(null);
      await loadData();
    } catch (err) {
      notify('error', 'Gagal Mengubah Status', formatReadableError(err));
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleResetPassword = async (target: UserProfile) => {
    if (!profile) return;
    try {
      await triggerAdminPasswordReset(target, {
        uid: profile.uid,
        fullName: profile.fullName,
        role: profile.role,
      });
      notify(
        'success',
        'Reset Password Terkirim',
        `Tautan atur ulang kata sandi telah dikirim ke ${target.email}.`,
      );
      await loadData();
    } catch (err) {
      notify('error', 'Gagal Mengirim Reset Password', formatReadableError(err));
    }
  };

  const handleExcelFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportResult(null);
    setImportFileName(file.name);

    try {
      const existingEmails = new Set([
        ...users.map((u) => u.email.toLowerCase()),
        ...pendingInvites.map((i) => i.email.toLowerCase()),
      ]);
      const rows = await parseAndValidateUserExcel(file, {
        existingEmails,
        teachers,
        students,
        parents,
      });
      setParsedRows(rows);
      if (rows.length === 0) {
        notify('info', 'File Kosong', 'Tidak ditemukan baris data pengguna di dalam file Excel.');
      }
    } catch (err) {
      notify('error', 'Gagal Membaca Excel', formatReadableError(err));
      setParsedRows([]);
    }
  };

  const handleExecuteImport = async () => {
    if (!profile || parsedRows.length === 0) return;
    const validRows = parsedRows.filter((r) => r.isValid);
    if (validRows.length === 0) {
      notify('error', 'Tidak Ada Data Valid', 'Perbaiki baris yang tidak valid sebelum mengonfirmasi impor.');
      return;
    }

    setImporting(true);
    try {
      const existingEmails = new Set([
        ...users.map((u) => u.email.toLowerCase()),
        ...pendingInvites.map((i) => i.email.toLowerCase()),
      ]);
      const result = await executeBulkUserImport(
        importFileName,
        parsedRows,
        existingEmails,
        { uid: profile.uid, fullName: profile.fullName, role: profile.role },
      );
      setImportResult(result);
      notify(
        'success',
        'Impor Selesai Diproses',
        `${result.summary.successCount} berhasil, ${result.summary.skippedCount} dilewati, ${result.summary.failedCount} gagal.`,
      );
      await loadData();
    } catch (err) {
      notify('error', 'Impor Massal Gagal', formatReadableError(err));
    } finally {
      setImporting(false);
    }
  };

  const validImportCount = parsedRows.filter((r) => r.isValid).length;
  const invalidImportCount = parsedRows.filter((r) => !r.isValid).length;

  return (
    <div className="space-y-6">
      {/* Toolbar Atas */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:flex-row sm:items-center">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900">
            Pengelolaan Akun & Hak Peran
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Kelola tujuh jenis pengguna, pembuatan akun manual, impor massal Excel, dan status
            aktivasi akun.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => exportUsersToExcel(filteredUsers)}
            disabled={filteredUsers.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            <span>Ekspor Daftar</span>
          </button>

          {canImport && (
            <button
              type="button"
              onClick={() => {
                setParsedRows([]);
                setImportFileName('');
                setImportResult(null);
                setImportOpen(true);
              }}
              className="inline-flex items-center gap-2 rounded-lg border border-[#1D4ED8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1D4ED8] hover:bg-blue-50 whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="h-4 w-4" />
              <span>Impor Massal Excel</span>
            </button>
          )}

          {canManage && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#143058] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 text-[#E5B94C]" />
              <span>Tambah Pengguna</span>
            </button>
          )}
        </div>
      </div>

      {/* Tab Navigasi Pengguna vs Undangan */}
      {canManage && (
        <div className="flex items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('USERS')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'USERS' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Pengguna Terdaftar ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('INVITES')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors ${
              activeTab === 'INVITES' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Undangan Menunggu Aktivasi ({pendingInvites.length})
          </button>
        </div>
      )}

      {activeTab === 'USERS' ? (
        <div className="rounded-xl border border-slate-200 bg-white">
          {/* Bar Pencarian & Filter */}
          <div className="flex flex-col gap-3 border-b border-slate-200 p-4 md:flex-row md:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama pengguna, email, atau nomor identitas..."
                className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                aria-label="Filter role"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="ALL">Semua Role</option>
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter status akun"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="ALL">Semua Status</option>
                <option value="ACTIVE">Aktif</option>
                <option value="INACTIVE">Nonaktif</option>
                <option value="ARCHIVED">Diarsipkan</option>
              </select>
            </div>
          </div>

          {/* Tabel Pengguna */}
          {loading ? (
            <div className="p-8 text-center text-sm text-slate-500">Memuat data pengguna...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Belum Ada Pengguna Sesuai Filter"
                description="Tambahkan pengguna baru secara manual atau melalui impor file Excel."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">No.</th>
                    <th className="px-4 py-3">Nama Pengguna</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role</th>
                    <th className="px-4 py-3">Identitas Terkait</th>
                    <th className="px-4 py-3">Status Akun</th>
                    <th className="px-4 py-3">Tanggal Pembuatan</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredUsers.map((u, idx) => (
                    <tr key={u.uid} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-mono text-xs text-slate-500 tabular-nums">
                        {idx + 1}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900">{u.fullName}</td>
                      <td className="px-4 py-3 text-slate-600">{u.email}</td>
                      <td className="px-4 py-3 text-slate-800">{ROLE_LABELS[u.role]}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {u.identityType !== 'NONE' && u.identityNumber
                          ? `${u.identityType}: ${u.identityNumber}`
                          : '-'}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`text-xs font-semibold ${
                            u.status === 'ACTIVE'
                              ? 'text-emerald-700'
                              : u.status === 'INACTIVE'
                                ? 'text-red-700'
                                : 'text-amber-700'
                          }`}
                        >
                          {ACCOUNT_STATUS_LABELS[u.status]}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">
                        {formatDateTimeID(u.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetailUser(u)}
                            title="Lihat Detail"
                            className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canManage && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(u)}
                                title="Edit Pengguna"
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-[#1D4ED8]"
                              >
                                <Edit3 className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleResetPassword(u)}
                                title="Kirim Reset Password"
                                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-700"
                              >
                                <KeyRound className="h-4 w-4" />
                              </button>
                              {u.status === 'ACTIVE' ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStatusTarget({ user: u, nextStatus: 'INACTIVE' })
                                  }
                                  title="Nonaktifkan Akun"
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-700"
                                >
                                  <UserX className="h-4 w-4" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStatusTarget({ user: u, nextStatus: 'ACTIVE' })
                                  }
                                  title="Aktifkan Akun"
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-emerald-50 hover:text-emerald-700"
                                >
                                  <UserCheck className="h-4 w-4" />
                                </button>
                              )}
                              {u.status !== 'ARCHIVED' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setStatusTarget({ user: u, nextStatus: 'ARCHIVED' })
                                  }
                                  title="Arsipkan Akun"
                                  className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                >
                                  <Archive className="h-4 w-4" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        /* Tab Undangan Menunggu Aktivasi */
        <div className="rounded-xl border border-slate-200 bg-white">
          {pendingInvites.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="Tidak Ada Undangan Tertunda"
                description="Undangan muncul di sini jika akun dibuat sebelum metode Email/Password diaktifkan atau menunggu login pertama pengguna."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-3">Nama Lengkap</th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Role Ditetapkan</th>
                    <th className="px-4 py-3">Kaitan Data</th>
                    <th className="px-4 py-3">Tanggal Undangan</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {pendingInvites.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 font-semibold text-slate-900">{inv.fullName}</td>
                      <td className="px-4 py-3 text-slate-600">{inv.email}</td>
                      <td className="px-4 py-3">{ROLE_LABELS[inv.role]}</td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-600">
                        {inv.linkedEntityId || (inv.linkedStudentIds?.length ? `${inv.linkedStudentIds.length} anak` : '-')}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-500 tabular-nums">
                        {formatDateTimeID(inv.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            if (!profile) return;
                            try {
                              await revokePendingInvite(inv, {
                                uid: profile.uid,
                                fullName: profile.fullName,
                                role: profile.role,
                              });
                              notify('success', 'Undangan Dicabut', `Undangan ${inv.email} telah dibatalkan.`);
                              await loadData();
                            } catch (err) {
                              notify('error', 'Gagal Mencabut Undangan', formatReadableError(err));
                            }
                          }}
                          className="text-xs font-semibold text-red-700 hover:underline"
                        >
                          Cabut Undangan
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal Detail Pengguna */}
      <Modal
        open={Boolean(detailUser)}
        onClose={() => setDetailUser(null)}
        title="Detail Akun Pengguna"
        size="md"
      >
        {detailUser && (
          <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-slate-500">Nama Lengkap</dt>
              <dd className="font-semibold text-slate-900">{detailUser.fullName}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Email</dt>
              <dd className="text-slate-900">{detailUser.email}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Role</dt>
              <dd className="font-medium text-slate-900">{ROLE_LABELS[detailUser.role]}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Status Akun</dt>
              <dd className="font-semibold text-slate-900">
                {ACCOUNT_STATUS_LABELS[detailUser.status]}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Nomor Identitas</dt>
              <dd className="font-mono text-xs text-slate-800">
                {detailUser.identityType} · {detailUser.identityNumber || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Entitas Terkait</dt>
              <dd className="font-mono text-xs text-slate-800">
                {detailUser.linkedEntityType} · {detailUser.linkedEntityId || '-'}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">UID Sistem</dt>
              <dd className="truncate font-mono text-xs text-slate-600">{detailUser.uid}</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Dibuat Pada</dt>
              <dd className="text-xs text-slate-700">{formatDateTimeID(detailUser.createdAt)}</dd>
            </div>
          </dl>
        )}
      </Modal>

      {/* Modal Tambah / Edit Pengguna Manual */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingUser ? 'Edit Pengguna' : 'Tambah Pengguna Baru (Manual)'}
        subtitle={
          editingUser
            ? 'Perbarui peran, identitas, atau status akun pengguna.'
            : 'Sistem tidak menampilkan kata sandi permanen kepada administrator; pengguna menetapkan sandi secara mandiri melalui tautan aman.'
        }
        size="lg"
      >
        <form onSubmit={handleManualSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Nama Lengkap *</label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={150}
                value={formFullName}
                onChange={(e) => setFormFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Email *</label>
              <input
                type="email"
                required
                disabled={Boolean(editingUser)}
                value={formEmail}
                onChange={(e) => setFormEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm disabled:bg-slate-100 focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Role *</label>
              <select
                value={formRole}
                onChange={(e) => {
                  const nextRole = e.target.value as UserRole;
                  setFormRole(nextRole);
                  setFormLinkedEntityId('');
                  setFormLinkedStudentIds([]);
                  if (nextRole === 'PESERTA_DIDIK') setFormIdentityType('NISN');
                  else if (nextRole === 'ORANG_TUA') setFormIdentityType('NIK');
                  else if (nextRole === 'GURU_MAPEL' || nextRole === 'WALI_KELAS')
                    setFormIdentityType('NIP');
                }}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABELS[r]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">Status Akun *</label>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as 'ACTIVE' | 'INACTIVE')}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="ACTIVE">Aktif</option>
                <option value="INACTIVE">Nonaktif</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700">Jenis Identitas</label>
              <select
                value={formIdentityType}
                onChange={(e) => setFormIdentityType(e.target.value as IdentityType)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="NONE">Tidak Ada</option>
                <option value="NIP">NIP</option>
                <option value="NUPTK">NUPTK</option>
                <option value="NISN">NISN</option>
                <option value="NIK">NIK</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Nomor Identitas Terkait
              </label>
              <input
                type="text"
                maxLength={50}
                value={formIdentityNumber}
                onChange={(e) => setFormIdentityNumber(e.target.value)}
                placeholder="Opsional sesuai jenis identitas"
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
              />
            </div>
          </div>

          {/* Kaitan Entitas Berdasarkan Role */}
          {(formRole === 'GURU_MAPEL' || formRole === 'WALI_KELAS') && (
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Kaitkan dengan Profil Guru
              </label>
              <select
                value={formLinkedEntityId}
                onChange={(e) => setFormLinkedEntityId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="">-- Pilih Data Guru (atau biarkan kosong) --</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.fullName} ({t.nip || t.nuptk || t.id})
                  </option>
                ))}
              </select>
            </div>
          )}

          {formRole === 'PESERTA_DIDIK' && (
            <div>
              <label className="block text-sm font-medium text-slate-700">
                Kaitkan dengan Data Peserta Didik *
              </label>
              <select
                required={!editingUser}
                value={formLinkedEntityId}
                onChange={(e) => setFormLinkedEntityId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#1D4ED8] focus:outline-none"
              >
                <option value="">-- Pilih Peserta Didik Terdaftar --</option>
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} · Kelas {s.className || '-'} (NISN: {s.nisn || s.id})
                  </option>
                ))}
              </select>
              {students.length === 0 && (
                <p className="mt-1 text-xs text-amber-700">
                  Belum ada data siswa di menu Data Peserta Didik. Tambahkan profil siswa terlebih
                  dahulu sebelum membuat akun siswa.
                </p>
              )}
            </div>
          )}

          {formRole === 'ORANG_TUA' && !editingUser && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Profil Orang Tua (Opsional)
                  </label>
                  <select
                    value={formLinkedEntityId}
                    onChange={(e) => setFormLinkedEntityId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  >
                    <option value="">-- Buat tautan langsung --</option>
                    {parents.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.fullName} ({p.relationship})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700">
                    Hubungan Keluarga
                  </label>
                  <select
                    value={formParentRel}
                    onChange={(e) => setFormParentRel(e.target.value as ParentRelationship)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  >
                    <option value="AYAH">Ayah</option>
                    <option value="IBU">Ibu</option>
                    <option value="WALI">Wali</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Kaitkan dengan Satu atau Beberapa Anak Terverifikasi *
                </label>
                {students.length === 0 ? (
                  <p className="mt-1 text-xs text-amber-700">
                    Belum ada data peserta didik. Tambahkan data peserta didik terlebih dahulu.
                  </p>
                ) : (
                  <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2.5">
                    {students.map((s) => {
                      const checked = formLinkedStudentIds.includes(s.id);
                      return (
                        <label
                          key={s.id}
                          className="flex cursor-pointer items-center gap-2.5 rounded px-2 py-1 text-xs hover:bg-slate-50"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(ev) => {
                              if (ev.target.checked) {
                                setFormLinkedStudentIds((prev) => [...prev, s.id]);
                              } else {
                                setFormLinkedStudentIds((prev) => prev.filter((id) => id !== s.id));
                              }
                            }}
                          />
                          <span className="font-medium text-slate-900">{s.fullName}</span>
                          <span className="text-slate-500">
                            · Kelas {s.className || '-'} · NISN {s.nisn || '-'}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={formSaving}
              className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#143058] disabled:opacity-50"
            >
              {formSaving ? 'Menyimpan...' : editingUser ? 'Simpan Perubahan' : 'Buat Akun Pengguna'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Ubah Status */}
      <Modal
        open={Boolean(statusTarget)}
        onClose={() => setStatusTarget(null)}
        title="Konfirmasi Perubahan Status Akun"
        size="md"
      >
        {statusTarget && (
          <div>
            <p className="text-sm leading-relaxed text-slate-600">
              Anda akan mengubah status akun{' '}
              <strong className="text-slate-900">{statusTarget.user.fullName}</strong> (
              {statusTarget.user.email}) menjadi{' '}
              <strong className="text-slate-900">
                {ACCOUNT_STATUS_LABELS[statusTarget.nextStatus]}
              </strong>
              .
            </p>
            {statusTarget.nextStatus !== 'ACTIVE' && (
              <p className="mt-2 text-xs text-slate-500">
                Riwayat data tidak akan dihapus secara permanen, namun pengguna tidak lagi dapat
                mengakses aplikasi selama berstatus nonaktif/arsip.
              </p>
            )}
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setStatusTarget(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={statusUpdating}
                onClick={() => void handleConfirmStatusChange()}
                className="rounded-lg bg-[#0B1F3A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#143058] disabled:opacity-50"
              >
                {statusUpdating ? 'Memproses...' : 'Konfirmasi Perubahan'}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Impor Massal Excel */}
      <Modal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        title="Pembuatan Akun Massal melalui Excel"
        subtitle="Unduh template resmi, isi data akun, periksa pratinjau validasi, lalu jalankan pemrosesan batch aman."
        size="xl"
      >
        <div className="space-y-5">
          {/* Langkah 1 & 2 */}
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                1. Unduh Template & Siapkan File Excel
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Kolom wajib: Nama Lengkap, Email, Role, Jenis Identitas, ID Data Terkait, Status.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={downloadBulkUserTemplate}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-4 w-4" />
                Unduh Template (.xlsx)
              </button>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700">
                <Upload className="h-4 w-4" />
                <span>Unggah File Excel</span>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleExcelFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {/* Pratinjau Validasi */}
          {parsedRows.length > 0 && !importResult && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-slate-600">
                  File: <strong className="text-slate-900">{importFileName}</strong> · Total{' '}
                  <strong className="tabular-nums">{parsedRows.length}</strong> baris ·{' '}
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    {validImportCount} valid
                  </span>{' '}
                  ·{' '}
                  <span className="font-semibold text-red-700 tabular-nums">
                    {invalidImportCount} bermasalah
                  </span>
                </div>
              </div>

              <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Baris</th>
                      <th className="px-3 py-2">Nama Lengkap</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Role</th>
                      <th className="px-3 py-2">Status Validasi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {parsedRows.map((row) => (
                      <tr key={row.rowNumber} className={row.isValid ? 'bg-white' : 'bg-red-50/60'}>
                        <td className="px-3 py-2 font-mono tabular-nums">{row.rowNumber}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{row.fullName || '-'}</td>
                        <td className="px-3 py-2 text-slate-700">{row.email || '-'}</td>
                        <td className="px-3 py-2 font-mono">{row.roleRaw || '-'}</td>
                        <td className="px-3 py-2">
                          {row.isValid ? (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Siap Diproses
                            </span>
                          ) : (
                            <div className="flex items-start gap-1 text-red-700">
                              <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                              <span>{row.errors.join(' ')}</span>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={importing || validImportCount === 0}
                  onClick={() => void handleExecuteImport()}
                  className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-sm font-semibold text-white hover:bg-[#143058] disabled:opacity-50"
                >
                  {importing
                    ? 'Memproses Batch...'
                    : `Konfirmasi & Proses ${validImportCount} Akun Valid`}
                </button>
              </div>
            </div>
          )}

          {/* Laporan Hasil Impor */}
          {importResult && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-bold text-slate-900">
                  Laporan Hasil Impor Massal (ID Batch: {importResult.batchId})
                </p>
                <div className="mt-2 flex flex-wrap gap-4 text-xs">
                  <span className="font-semibold text-emerald-700 tabular-nums">
                    Berhasil: {importResult.summary.successCount}
                  </span>
                  <span className="font-semibold text-amber-700 tabular-nums">
                    Dilewati: {importResult.summary.skippedCount}
                  </span>
                  <span className="font-semibold text-red-700 tabular-nums">
                    Gagal: {importResult.summary.failedCount}
                  </span>
                </div>
              </div>

              <div className="max-h-72 overflow-auto rounded-xl border border-slate-200">
                <table className="w-full border-collapse text-left text-xs">
                  <thead className="sticky top-0 bg-slate-100 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Baris</th>
                      <th className="px-3 py-2">Email</th>
                      <th className="px-3 py-2">Hasil</th>
                      <th className="px-3 py-2">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {importResult.items.map((item) => (
                      <tr key={item.id}>
                        <td className="px-3 py-2 font-mono tabular-nums">{item.rowNumber}</td>
                        <td className="px-3 py-2 text-slate-800">{item.email}</td>
                        <td className="px-3 py-2 font-semibold">
                          <span
                            className={
                              item.outcome === 'SUCCESS'
                                ? 'text-emerald-700'
                                : item.outcome === 'SKIPPED'
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                            }
                          >
                            {item.outcome}
                          </span>
                        </td>
                        <td className="px-3 py-2 text-slate-600">{item.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="rounded-lg bg-[#0B1F3A] px-5 py-2 text-sm font-semibold text-white"
                >
                  Selesai
                </button>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
