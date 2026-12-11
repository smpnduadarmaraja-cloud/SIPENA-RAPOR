import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import type { AcademicYear, Semester } from '../types';
import { handleFirestoreError, OperationType } from '../utils/errorHandler';
import { makeSafeId, sanitizeText } from '../utils/validation';
import { recordAuditLog } from './auditService';

export async function fetchAcademicYears(): Promise<AcademicYear[]> {
  const path = 'academic_years';
  try {
    const q = query(collection(db, path), orderBy('startYear', 'desc'), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AcademicYear);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveAcademicYear(
  data: {
    id?: string;
    label: string;
    startYear: number;
    endYear: number;
    isActive: boolean;
    status: 'ACTIVE' | 'UPCOMING' | 'ARCHIVED';
  },
  actor: { uid: string; fullName: string; role: string },
): Promise<void> {
  const isEdit = Boolean(data.id);
  const yearId = data.id || makeSafeId('tp', `${data.startYear}_${data.endYear}`);
  const path = `academic_years/${yearId}`;
  const cleanLabel = sanitizeText(data.label, 30);

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'academic_years', yearId), {
        label: cleanLabel,
        startYear: Number(data.startYear),
        endYear: Number(data.endYear),
        isActive: Boolean(data.isActive),
        status: data.status,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    } else {
      await setDoc(doc(db, 'academic_years', yearId), {
        id: yearId,
        label: cleanLabel,
        startYear: Number(data.startYear),
        endYear: Number(data.endYear),
        isActive: Boolean(data.isActive),
        status: data.status,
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
      actionType: isEdit ? 'ACADEMIC_YEAR_UPDATE' : 'ACADEMIC_YEAR_CREATE',
      targetCollection: 'academic_years',
      targetId: yearId,
      summary: `${isEdit ? 'Memperbarui' : 'Menambahkan'} tahun pelajaran ${cleanLabel}.`,
      status: 'SUCCESS',
    });
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function fetchSemesters(): Promise<Semester[]> {
  const path = 'semesters';
  try {
    const q = query(collection(db, path), orderBy('semesterNumber', 'asc'), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Semester);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveSemester(
  data: {
    id?: string;
    academicYearId: string;
    name: 'Ganjil' | 'Genap';
    semesterNumber: 1 | 2;
    isActive: boolean;
    status: 'ACTIVE' | 'UPCOMING' | 'CLOSED';
  },
  actor: { uid: string; fullName: string; role: string },
): Promise<void> {
  const isEdit = Boolean(data.id);
  const semId = data.id || makeSafeId('sem', `${data.academicYearId}_${data.semesterNumber}`);
  const path = `semesters/${semId}`;

  try {
    if (isEdit) {
      await updateDoc(doc(db, 'semesters', semId), {
        name: data.name,
        semesterNumber: data.semesterNumber,
        isActive: Boolean(data.isActive),
        status: data.status,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    } else {
      await setDoc(doc(db, 'semesters', semId), {
        id: semId,
        academicYearId: data.academicYearId,
        name: data.name,
        semesterNumber: data.semesterNumber,
        isActive: Boolean(data.isActive),
        status: data.status,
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
      actionType: isEdit ? 'SEMESTER_UPDATE' : 'SEMESTER_CREATE',
      targetCollection: 'semesters',
      targetId: semId,
      summary: `${isEdit ? 'Memperbarui' : 'Menambahkan'} Semester ${data.name}.`,
      status: 'SUCCESS',
    });
  } catch (error) {
    handleFirestoreError(error, isEdit ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}
