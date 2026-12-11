import type { PermissionKey, SchoolProfile, UserRole } from '../types';

export const DEFAULT_SCHOOL_ID = 'smpn2_darmaraja';
export const DEFAULT_SETTINGS_ID = 'default';
export const BOOTSTRAP_ADMIN_EMAIL = 'smpnduadarmaraja@gmail.com';

export const INITIAL_SCHOOL_DEFAULTS: Omit<SchoolProfile, 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'> = {
  id: DEFAULT_SCHOOL_ID,
  name: 'SMP NEGERI 2 DARMARAJA',
  npsn: '',
  educationLevel: 'SMP',
  address: 'Jalan Pataruman',
  village: 'Desa Neglasari',
  district: 'Kecamatan Darmaraja',
  regency: 'Kabupaten Sumedang',
  province: 'Provinsi Jawa Barat',
  postalCode: '',
  phone: '',
  email: '',
  website: '',
  logoUrl: '',
  principalName: '',
  principalNip: '',
  activeAcademicYear: '2026/2027',
  status: 'ACTIVE',
};

export const ROLE_LABELS: Record<UserRole, string> = {
  ADMINISTRATOR: 'Administrator',
  KEPALA_SEKOLAH: 'Kepala Sekolah',
  WAKASEK_KURIKULUM: 'Wakasek Bidang Kurikulum',
  GURU_MAPEL: 'Guru Mata Pelajaran',
  WALI_KELAS: 'Wali Kelas',
  ORANG_TUA: 'Orang Tua / Wali',
  PESERTA_DIDIK: 'Peserta Didik',
};

export const ROLE_DESCRIPTIONS: Record<UserRole, string> = {
  ADMINISTRATOR:
    'Mengelola identitas sekolah, seluruh akun pengguna, penetapan peran, hak akses, konfigurasi aplikasi, serta memantau audit log.',
  KEPALA_SEKOLAH:
    'Memantau ringkasan operasional sekolah, laporan akademik, statistik pengguna, dan persetujuan rapor pada tahap berikutnya.',
  WAKASEK_KURIKULUM:
    'Mengelola pengaturan tahun pelajaran, semester, profil guru dan peserta didik, serta memantau kesiapan penilaian.',
  GURU_MAPEL:
    'Mengelola profil sendiri serta kelas dan mata pelajaran yang ditugaskan untuk penilaian pada tahap berikutnya.',
  WALI_KELAS:
    'Mengelola data kelas binaan, melihat ringkasan peserta didik binaan, dan menyiapkan administrasi wali kelas.',
  ORANG_TUA:
    'Melihat profil sendiri, daftar anak yang terhubung secara terverifikasi, serta informasi penerbitan rapor anak.',
  PESERTA_DIDIK:
    'Melihat profil pribadi, informasi kelas, dan hasil belajar yang telah diterbitkan oleh sekolah.',
};

export const DEFAULT_ROLE_PERMISSIONS: Record<UserRole, PermissionKey[]> = {
  ADMINISTRATOR: [
    'school.view',
    'school.edit',
    'users.view',
    'users.manage',
    'users.import',
    'roles.manage',
    'teachers.view',
    'teachers.manage',
    'students.view',
    'students.manage',
    'parents.view',
    'parents.manage',
    'academic.view',
    'academic.manage',
    'report.view_all',
    'audit.view',
    'settings.manage',
  ],
  KEPALA_SEKOLAH: [
    'school.view',
    'users.view',
    'teachers.view',
    'students.view',
    'parents.view',
    'academic.view',
    'report.view_all',
    'audit.view',
  ],
  WAKASEK_KURIKULUM: [
    'school.view',
    'users.view',
    'teachers.view',
    'teachers.manage',
    'students.view',
    'students.manage',
    'academic.view',
    'academic.manage',
    'grades.verify',
    'report.view_all',
  ],
  GURU_MAPEL: ['school.view', 'academic.view', 'students.view', 'grades.manage'],
  WALI_KELAS: ['school.view', 'academic.view', 'students.view', 'homeroom.manage'],
  ORANG_TUA: ['school.view', 'report.view_child'],
  PESERTA_DIDIK: ['school.view', 'report.view_self'],
};

export const ALL_PERMISSIONS: Array<{ key: PermissionKey; label: string; group: string }> = [
  { key: 'school.view', label: 'Lihat Identitas Sekolah', group: 'Sekolah' },
  { key: 'school.edit', label: 'Ubah Identitas Sekolah', group: 'Sekolah' },
  { key: 'users.view', label: 'Lihat Daftar Pengguna', group: 'Pengguna & Akses' },
  { key: 'users.manage', label: 'Kelola Akun Pengguna', group: 'Pengguna & Akses' },
  { key: 'users.import', label: 'Impor Pengguna Massal Excel', group: 'Pengguna & Akses' },
  { key: 'roles.manage', label: 'Kelola Hak Akses Role', group: 'Pengguna & Akses' },
  { key: 'teachers.view', label: 'Lihat Data Guru', group: 'Direktori Akademik' },
  { key: 'teachers.manage', label: 'Kelola Data Guru', group: 'Direktori Akademik' },
  { key: 'students.view', label: 'Lihat Data Peserta Didik', group: 'Direktori Akademik' },
  { key: 'students.manage', label: 'Kelola Data Peserta Didik', group: 'Direktori Akademik' },
  { key: 'parents.view', label: 'Lihat Data Orang Tua/Wali', group: 'Direktori Akademik' },
  { key: 'parents.manage', label: 'Kelola Data Orang Tua/Wali', group: 'Direktori Akademik' },
  { key: 'academic.view', label: 'Lihat Tahun Pelajaran & Semester', group: 'Kurikulum' },
  { key: 'academic.manage', label: 'Kelola Tahun Pelajaran & Semester', group: 'Kurikulum' },
  { key: 'grades.manage', label: 'Kelola Penilaian (Fase 2)', group: 'Penilaian & Rapor' },
  { key: 'grades.verify', label: 'Verifikasi Nilai (Fase 2)', group: 'Penilaian & Rapor' },
  { key: 'homeroom.manage', label: 'Kelola Kelas Binaan (Fase 2)', group: 'Penilaian & Rapor' },
  { key: 'report.view_all', label: 'Monitoring Laporan Hasil Belajar', group: 'Penilaian & Rapor' },
  { key: 'report.view_child', label: 'Lihat Rapor Anak Terhubung', group: 'Penilaian & Rapor' },
  { key: 'report.view_self', label: 'Lihat Nilai & Rapor Sendiri', group: 'Penilaian & Rapor' },
  { key: 'audit.view', label: 'Lihat Audit Log Sistem', group: 'Keamanan & Sistem' },
  { key: 'settings.manage', label: 'Kelola Pengaturan Aplikasi', group: 'Keamanan & Sistem' },
];

export const ACCOUNT_STATUS_LABELS = {
  ACTIVE: 'Aktif',
  INACTIVE: 'Nonaktif',
  ARCHIVED: 'Diarsipkan',
  PENDING_INVITE: 'Menunggu Aktivasi',
} as const;

export const MAX_LENGTHS = {
  id: 128,
  fullName: 150,
  email: 150,
  identityNumber: 50,
  schoolName: 150,
  npsn: 20,
  address: 250,
  regionField: 100,
  postalCode: 10,
  phone: 30,
  website: 150,
  logoUrl: 500,
  principalNip: 40,
  academicYear: 20,
  summary: 500,
  notes: 300,
} as const;

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;
