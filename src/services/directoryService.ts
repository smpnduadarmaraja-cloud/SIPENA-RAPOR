import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { MAX_LENGTHS } from '../config/constants';
import { db } from '../config/firebase';
import type {
  GradeLevel,
  ParentProfile,
  ParentStudentLink,
  StudentProfile,
  TeacherProfile,
} from '../types';
import { handleFirestoreError, OperationType } from '../utils/errorHandler';
import { makeSafeId, sanitizeText } from '../utils/validation';
import { recordAuditLog } from './auditService';

export async function fetchTeachers(): Promise<TeacherProfile[]> {
  const path = 'teachers';
  try {
    const q = query(collection(db, path), orderBy('fullName', 'asc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as TeacherProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchTeacherById(teacherId: string): Promise<TeacherProfile | null> {
  const path = `teachers/${teacherId}`;
  try {
    const snap = await getDoc(doc(db, 'teachers', teacherId));
    return snap.exists() ? (snap.data() as TeacherProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveTeacherProfile(
  data: Omit<TeacherProfile, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'> & { id?: string },
  actor: { uid: string; fullName: string; role: string },
): Promise<TeacherProfile> {
  const isEdit = Boolean(data.id);
  const teacherId = data.id || makeSafeId('guru', data.nip || data.fullName);
  const path = `teachers/${teacherId}`;

  const clean = {
    userId: sanitizeText(data.userId || '', MAX_LENGTHS.id),
    fullName: sanitizeText(data.fullName, MAX_LENGTHS.fullName),
    nip: sanitizeText(data.nip || '', MAX_LENGTHS.principalNip),
    nuptk: sanitizeText(data.nuptk || '', MAX_LENGTHS.principalNip),
    email: sanitizeText(data.email || '', MAX_LENGTHS.email),
    phone: sanitizeText(data.phone || '', MAX_LENGTHS.phone),
    assignedSubjects: (data.assignedSubjects || []).slice(0, 20).map((s) => sanitizeText(s, 80)),
    homeroomClass: sanitizeText(data.homeroomClass || '', 30),
    employmentStatus: sanitizeText(data.employmentStatus || '', 50),
    status: data.status,
  };

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'teachers', teacherId), {
        ...clean,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    } else {
      await setDoc(doc(db, 'teachers', teacherId), {
        id: teacherId,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid,
        updatedBy: actor.uid,
      });
    }

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: isEdit ? 'TEACHER_UPDATE' : 'TEACHER_CREATE',
      targetCollection: 'teachers',
      targetId: teacherId,
      summary: `${isEdit ? 'Memperbarui' : 'Menambahkan'} profil guru "${clean.fullName}".`,
      status: 'SUCCESS',
    });

    return {
      id: teacherId,
      ...clean,
      createdBy: actor.uid,
      updatedBy: actor.uid,
    };
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function fetchStudents(): Promise<StudentProfile[]> {
  const path = 'students';
  try {
    const q = query(collection(db, path), orderBy('fullName', 'asc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as StudentProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchStudentById(studentId: string): Promise<StudentProfile | null> {
  const path = `students/${studentId}`;
  try {
    const snap = await getDoc(doc(db, 'students', studentId));
    return snap.exists() ? (snap.data() as StudentProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveStudentProfile(
  data: Omit<StudentProfile, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'> & { id?: string },
  actor: { uid: string; fullName: string; role: string },
): Promise<StudentProfile> {
  const isEdit = Boolean(data.id);
  const studentId = data.id || makeSafeId('siswa', data.nisn || data.nis || data.fullName);
  const path = `students/${studentId}`;

  const clean = {
    userId: sanitizeText(data.userId || '', MAX_LENGTHS.id),
    fullName: sanitizeText(data.fullName, MAX_LENGTHS.fullName),
    nis: sanitizeText(data.nis || '', 30),
    nisn: sanitizeText(data.nisn || '', 30),
    gender: (data.gender || '') as 'L' | 'P' | '',
    className: sanitizeText(data.className || '', 30),
    gradeLevel: (data.gradeLevel || '') as GradeLevel,
    academicYear: sanitizeText(data.academicYear || '2026/2027', MAX_LENGTHS.academicYear),
    status: data.status,
  };

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'students', studentId), {
        ...clean,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    } else {
      await setDoc(doc(db, 'students', studentId), {
        id: studentId,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid,
        updatedBy: actor.uid,
      });
    }

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: isEdit ? 'STUDENT_UPDATE' : 'STUDENT_CREATE',
      targetCollection: 'students',
      targetId: studentId,
      summary: `${isEdit ? 'Memperbarui' : 'Menambahkan'} profil peserta didik "${clean.fullName}".`,
      status: 'SUCCESS',
    });

    return {
      id: studentId,
      ...clean,
      createdBy: actor.uid,
      updatedBy: actor.uid,
    };
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function fetchParents(): Promise<ParentProfile[]> {
  const path = 'parents';
  try {
    const q = query(collection(db, path), orderBy('fullName', 'asc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ParentProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveParentProfile(
  data: Omit<ParentProfile, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'> & { id?: string },
  actor: { uid: string; fullName: string; role: string },
): Promise<ParentProfile> {
  const isEdit = Boolean(data.id);
  const parentId = data.id || makeSafeId('ortu', data.nik || data.fullName);
  const path = `parents/${parentId}`;

  const clean = {
    userId: sanitizeText(data.userId || '', MAX_LENGTHS.id),
    fullName: sanitizeText(data.fullName, MAX_LENGTHS.fullName),
    nik: sanitizeText(data.nik || '', 30),
    email: sanitizeText(data.email || '', MAX_LENGTHS.email),
    phone: sanitizeText(data.phone || '', MAX_LENGTHS.phone),
    relationship: data.relationship,
    status: data.status,
  };

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'parents', parentId), {
        ...clean,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    } else {
      await setDoc(doc(db, 'parents', parentId), {
        id: parentId,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid,
        updatedBy: actor.uid,
      });
    }

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: isEdit ? 'PARENT_UPDATE' : 'PARENT_CREATE',
      targetCollection: 'parents',
      targetId: parentId,
      summary: `${isEdit ? 'Memperbarui' : 'Menambahkan'} profil orang tua/wali "${clean.fullName}".`,
      status: 'SUCCESS',
    });

    return {
      id: parentId,
      ...clean,
      createdBy: actor.uid,
      updatedBy: actor.uid,
    };
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function fetchParentStudentLinks(parentUserId?: string): Promise<ParentStudentLink[]> {
  const path = 'parent_student_links';
  try {
    const q = parentUserId
      ? query(
          collection(db, path),
          where('parentUserId', '==', parentUserId),
          where('status', '==', 'ACTIVE'),
          limit(20),
        )
      : query(collection(db, path), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ParentStudentLink);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchLinkedStudentsForParent(parentUserId: string): Promise<StudentProfile[]> {
  const links = await fetchParentStudentLinks(parentUserId);
  const verifiedLinks = links.filter((l) => l.verified && l.status === 'ACTIVE');
  const results = await Promise.all(verifiedLinks.map((l) => fetchStudentById(l.studentId)));
  return results.filter((s): s is StudentProfile => s !== null);
}

export async function bulkImportTeachers(
  rows: import('../types').BulkTeacherParsedRow[],
  existingTeachers: TeacherProfile[],
  actor: { uid: string; fullName: string; role: string },
): Promise<import('../types').DirectoryBulkImportResult> {
  const existingNips = new Set(existingTeachers.map((t) => t.nip.trim()).filter(Boolean));
  const items: import('../types').DirectoryBulkImportItem[] = [];
  let successCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const row of rows) {
    if (!row.isValid) {
      failedCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName || '-',
        identifier: row.nip || row.email || '-',
        outcome: 'FAILED',
        message: row.errors.join(' '),
      });
      continue;
    }
    if (row.nip && existingNips.has(row.nip)) {
      skippedCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName,
        identifier: row.nip,
        outcome: 'SKIPPED',
        message: 'NIP sudah terdaftar (dilewati agar idempoten).',
      });
      continue;
    }
    try {
      await saveTeacherProfile(
        {
          userId: '',
          fullName: row.fullName,
          nip: row.nip,
          nuptk: row.nuptk,
          email: row.email,
          phone: row.phone,
          assignedSubjects: row.assignedSubjects,
          homeroomClass: row.homeroomClass,
          employmentStatus: row.employmentStatus,
          status: row.status,
        },
        actor,
      );
      if (row.nip) existingNips.add(row.nip);
      successCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName,
        identifier: row.nip || row.email || '-',
        outcome: 'SUCCESS',
        message: 'Data guru berhasil disimpan.',
      });
    } catch (err) {
      failedCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName,
        identifier: row.nip || row.email || '-',
        outcome: 'FAILED',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  await recordAuditLog({
    actorUid: actor.uid,
    actorName: actor.fullName,
    actorRole: actor.role,
    actionType: 'TEACHER_BULK_IMPORT',
    targetCollection: 'teachers',
    targetId: 'bulk',
    summary: `Impor massal data guru: ${successCount} berhasil, ${skippedCount} dilewati, ${failedCount} gagal.`,
    status: failedCount === rows.length && rows.length > 0 ? 'FAILED' : 'SUCCESS',
  });

  return { totalRows: rows.length, successCount, skippedCount, failedCount, items };
}

export async function bulkImportStudents(
  rows: import('../types').BulkStudentParsedRow[],
  existingStudents: StudentProfile[],
  actor: { uid: string; fullName: string; role: string },
): Promise<import('../types').DirectoryBulkImportResult> {
  const existingNisns = new Set(existingStudents.map((s) => s.nisn.trim()).filter(Boolean));
  const items: import('../types').DirectoryBulkImportItem[] = [];
  let successCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const row of rows) {
    if (!row.isValid) {
      failedCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName || '-',
        identifier: row.nisn || row.nis || '-',
        outcome: 'FAILED',
        message: row.errors.join(' '),
      });
      continue;
    }
    if (row.nisn && existingNisns.has(row.nisn)) {
      skippedCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName,
        identifier: row.nisn,
        outcome: 'SKIPPED',
        message: 'NISN sudah terdaftar (dilewati agar idempoten).',
      });
      continue;
    }
    try {
      await saveStudentProfile(
        {
          userId: '',
          fullName: row.fullName,
          nis: row.nis,
          nisn: row.nisn,
          gender: row.gender,
          className: row.className,
          gradeLevel: row.gradeLevel,
          academicYear: row.academicYear,
          status: row.status,
        },
        actor,
      );
      if (row.nisn) existingNisns.add(row.nisn);
      successCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName,
        identifier: row.nisn || row.nis || '-',
        outcome: 'SUCCESS',
        message: 'Data peserta didik berhasil disimpan.',
      });
    } catch (err) {
      failedCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName,
        identifier: row.nisn || row.nis || '-',
        outcome: 'FAILED',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  await recordAuditLog({
    actorUid: actor.uid,
    actorName: actor.fullName,
    actorRole: actor.role,
    actionType: 'STUDENT_BULK_IMPORT',
    targetCollection: 'students',
    targetId: 'bulk',
    summary: `Impor massal peserta didik: ${successCount} berhasil, ${skippedCount} dilewati, ${failedCount} gagal.`,
    status: failedCount === rows.length && rows.length > 0 ? 'FAILED' : 'SUCCESS',
  });

  return { totalRows: rows.length, successCount, skippedCount, failedCount, items };
}

export async function bulkImportParents(
  rows: import('../types').BulkParentParsedRow[],
  existingParents: ParentProfile[],
  actor: { uid: string; fullName: string; role: string },
): Promise<import('../types').DirectoryBulkImportResult> {
  const existingNiks = new Set(existingParents.map((p) => p.nik.trim()).filter(Boolean));
  const items: import('../types').DirectoryBulkImportItem[] = [];
  let successCount = 0;
  let skippedCount = 0;
  let failedCount = 0;

  for (const row of rows) {
    if (!row.isValid) {
      failedCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName || '-',
        identifier: row.nik || row.email || '-',
        outcome: 'FAILED',
        message: row.errors.join(' '),
      });
      continue;
    }
    if (row.nik && existingNiks.has(row.nik)) {
      skippedCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName,
        identifier: row.nik,
        outcome: 'SKIPPED',
        message: 'NIK sudah terdaftar (dilewati agar idempoten).',
      });
      continue;
    }
    try {
      await saveParentProfile(
        {
          userId: '',
          fullName: row.fullName,
          nik: row.nik,
          email: row.email,
          phone: row.phone,
          relationship: row.relationship,
          status: row.status,
        },
        actor,
      );
      if (row.nik) existingNiks.add(row.nik);
      successCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName,
        identifier: row.nik || row.email || '-',
        outcome: 'SUCCESS',
        message: 'Data orang tua/wali berhasil disimpan.',
      });
    } catch (err) {
      failedCount++;
      items.push({
        rowNumber: row.rowNumber,
        fullName: row.fullName,
        identifier: row.nik || row.email || '-',
        outcome: 'FAILED',
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }

  await recordAuditLog({
    actorUid: actor.uid,
    actorName: actor.fullName,
    actorRole: actor.role,
    actionType: 'PARENT_BULK_IMPORT',
    targetCollection: 'parents',
    targetId: 'bulk',
    summary: `Impor massal orang tua/wali: ${successCount} berhasil, ${skippedCount} dilewati, ${failedCount} gagal.`,
    status: failedCount === rows.length && rows.length > 0 ? 'FAILED' : 'SUCCESS',
  });

  return { totalRows: rows.length, successCount, skippedCount, failedCount, items };
}
