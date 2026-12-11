import * as XLSX from 'xlsx';
import { ACCOUNT_STATUS_LABELS, ROLE_LABELS } from '../config/constants';
import type {
  BulkImportParsedRow,
  IdentityType,
  ParentProfile,
  StudentProfile,
  TeacherProfile,
  UserProfile,
  UserRole,
} from '../types';
import { isValidEmail } from './validation';

const VALID_ROLES: UserRole[] = [
  'ADMINISTRATOR',
  'KEPALA_SEKOLAH',
  'WAKASEK_KURIKULUM',
  'GURU_MAPEL',
  'WALI_KELAS',
  'ORANG_TUA',
  'PESERTA_DIDIK',
];

const VALID_IDENTITY_TYPES: IdentityType[] = ['NIP', 'NUPTK', 'NISN', 'NIK', 'NONE'];

export function downloadBulkUserTemplate(): void {
  const headers = [
    'Nama Lengkap',
    'Email',
    'Role',
    'Jenis Identitas',
    'ID Data Terkait',
    'Status',
  ];

  const guideRows = [
    ['Contoh: Budi Santoso (Hapus baris contoh ini sebelum impor)', 'budi.guru@contoh.sch.id', 'GURU_MAPEL', 'NIP', 'ID_GURU_TERDAFTAR', 'ACTIVE'],
    ['Petunjuk Nilai Role yang Valid:', VALID_ROLES.join(' | '), '', '', '', ''],
    ['Petunjuk Jenis Identitas yang Valid:', VALID_IDENTITY_TYPES.join(' | '), '', '', '', ''],
    ['Petunjuk Status yang Valid:', 'ACTIVE | INACTIVE', '', '', '', ''],
  ];

  const worksheet = XLSX.utils.aoa_to_sheet([headers, ...guideRows]);
  worksheet['!cols'] = [
    { wch: 42 },
    { wch: 30 },
    { wch: 24 },
    { wch: 18 },
    { wch: 24 },
    { wch: 14 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Template_Akun_SIPENA');
  XLSX.writeFile(workbook, 'Template_Impor_Akun_SIPENA_RAPOR.xlsx');
}

export function exportUsersToExcel(users: UserProfile[]): void {
  const rows = users.map((u, idx) => ({
    No: idx + 1,
    'Nama Pengguna': u.fullName,
    Email: u.email,
    Role: ROLE_LABELS[u.role] || u.role,
    'Jenis Identitas': u.identityType,
    'Nomor Identitas': u.identityNumber || '-',
    'ID Data Terkait': u.linkedEntityId || '-',
    Status: ACCOUNT_STATUS_LABELS[u.status] || u.status,
  }));

  const worksheet = XLSX.utils.json_to_sheet(rows);
  worksheet['!cols'] = [
    { wch: 6 },
    { wch: 28 },
    { wch: 30 },
    { wch: 24 },
    { wch: 16 },
    { wch: 22 },
    { wch: 22 },
    { wch: 18 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Daftar_Pengguna');
  const today = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `Daftar_Pengguna_SIPENA_${today}.xlsx`);
}

export async function parseAndValidateUserExcel(
  file: File,
  context: {
    existingEmails: Set<string>;
    teachers: TeacherProfile[];
    students: StudentProfile[];
    parents: ParentProfile[];
  },
): Promise<BulkImportParsedRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheetName = workbook.SheetNames[0];
  if (!firstSheetName) {
    throw new Error('File Excel tidak memiliki lembar kerja (sheet) yang dapat dibaca.');
  }

  const sheet = workbook.Sheets[firstSheetName];
  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

  const teacherIds = new Set(context.teachers.map((t) => t.id));
  const studentIds = new Set(context.students.map((s) => s.id));
  const parentIds = new Set(context.parents.map((p) => p.id));
  const seenEmailsInFile = new Set<string>();

  const parsed: BulkImportParsedRow[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2;
    const fullName = String(raw['Nama Lengkap'] ?? raw['nama_lengkap'] ?? '').trim();
    const email = String(raw['Email'] ?? raw['email'] ?? '').trim().toLowerCase();
    const roleRaw = String(raw['Role'] ?? raw['role'] ?? '').trim().toUpperCase();
    const identityTypeRaw = String(raw['Jenis Identitas'] ?? raw['jenis_identitas'] ?? 'NONE').trim().toUpperCase();
    const linkedEntityId = String(raw['ID Data Terkait'] ?? raw['id_data_terkait'] ?? '').trim();
    const statusRaw = String(raw['Status'] ?? raw['status'] ?? 'ACTIVE').trim().toUpperCase();

    // Lewati baris petunjuk jika pengguna lupa menghapusnya dari template
    if (
      fullName.startsWith('Petunjuk ') ||
      fullName.startsWith('Contoh:')
    ) {
      return;
    }

    const errors: string[] = [];

    if (!fullName || fullName.length < 2) {
      errors.push('Kolom wajib Nama Lengkap kosong atau terlalu pendek.');
    }

    if (!email) {
      errors.push('Kolom wajib Email kosong.');
    } else if (!isValidEmail(email)) {
      errors.push('Format alamat email tidak valid.');
    } else {
      if (context.existingEmails.has(email)) {
        errors.push('Email sudah terdaftar di sistem.');
      }
      if (seenEmailsInFile.has(email)) {
        errors.push('Email duplikat di dalam file Excel.');
      }
      seenEmailsInFile.add(email);
    }

    const validRole = VALID_ROLES.includes(roleRaw as UserRole) ? (roleRaw as UserRole) : undefined;
    if (!validRole) {
      errors.push(`Role "${roleRaw || '-'}" tidak dikenal oleh sistem.`);
    }

    const validIdentityType = VALID_IDENTITY_TYPES.includes(identityTypeRaw as IdentityType)
      ? (identityTypeRaw as IdentityType)
      : undefined;
    if (!validIdentityType) {
      errors.push(`Jenis identitas "${identityTypeRaw}" tidak valid (gunakan NIP/NUPTK/NISN/NIK/NONE).`);
    }

    const assignedStatus =
      statusRaw === 'ACTIVE' || statusRaw === 'AKTIF'
        ? 'ACTIVE'
        : statusRaw === 'INACTIVE' || statusRaw === 'NONAKTIF'
          ? 'INACTIVE'
          : undefined;
    if (!assignedStatus) {
      errors.push(`Status "${statusRaw}" tidak valid (gunakan ACTIVE atau INACTIVE).`);
    }

    if (validRole === 'GURU_MAPEL' || validRole === 'WALI_KELAS') {
      if (linkedEntityId && !teacherIds.has(linkedEntityId)) {
        errors.push(`ID data guru "${linkedEntityId}" tidak ditemukan di direktori guru.`);
      }
    } else if (validRole === 'PESERTA_DIDIK') {
      if (!linkedEntityId) {
        errors.push('Akun Peserta Didik wajib menyertakan ID Data Terkait siswa.');
      } else if (!studentIds.has(linkedEntityId)) {
        errors.push(`ID data siswa "${linkedEntityId}" tidak ditemukan di direktori peserta didik.`);
      }
    } else if (validRole === 'ORANG_TUA') {
      if (!linkedEntityId) {
        errors.push('Akun Orang Tua/Wali wajib menyertakan ID Siswa (atau daftar ID Siswa dipisah koma) atau ID Orang Tua.');
      } else {
        const candidateIds = linkedEntityId.split(',').map((s) => s.trim()).filter(Boolean);
        const allValidStudents = candidateIds.length > 0 && candidateIds.every((id) => studentIds.has(id));
        const validParent = candidateIds.length === 1 && parentIds.has(candidateIds[0]);
        if (!allValidStudents && !validParent) {
          errors.push(`Hubungan orang tua dan siswa "${linkedEntityId}" tidak valid atau ID siswa tidak ditemukan.`);
        }
      }
    }

    parsed.push({
      rowNumber,
      fullName,
      email,
      roleRaw,
      role: validRole,
      identityTypeRaw,
      identityType: validIdentityType,
      linkedEntityId,
      statusRaw,
      assignedStatus,
      isValid: errors.length === 0,
      errors,
    });
  });

  return parsed;
}

export function downloadTeachersTemplate(): void {
  const headers = [
    'Nama Lengkap',
    'NIP',
    'NUPTK',
    'Email',
    'Nomor Telepon',
    'Mata Pelajaran (Pisah Koma)',
    'Wali Kelas',
    'Status Kepegawaian',
    'Status',
  ];
  const guideRows = [
    [
      'Contoh: Siti Aminah, S.Pd. (Hapus baris contoh ini sebelum impor)',
      '198501012010012001',
      '1234567890123456',
      'siti.guru@contoh.sch.id',
      '081234567890',
      'Matematika, Prakarya',
      'VII-A',
      'PNS',
      'ACTIVE',
    ],
    ['Petunjuk Status Valid:', 'ACTIVE | INACTIVE', '', '', '', '', '', '', ''],
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...guideRows]);
  ws['!cols'] = [
    { wch: 42 },
    { wch: 22 },
    { wch: 20 },
    { wch: 28 },
    { wch: 16 },
    { wch: 28 },
    { wch: 12 },
    { wch: 18 },
    { wch: 12 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Data_Guru');
  XLSX.writeFile(wb, 'Template_Data_Guru_SIPENA_RAPOR.xlsx');
}

export function exportTeachersToExcel(teachers: TeacherProfile[]): void {
  const rows = teachers.map((t, idx) => ({
    No: idx + 1,
    'ID Data': t.id,
    'Nama Lengkap': t.fullName,
    NIP: t.nip || '-',
    NUPTK: t.nuptk || '-',
    Email: t.email || '-',
    'Nomor Telepon': t.phone || '-',
    'Mata Pelajaran': (t.assignedSubjects || []).join(', '),
    'Wali Kelas': t.homeroomClass || '-',
    'Status Kepegawaian': t.employmentStatus || '-',
    Status: t.status,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Guru');
  XLSX.writeFile(wb, `Data_Guru_SIPENA_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function parseAndValidateTeachersExcel(
  file: File,
  existingTeachers: TeacherProfile[],
): Promise<import('../types').BulkTeacherParsedRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('File Excel tidak memiliki lembar kerja (sheet) yang dapat dibaca.');

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], {
    defval: '',
  });

  const existingNips = new Set(existingTeachers.map((t) => t.nip.trim()).filter(Boolean));
  const existingEmails = new Set(
    existingTeachers.map((t) => t.email.trim().toLowerCase()).filter(Boolean),
  );
  const seenNips = new Set<string>();
  const seenEmails = new Set<string>();

  const parsed: import('../types').BulkTeacherParsedRow[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2;
    const fullName = String(raw['Nama Lengkap'] ?? raw['nama_lengkap'] ?? '').trim();
    if (fullName.startsWith('Petunjuk ') || fullName.startsWith('Contoh:')) return;

    const nip = String(raw['NIP'] ?? raw['nip'] ?? '').trim();
    const nuptk = String(raw['NUPTK'] ?? raw['nuptk'] ?? '').trim();
    const email = String(raw['Email'] ?? raw['email'] ?? '').trim().toLowerCase();
    const phone = String(raw['Nomor Telepon'] ?? raw['telepon'] ?? '').trim();
    const subjectsRaw = String(
      raw['Mata Pelajaran (Pisah Koma)'] ?? raw['Mata Pelajaran'] ?? '',
    ).trim();
    const homeroomClass = String(raw['Wali Kelas'] ?? raw['wali_kelas'] ?? '').trim();
    const employmentStatus = String(
      raw['Status Kepegawaian'] ?? raw['status_kepegawaian'] ?? '',
    ).trim();
    const statusRaw = String(raw['Status'] ?? 'ACTIVE').trim().toUpperCase();

    const errors: string[] = [];
    if (!fullName || fullName.length < 2) {
      errors.push('Kolom wajib Nama Lengkap kosong atau terlalu pendek.');
    }
    if (nip) {
      if (existingNips.has(nip)) errors.push(`NIP "${nip}" sudah terdaftar.`);
      if (seenNips.has(nip)) errors.push(`NIP "${nip}" duplikat di dalam file Excel.`);
      seenNips.add(nip);
    }
    if (email) {
      if (!isValidEmail(email)) {
        errors.push('Format email tidak valid.');
      } else {
        if (existingEmails.has(email)) errors.push(`Email "${email}" sudah terdaftar.`);
        if (seenEmails.has(email)) errors.push(`Email "${email}" duplikat di dalam file Excel.`);
        seenEmails.add(email);
      }
    }

    const status =
      statusRaw === 'ACTIVE' || statusRaw === 'AKTIF'
        ? 'ACTIVE'
        : statusRaw === 'INACTIVE' || statusRaw === 'NONAKTIF'
          ? 'INACTIVE'
          : undefined;
    if (!status) {
      errors.push(`Status "${statusRaw}" tidak valid (gunakan ACTIVE atau INACTIVE).`);
    }

    parsed.push({
      rowNumber,
      fullName,
      nip,
      nuptk,
      email,
      phone,
      assignedSubjects: subjectsRaw
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      homeroomClass,
      employmentStatus,
      status: status || 'ACTIVE',
      isValid: errors.length === 0,
      errors,
    });
  });

  return parsed;
}

export function downloadStudentsTemplate(): void {
  const headers = [
    'Nama Lengkap',
    'NIS',
    'NISN',
    'Jenis Kelamin (L/P)',
    'Tingkat (VII/VIII/IX)',
    'Nama Kelas',
    'Tahun Pelajaran',
    'Status',
  ];
  const guideRows = [
    [
      'Contoh: Ahmad Fauzan (Hapus baris contoh ini sebelum impor)',
      '262707001',
      '0123456789',
      'L',
      'VII',
      'VII-A',
      '2026/2027',
      'ACTIVE',
    ],
    [
      'Petunjuk Nilai Valid:',
      '',
      '',
      'L atau P',
      'VII | VIII | IX',
      'Misal VII-A',
      '2026/2027',
      'ACTIVE | INACTIVE | GRADUATED',
    ],
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...guideRows]);
  ws['!cols'] = [
    { wch: 42 },
    { wch: 16 },
    { wch: 16 },
    { wch: 20 },
    { wch: 20 },
    { wch: 16 },
    { wch: 18 },
    { wch: 16 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Peserta_Didik');
  XLSX.writeFile(wb, 'Template_Data_Peserta_Didik_SIPENA_RAPOR.xlsx');
}

export function exportStudentsToExcel(students: StudentProfile[]): void {
  const rows = students.map((s, idx) => ({
    No: idx + 1,
    'ID Data': s.id,
    'Nama Lengkap': s.fullName,
    NIS: s.nis || '-',
    NISN: s.nisn || '-',
    'Jenis Kelamin': s.gender || '-',
    Tingkat: s.gradeLevel || '-',
    'Nama Kelas': s.className || '-',
    'Tahun Pelajaran': s.academicYear || '-',
    Status: s.status,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Peserta_Didik');
  XLSX.writeFile(wb, `Data_Peserta_Didik_SIPENA_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function parseAndValidateStudentsExcel(
  file: File,
  existingStudents: StudentProfile[],
  defaultAcademicYear = '2026/2027',
): Promise<import('../types').BulkStudentParsedRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('File Excel tidak memiliki lembar kerja (sheet) yang dapat dibaca.');

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], {
    defval: '',
  });

  const existingNisns = new Set(existingStudents.map((s) => s.nisn.trim()).filter(Boolean));
  const seenNisns = new Set<string>();
  const parsed: import('../types').BulkStudentParsedRow[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2;
    const fullName = String(raw['Nama Lengkap'] ?? raw['nama_lengkap'] ?? '').trim();
    if (fullName.startsWith('Petunjuk ') || fullName.startsWith('Contoh:')) return;

    const nis = String(raw['NIS'] ?? raw['nis'] ?? '').trim();
    const nisn = String(raw['NISN'] ?? raw['nisn'] ?? '').trim();
    const genderRaw = String(raw['Jenis Kelamin (L/P)'] ?? raw['Jenis Kelamin'] ?? '')
      .trim()
      .toUpperCase();
    const gradeRaw = String(raw['Tingkat (VII/VIII/IX)'] ?? raw['Tingkat'] ?? '')
      .trim()
      .toUpperCase();
    const className = String(raw['Nama Kelas'] ?? raw['Kelas'] ?? '').trim();
    const academicYear = String(raw['Tahun Pelajaran'] ?? defaultAcademicYear).trim() || defaultAcademicYear;
    const statusRaw = String(raw['Status'] ?? 'ACTIVE').trim().toUpperCase();

    const errors: string[] = [];
    if (!fullName || fullName.length < 2) {
      errors.push('Kolom wajib Nama Lengkap kosong atau terlalu pendek.');
    }
    if (nisn) {
      if (existingNisns.has(nisn)) errors.push(`NISN "${nisn}" sudah terdaftar.`);
      if (seenNisns.has(nisn)) errors.push(`NISN "${nisn}" duplikat di dalam file Excel.`);
      seenNisns.add(nisn);
    }
    if (genderRaw && genderRaw !== 'L' && genderRaw !== 'P') {
      errors.push(`Jenis kelamin "${genderRaw}" tidak valid (gunakan L atau P).`);
    }
    if (gradeRaw && gradeRaw !== 'VII' && gradeRaw !== 'VIII' && gradeRaw !== 'IX') {
      errors.push(`Tingkat "${gradeRaw}" tidak valid (gunakan VII, VIII, atau IX).`);
    }
    const status =
      statusRaw === 'ACTIVE' || statusRaw === 'AKTIF'
        ? 'ACTIVE'
        : statusRaw === 'INACTIVE' || statusRaw === 'NONAKTIF'
          ? 'INACTIVE'
          : statusRaw === 'GRADUATED' || statusRaw === 'LULUS'
            ? 'GRADUATED'
            : undefined;
    if (!status) {
      errors.push(`Status "${statusRaw}" tidak valid (gunakan ACTIVE, INACTIVE, atau GRADUATED).`);
    }

    parsed.push({
      rowNumber,
      fullName,
      nis,
      nisn,
      gender: (genderRaw === 'L' || genderRaw === 'P' ? genderRaw : '') as 'L' | 'P' | '',
      gradeLevel: (gradeRaw === 'VII' || gradeRaw === 'VIII' || gradeRaw === 'IX'
        ? gradeRaw
        : '') as import('../types').GradeLevel,
      className,
      academicYear,
      status: status || 'ACTIVE',
      isValid: errors.length === 0,
      errors,
    });
  });

  return parsed;
}

export function downloadParentsTemplate(): void {
  const headers = [
    'Nama Lengkap',
    'Hubungan (AYAH/IBU/WALI)',
    'NIK',
    'Email',
    'Nomor Telepon',
    'Status',
  ];
  const guideRows = [
    [
      'Contoh: Dedi Kurniawan (Hapus baris contoh ini sebelum impor)',
      'AYAH',
      '3211000000000001',
      'dedi.wali@contoh.id',
      '081234567891',
      'ACTIVE',
    ],
    ['Petunjuk Nilai Valid:', 'AYAH | IBU | WALI', '', '', '', 'ACTIVE | INACTIVE'],
  ];
  const ws = XLSX.utils.aoa_to_sheet([headers, ...guideRows]);
  ws['!cols'] = [
    { wch: 42 },
    { wch: 24 },
    { wch: 22 },
    { wch: 28 },
    { wch: 18 },
    { wch: 14 },
  ];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Orang_Tua');
  XLSX.writeFile(wb, 'Template_Data_Orang_Tua_SIPENA_RAPOR.xlsx');
}

export function exportParentsToExcel(parents: ParentProfile[]): void {
  const rows = parents.map((p, idx) => ({
    No: idx + 1,
    'ID Data': p.id,
    'Nama Lengkap': p.fullName,
    Hubungan: p.relationship,
    NIK: p.nik || '-',
    Email: p.email || '-',
    'Nomor Telepon': p.phone || '-',
    Status: p.status,
  }));
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data_Orang_Tua');
  XLSX.writeFile(wb, `Data_Orang_Tua_SIPENA_${new Date().toISOString().slice(0, 10)}.xlsx`);
}

export async function parseAndValidateParentsExcel(
  file: File,
  existingParents: ParentProfile[],
): Promise<import('../types').BulkParentParsedRow[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) throw new Error('File Excel tidak memiliki lembar kerja (sheet) yang dapat dibaca.');

  const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[sheetName], {
    defval: '',
  });

  const existingNiks = new Set(existingParents.map((p) => p.nik.trim()).filter(Boolean));
  const seenNiks = new Set<string>();
  const parsed: import('../types').BulkParentParsedRow[] = [];

  rawRows.forEach((raw, idx) => {
    const rowNumber = idx + 2;
    const fullName = String(raw['Nama Lengkap'] ?? raw['nama_lengkap'] ?? '').trim();
    if (fullName.startsWith('Petunjuk ') || fullName.startsWith('Contoh:')) return;

    const relRaw = String(raw['Hubungan (AYAH/IBU/WALI)'] ?? raw['Hubungan'] ?? 'WALI')
      .trim()
      .toUpperCase();
    const nik = String(raw['NIK'] ?? raw['nik'] ?? '').trim();
    const email = String(raw['Email'] ?? raw['email'] ?? '').trim().toLowerCase();
    const phone = String(raw['Nomor Telepon'] ?? raw['telepon'] ?? '').trim();
    const statusRaw = String(raw['Status'] ?? 'ACTIVE').trim().toUpperCase();

    const errors: string[] = [];
    if (!fullName || fullName.length < 2) {
      errors.push('Kolom wajib Nama Lengkap kosong atau terlalu pendek.');
    }
    if (relRaw !== 'AYAH' && relRaw !== 'IBU' && relRaw !== 'WALI') {
      errors.push(`Hubungan "${relRaw}" tidak valid (gunakan AYAH, IBU, atau WALI).`);
    }
    if (nik) {
      if (existingNiks.has(nik)) errors.push(`NIK "${nik}" sudah terdaftar.`);
      if (seenNiks.has(nik)) errors.push(`NIK "${nik}" duplikat di dalam file Excel.`);
      seenNiks.add(nik);
    }
    if (email && !isValidEmail(email)) {
      errors.push('Format alamat email tidak valid.');
    }
    const status =
      statusRaw === 'ACTIVE' || statusRaw === 'AKTIF'
        ? 'ACTIVE'
        : statusRaw === 'INACTIVE' || statusRaw === 'NONAKTIF'
          ? 'INACTIVE'
          : undefined;
    if (!status) {
      errors.push(`Status "${statusRaw}" tidak valid (gunakan ACTIVE atau INACTIVE).`);
    }

    parsed.push({
      rowNumber,
      fullName,
      relationship: (relRaw === 'AYAH' || relRaw === 'IBU' || relRaw === 'WALI'
        ? relRaw
        : 'WALI') as import('../types').ParentRelationship,
      nik,
      email,
      phone,
      status: status || 'ACTIVE',
      isValid: errors.length === 0,
      errors,
    });
  });

  return parsed;
}
