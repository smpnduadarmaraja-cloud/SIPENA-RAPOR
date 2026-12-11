import { useEffect, useState } from 'react';
import {
  BookOpen,
  Building2,
  CalendarRange,
  FileClock,
  GraduationCap,
  ShieldCheck,
  UserCheck,
  Users,
  UsersRound,
} from 'lucide-react';
import { ACCOUNT_STATUS_LABELS, ROLE_LABELS } from '../../config/constants';
import { useAuth } from '../../contexts/AuthContext';
import { fetchAcademicYears, fetchSemesters } from '../../services/academicService';
import { fetchAuditLogs } from '../../services/auditService';
import {
  fetchLinkedStudentsForParent,
  fetchStudentById,
  fetchStudents,
  fetchTeacherById,
  fetchTeachers,
} from '../../services/directoryService';
import { fetchAllUsers } from '../../services/userService';
import type {
  AcademicYear,
  AppRouteKey,
  AuditLogEntry,
  Semester,
  StudentProfile,
  TeacherProfile,
  UserProfile,
} from '../../types';
import { formatDateTimeID } from '../../utils/validation';
import { EmptyState, StatCard } from '../../components/StatCard';
import { SchoolCrest } from '../../components/SchoolCrest';

interface DashboardPageProps {
  onNavigate: (route: AppRouteKey) => void;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const { profile, school } = useAuth();
  const [loading, setLoading] = useState(true);

  const [users, setUsers] = useState<UserProfile[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [students, setStudents] = useState<StudentProfile[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [semesters, setSemesters] = useState<Semester[]>([]);
  const [recentLogs, setRecentLogs] = useState<AuditLogEntry[]>([]);

  const [ownTeacher, setOwnTeacher] = useState<TeacherProfile | null>(null);
  const [ownStudent, setOwnStudent] = useState<StudentProfile | null>(null);
  const [linkedChildren, setLinkedChildren] = useState<StudentProfile[]>([]);

  useEffect(() => {
    if (!profile) return;
    let active = true;

    const load = async () => {
      setLoading(true);
      try {
        const role = profile.role;
        const [yearsData, semData] = await Promise.all([
          fetchAcademicYears().catch(() => []),
          fetchSemesters().catch(() => []),
        ]);
        if (!active) return;
        setAcademicYears(yearsData);
        setSemesters(semData);

        if (role === 'ADMINISTRATOR' || role === 'KEPALA_SEKOLAH' || role === 'WAKASEK_KURIKULUM') {
          const [uList, tList, sList] = await Promise.all([
            fetchAllUsers().catch(() => []),
            fetchTeachers().catch(() => []),
            fetchStudents().catch(() => []),
          ]);
          if (!active) return;
          setUsers(uList);
          setTeachers(tList);
          setStudents(sList);

          if (role === 'ADMINISTRATOR' || role === 'KEPALA_SEKOLAH') {
            const logs = await fetchAuditLogs({ maxRows: 8 }).catch(() => []);
            if (active) setRecentLogs(logs);
          }
        } else if (role === 'GURU_MAPEL' || role === 'WALI_KELAS') {
          const [teacherDoc, sList] = await Promise.all([
            profile.linkedEntityId ? fetchTeacherById(profile.linkedEntityId).catch(() => null) : Promise.resolve(null),
            fetchStudents().catch(() => []),
          ]);
          if (!active) return;
          setOwnTeacher(teacherDoc);
          setStudents(sList);
        } else if (role === 'ORANG_TUA') {
          const children = await fetchLinkedStudentsForParent(profile.uid).catch(() => []);
          if (active) setLinkedChildren(children);
        } else if (role === 'PESERTA_DIDIK') {
          if (profile.linkedEntityId) {
            const studentDoc = await fetchStudentById(profile.linkedEntityId).catch(() => null);
            if (active) setOwnStudent(studentDoc);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();
    return () => {
      active = false;
    };
  }, [profile]);

  if (!profile) return null;

  const activeYear = academicYears.find((y) => y.isActive)?.label || school.activeAcademicYear || '2026/2027';
  const activeSemester = semesters.find((s) => s.isActive)?.name || 'Belum ditetapkan';

  const countByRole = (r: UserProfile['role']) => users.filter((u) => u.role === r).length;
  const activeAccountCount = users.filter((u) => u.status === 'ACTIVE').length;
  const inactiveAccountCount = users.filter((u) => u.status !== 'ACTIVE').length;
  const uniqueClasses = new Set(students.map((s) => s.className).filter(Boolean)).size;

  const renderSchoolBanner = () => (
    <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-200 bg-white p-6 md:flex-row md:items-center">
      <div className="flex items-center gap-4">
        <SchoolCrest logoUrl={school.logoUrl} schoolName={school.name} size="lg" />
        <div>
          <p className="text-xs font-semibold text-[#1D4ED8]">
            Selamat datang, {profile.fullName}
          </p>
          <h2 className="font-display text-xl font-bold text-slate-900">{school.name}</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {school.address}, {school.village}, {school.district}, {school.regency} · NPSN:{' '}
            {school.npsn || 'Belum diisi'}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-6 border-t border-slate-100 pt-3 text-xs md:border-t-0 md:pt-0">
        <div>
          <p className="text-slate-500">Peran Aktif</p>
          <p className="mt-0.5 font-semibold text-[#0B1F3A]">{ROLE_LABELS[profile.role]}</p>
        </div>
        <div>
          <p className="text-slate-500">Tahun Pelajaran</p>
          <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">{activeYear}</p>
        </div>
        <div>
          <p className="text-slate-500">Semester Aktif</p>
          <p className="mt-0.5 font-semibold text-slate-900">{activeSemester}</p>
        </div>
      </div>
    </div>
  );

  if (loading) {
    return (
      <div className="space-y-6">
        {renderSchoolBanner()}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      </div>
    );
  }

  // A. DASHBOARD ADMINISTRATOR
  if (profile.role === 'ADMINISTRATOR') {
    return (
      <div className="space-y-6">
        {renderSchoolBanner()}

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <StatCard label="Total Pengguna" value={users.length} icon={<Users className="h-4 w-4" />} />
          <StatCard label="Akun Aktif" value={activeAccountCount} note="Siap mengakses sistem" />
          <StatCard label="Akun Nonaktif / Arsip" value={inactiveAccountCount} note="Akses diblokir" />
          <StatCard label="Administrator" value={countByRole('ADMINISTRATOR')} />
          <StatCard label="Kepala Sekolah" value={countByRole('KEPALA_SEKOLAH')} />
          <StatCard label="Guru Mapel" value={countByRole('GURU_MAPEL')} />
          <StatCard label="Wali Kelas" value={countByRole('WALI_KELAS')} />
          <StatCard label="Wakasek Kurikulum" value={countByRole('WAKASEK_KURIKULUM')} />
          <StatCard label="Orang Tua / Wali" value={countByRole('ORANG_TUA')} />
          <StatCard label="Peserta Didik" value={countByRole('PESERTA_DIDIK')} />
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-8">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-slate-900">
                Aktivitas Terakhir Sistem
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('audit-logs')}
                className="text-xs font-semibold text-[#1D4ED8] hover:underline"
              >
                Lihat Semua Audit Log
              </button>
            </div>
            {recentLogs.length === 0 ? (
              <p className="text-sm text-slate-500">Belum ada catatan aktivitas sistem.</p>
            ) : (
              <div className="divide-y divide-slate-100">
                {recentLogs.map((log) => (
                  <div key={log.id} className="flex items-start justify-between gap-4 py-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-900">{log.summary}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {log.actorName} · {log.actionType}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                      {formatDateTimeID(log.createdAt)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:col-span-4">
            <h3 className="font-display text-base font-bold text-slate-900">
              Pintasan Administrasi
            </h3>
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => onNavigate('users')}
                className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <span>Manajemen Pengguna & Impor Excel</span>
                <Users className="h-4 w-4 text-[#1D4ED8]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('school')}
                className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <span>Perbarui Identitas & Logo Sekolah</span>
                <Building2 className="h-4 w-4 text-[#1D4ED8]" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('permissions')}
                className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-4 py-3 text-left text-sm font-medium text-slate-800 hover:bg-slate-50"
              >
                <span>Pengaturan Hak Akses Role</span>
                <ShieldCheck className="h-4 w-4 text-[#1D4ED8]" />
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // B. DASHBOARD KEPALA SEKOLAH
  if (profile.role === 'KEPALA_SEKOLAH') {
    return (
      <div className="space-y-6">
        {renderSchoolBanner()}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Akun Terdaftar" value={users.length} icon={<Users className="h-4 w-4" />} />
          <StatCard label="Data Guru Terdaftar" value={teachers.length} icon={<UserCheck className="h-4 w-4" />} />
          <StatCard label="Data Peserta Didik" value={students.length} icon={<GraduationCap className="h-4 w-4" />} />
          <StatCard label="Rombongan Belajar Terdata" value={uniqueClasses} icon={<BookOpen className="h-4 w-4" />} />
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-base font-bold text-slate-900">
              Informasi Aktivitas Sistem Terkini
            </h3>
            {recentLogs.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">Belum ada aktivitas tercatat.</p>
            ) : (
              <div className="mt-3 divide-y divide-slate-100">
                {recentLogs.slice(0, 5).map((log) => (
                  <div key={log.id} className="py-2.5 text-sm">
                    <p className="font-medium text-slate-800">{log.summary}</p>
                    <p className="text-xs text-slate-500">{formatDateTimeID(log.createdAt)}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <h3 className="font-display text-base font-bold text-slate-900">
              Monitoring Akademik & Rapor (Persiapan Fase 2)
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Pada Fase 1, fondasi identitas sekolah, data pengguna, serta struktur tahun pelajaran{' '}
              <strong>{activeYear}</strong> telah siap. Modul pemeriksaan nilai akhir dan pengesahan
              rapor digital akan diaktifkan pada Fase 2.
            </p>
          </div>
        </div>
      </div>
    );
  }

  // C. DASHBOARD WAKASEK KURIKULUM
  if (profile.role === 'WAKASEK_KURIKULUM') {
    const dataReady = teachers.length > 0 && students.length > 0 && academicYears.length > 0;
    return (
      <div className="space-y-6">
        {renderSchoolBanner()}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Jumlah Guru" value={teachers.length} icon={<UserCheck className="h-4 w-4" />} />
          <StatCard label="Jumlah Kelas Terdata" value={uniqueClasses} icon={<BookOpen className="h-4 w-4" />} />
          <StatCard label="Jumlah Peserta Didik" value={students.length} icon={<GraduationCap className="h-4 w-4" />} />
          <StatCard label="Tahun Pelajaran Aktif" value={activeYear} icon={<CalendarRange className="h-4 w-4" />} />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-900">
            Status Kesiapan Data Akademik
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            {dataReady
              ? 'Profil dasar guru, peserta didik, dan tahun pelajaran telah tersedia untuk dilanjutkan ke pembagian tugas mengajar Fase 2.'
              : 'Data guru atau peserta didik masih belum lengkap. Silakan lengkapi melalui menu Data Guru, Data Peserta Didik, Tahun Pelajaran, dan Semester.'}
          </p>
        </div>
      </div>
    );
  }

  // D. DASHBOARD GURU MAPEL
  if (profile.role === 'GURU_MAPEL') {
    const subjects = ownTeacher?.assignedSubjects || [];
    return (
      <div className="space-y-6">
        {renderSchoolBanner()}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Identitas Guru"
            value={ownTeacher?.nip || profile.identityNumber || 'Belum diisi'}
            note={ownTeacher?.fullName || profile.fullName}
          />
          <StatCard
            label="Mata Pelajaran Diampu"
            value={subjects.length}
            note={subjects.length ? subjects.join(', ') : 'Penugasan mapel disiapkan di Fase 2'}
          />
          <StatCard
            label="Data Siswa Terdaftar"
            value={students.length}
            note="Total profil siswa pada direktori sekolah"
          />
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-900">
            Informasi Akademik Guru Mata Pelajaran
          </h3>
          <p className="mt-2 text-sm text-slate-600">
            Modul input nilai formatif, sumatif, dan deskripsi capaian kompetensi akan dibuka pada
            Fase 2 setelah pengaturan mata pelajaran dan rombongan belajar ditetapkan oleh Wakasek
            Kurikulum.
          </p>
        </div>
      </div>
    );
  }

  // E. DASHBOARD WALI KELAS
  if (profile.role === 'WALI_KELAS') {
    const homeroomClass = ownTeacher?.homeroomClass || '';
    const classStudents = homeroomClass
      ? students.filter((s) => s.className.toLowerCase() === homeroomClass.toLowerCase())
      : [];
    return (
      <div className="space-y-6">
        {renderSchoolBanner()}
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="Kelas Binaan"
            value={homeroomClass || 'Belum ditetapkan'}
            note="Berdasarkan profil guru terkait"
          />
          <StatCard
            label="Jumlah Siswa Binaan"
            value={classStudents.length}
            note={homeroomClass ? `Siswa pada kelas ${homeroomClass}` : 'Menunggu penetapan kelas'}
          />
          <StatCard label="Status Rapor" value="Persiapan Fase 2" note={`TP ${activeYear}`} />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-900">
            Daftar Siswa Kelas Binaan
          </h3>
          {classStudents.length === 0 ? (
            <p className="mt-2 text-sm text-slate-500">
              Data siswa di kelas binaan belum tersedia. Pastikan profil guru dan kelas peserta
              didik telah diisi.
            </p>
          ) : (
            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs text-slate-500">
                    <th className="py-2 pr-4">NISN</th>
                    <th className="py-2 pr-4">Nama Peserta Didik</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {classStudents.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 pr-4 font-mono text-xs tabular-nums">{s.nisn || '-'}</td>
                      <td className="py-2.5 pr-4 font-medium text-slate-900">{s.fullName}</td>
                      <td className="py-2.5 text-xs text-slate-600">{s.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  // F. DASHBOARD ORANG TUA / WALI
  if (profile.role === 'ORANG_TUA') {
    return (
      <div className="space-y-6">
        {renderSchoolBanner()}
        <div className="grid gap-4 sm:grid-cols-2">
          <StatCard
            label="Profil Orang Tua / Wali"
            value={profile.fullName}
            note={profile.email}
            icon={<UsersRound className="h-4 w-4" />}
          />
          <StatCard
            label="Anak Terhubung Terverifikasi"
            value={linkedChildren.length}
            note="Hanya menampilkan peserta didik yang ditautkan Administrator"
          />
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6">
          <h3 className="font-display text-base font-bold text-slate-900">
            Daftar Anak Terhubung & Informasi Rapor
          </h3>
          {linkedChildren.length === 0 ? (
            <div className="mt-4">
              <EmptyState
                title="Belum Ada Data Anak Terhubung"
                description="Hubungi Administrator SMP Negeri 2 Darmaraja untuk menautkan akun Anda dengan data peserta didik."
              />
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {linkedChildren.map((child) => (
                <div key={child.id} className="rounded-xl border border-slate-200 p-4">
                  <p className="font-semibold text-slate-900">{child.fullName}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Kelas {child.className || '-'} · NISN {child.nisn || '-'}
                  </p>
                  <p className="mt-3 text-xs text-slate-600">
                    Rapor diterbitkan: Belum ada rapor yang diterbitkan pada Fase 1.
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  // G. DASHBOARD PESERTA DIDIK
  return (
    <div className="space-y-6">
      {renderSchoolBanner()}
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Profil Peserta Didik"
          value={ownStudent?.fullName || profile.fullName}
          note={`NISN: ${ownStudent?.nisn || profile.identityNumber || 'Belum tersedia'}`}
        />
        <StatCard
          label="Kelas Saat Ini"
          value={ownStudent?.className || 'Belum ditetapkan'}
          note={`Tingkat ${ownStudent?.gradeLevel || '-'}`}
        />
        <StatCard
          label="Status Akun"
          value={ACCOUNT_STATUS_LABELS[profile.status]}
          note={`TP ${activeYear}`}
        />
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-2">
          <FileClock className="h-4 w-4 text-[#0B1F3A]" />
          <h3 className="font-display text-base font-bold text-slate-900">
            Informasi Hasil Belajar & Rapor
          </h3>
        </div>
        <p className="mt-2 text-sm text-slate-600">
          Belum ada nilai atau rapor yang diterbitkan pada Fase 1. Riwayat hasil belajar dan unduhan
          rapor akan muncul di sini setelah sekolah menerbitkan rapor pada tahun pelajaran{' '}
          {activeYear}.
        </p>
      </div>
    </div>
  );
}
