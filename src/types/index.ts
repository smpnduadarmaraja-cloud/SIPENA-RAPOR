import type { Timestamp } from 'firebase/firestore';

export type UserRole =
  | 'ADMINISTRATOR'
  | 'KEPALA_SEKOLAH'
  | 'WAKASEK_KURIKULUM'
  | 'GURU_MAPEL'
  | 'WALI_KELAS'
  | 'ORANG_TUA'
  | 'PESERTA_DIDIK';

export type AccountStatus = 'ACTIVE' | 'INACTIVE' | 'ARCHIVED' | 'PENDING_INVITE';
export type IdentityType = 'NIP' | 'NUPTK' | 'NISN' | 'NIK' | 'NONE';
export type LinkedEntityType = 'TEACHER' | 'STUDENT' | 'PARENT' | 'NONE';
export type GradeLevel = 'VII' | 'VIII' | 'IX' | '';
export type ParentRelationship = 'AYAH' | 'IBU' | 'WALI';

export type PermissionKey =
  | 'school.view'
  | 'school.edit'
  | 'users.view'
  | 'users.manage'
  | 'users.import'
  | 'roles.manage'
  | 'teachers.view'
  | 'teachers.manage'
  | 'students.view'
  | 'students.manage'
  | 'parents.view'
  | 'parents.manage'
  | 'academic.view'
  | 'academic.manage'
  | 'grades.manage'
  | 'grades.verify'
  | 'homeroom.manage'
  | 'report.view_all'
  | 'report.view_child'
  | 'report.view_self'
  | 'audit.view'
  | 'settings.manage';

export interface SchoolProfile {
  id: string;
  name: string;
  npsn: string;
  educationLevel: 'SMP' | 'SD' | 'SMA' | 'SMK';
  address: string;
  village: string;
  district: string;
  regency: string;
  province: string;
  postalCode: string;
  phone: string;
  email: string;
  website: string;
  logoUrl: string;
  principalName: string;
  principalNip: string;
  activeAcademicYear: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  identityType: IdentityType;
  identityNumber: string;
  linkedEntityId: string;
  linkedEntityType: LinkedEntityType;
  status: AccountStatus;
  mustResetPassword: boolean;
  inviteId?: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface RoleDefinition {
  id: UserRole;
  code: UserRole;
  name: string;
  description: string;
  defaultPermissions: PermissionKey[];
  isSystemRole: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface UserPermission {
  userId: string;
  customPermissions: PermissionKey[];
  revokedPermissions: PermissionKey[];
  notes?: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface TeacherProfile {
  id: string;
  userId: string;
  fullName: string;
  nip: string;
  nuptk: string;
  email: string;
  phone: string;
  assignedSubjects: string[];
  homeroomClass: string;
  employmentStatus: string;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface StudentProfile {
  id: string;
  userId: string;
  fullName: string;
  nis: string;
  nisn: string;
  gender: 'L' | 'P' | '';
  className: string;
  gradeLevel: GradeLevel;
  academicYear: string;
  status: 'ACTIVE' | 'INACTIVE' | 'GRADUATED';
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface ParentProfile {
  id: string;
  userId: string;
  fullName: string;
  nik: string;
  email: string;
  phone: string;
  relationship: ParentRelationship;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface ParentStudentLink {
  id: string;
  parentId: string;
  parentUserId: string;
  studentId: string;
  studentUserId: string;
  relationship: ParentRelationship;
  verified: boolean;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface AppSettings {
  id: string;
  appName: string;
  appSubtitle: string;
  maintenanceMode: boolean;
  allowPasswordReset: boolean;
  sessionTimeoutMinutes: number;
  cloudFunctionsEnabled: boolean;
  offlineSyncPlanned: boolean;
  localServerNote: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface AuditLogEntry {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: string;
  actionType: string;
  targetCollection?: string;
  targetId?: string;
  summary: string;
  status: 'SUCCESS' | 'FAILED';
  createdAt?: Timestamp | unknown;
}

export interface AcademicYear {
  id: string;
  label: string;
  startYear: number;
  endYear: number;
  isActive: boolean;
  status: 'ACTIVE' | 'UPCOMING' | 'ARCHIVED';
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface Semester {
  id: string;
  academicYearId: string;
  name: 'Ganjil' | 'Genap';
  semesterNumber: 1 | 2;
  isActive: boolean;
  status: 'ACTIVE' | 'UPCOMING' | 'CLOSED';
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface UserInvite {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  identityType: IdentityType;
  identityNumber: string;
  linkedEntityId: string;
  linkedEntityType: LinkedEntityType;
  linkedStudentIds: string[];
  assignedStatus: 'ACTIVE' | 'INACTIVE';
  status: 'PENDING' | 'CLAIMED' | 'REVOKED';
  claimedByUid?: string;
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface ImportBatch {
  id: string;
  fileName: string;
  totalRows: number;
  successCount: number;
  failedCount: number;
  skippedCount: number;
  status: 'PROCESSING' | 'COMPLETED' | 'PARTIAL' | 'FAILED';
  createdAt?: Timestamp | unknown;
  updatedAt?: Timestamp | unknown;
  createdBy: string;
  updatedBy: string;
}

export interface ImportBatchItem {
  id: string;
  batchId: string;
  rowNumber: number;
  email: string;
  fullName?: string;
  role?: string;
  outcome: 'SUCCESS' | 'FAILED' | 'SKIPPED';
  message: string;
  createdAt?: Timestamp | unknown;
}

export interface BulkImportParsedRow {
  rowNumber: number;
  fullName: string;
  email: string;
  roleRaw: string;
  role?: UserRole;
  identityTypeRaw: string;
  identityType?: IdentityType;
  linkedEntityId: string;
  statusRaw: string;
  assignedStatus?: 'ACTIVE' | 'INACTIVE';
  isValid: boolean;
  errors: string[];
}

export interface BulkTeacherParsedRow {
  rowNumber: number;
  fullName: string;
  nip: string;
  nuptk: string;
  email: string;
  phone: string;
  assignedSubjects: string[];
  homeroomClass: string;
  employmentStatus: string;
  status: 'ACTIVE' | 'INACTIVE';
  isValid: boolean;
  errors: string[];
}

export interface BulkStudentParsedRow {
  rowNumber: number;
  fullName: string;
  nis: string;
  nisn: string;
  gender: 'L' | 'P' | '';
  gradeLevel: GradeLevel;
  className: string;
  academicYear: string;
  status: 'ACTIVE' | 'INACTIVE' | 'GRADUATED';
  isValid: boolean;
  errors: string[];
}

export interface BulkParentParsedRow {
  rowNumber: number;
  fullName: string;
  relationship: ParentRelationship;
  nik: string;
  email: string;
  phone: string;
  status: 'ACTIVE' | 'INACTIVE';
  isValid: boolean;
  errors: string[];
}

export interface DirectoryBulkImportItem {
  rowNumber: number;
  fullName: string;
  identifier: string;
  outcome: 'SUCCESS' | 'FAILED' | 'SKIPPED';
  message: string;
}

export interface DirectoryBulkImportResult {
  totalRows: number;
  successCount: number;
  skippedCount: number;
  failedCount: number;
  items: DirectoryBulkImportItem[];
}

export type AppRouteKey =
  | 'dashboard'
  | 'school'
  | 'users'
  | 'teachers'
  | 'students'
  | 'parents'
  | 'academic-years'
  | 'semesters'
  | 'permissions'
  | 'audit-logs'
  | 'settings';
