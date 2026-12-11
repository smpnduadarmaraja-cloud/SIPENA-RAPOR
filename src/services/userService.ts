import { createUserWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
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
  writeBatch,
} from 'firebase/firestore';
import { httpsCallable } from 'firebase/functions';
import { MAX_LENGTHS } from '../config/constants';
import { db, firebaseRuntimeMeta, functionsClient, withSecondaryAuth } from '../config/firebase';
import type {
  AccountStatus,
  BulkImportParsedRow,
  IdentityType,
  ImportBatch,
  ImportBatchItem,
  LinkedEntityType,
  ParentRelationship,
  UserInvite,
  UserProfile,
  UserRole,
} from '../types';
import { handleFirestoreError, OperationType } from '../utils/errorHandler';
import { makeSafeId, sanitizeText } from '../utils/validation';
import { recordAuditLog } from './auditService';

export interface CreateManualUserInput {
  fullName: string;
  email: string;
  role: UserRole;
  identityType: IdentityType;
  identityNumber: string;
  linkedEntityId: string;
  linkedEntityType: LinkedEntityType;
  linkedStudentIds: string[];
  parentRelationship?: ParentRelationship;
  status: 'ACTIVE' | 'INACTIVE';
}

export interface CreateUserOutcome {
  id: string;
  mode: 'CLOUD_FUNCTION' | 'AUTH_CREATED_RESET_SENT' | 'INVITE_PENDING';
  message: string;
}

function generateSecureEphemeralPassword(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') + 'A1!';
}

export async function fetchAllUsers(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPendingInvites(): Promise<UserInvite[]> {
  const path = 'user_invites';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(200));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserInvite);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function createManualUser(
  input: CreateManualUserInput,
  actor: { uid: string; fullName: string; role: string },
): Promise<CreateUserOutcome> {
  const email = input.email.trim().toLowerCase();
  const fullName = sanitizeText(input.fullName, MAX_LENGTHS.fullName);
  const identityNumber = sanitizeText(input.identityNumber || '', MAX_LENGTHS.identityNumber);

  if (firebaseRuntimeMeta.useCloudFunctions) {
    const callable = httpsCallable<CreateManualUserInput, CreateUserOutcome>(
      functionsClient,
      'createManagedUser',
    );
    const res = await callable({ ...input, email, fullName, identityNumber });
    return res.data;
  }

  // Upayakan provisioning Auth melalui secondary app (agar tidak mengeluarkan admin),
  // dan otomatis kirim email atur ulang kata sandi agar admin tidak pernah melihat password pengguna.
  let createdAuthUid: string | null = null;
  let authMethodBlocked = false;

  try {
    createdAuthUid = await withSecondaryAuth(async (secondaryAuth) => {
      const cred = await createUserWithEmailAndPassword(
        secondaryAuth,
        email,
        generateSecureEphemeralPassword(),
      );
      await sendPasswordResetEmail(secondaryAuth, email);
      return cred.user.uid;
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/operation-not-allowed')) {
      authMethodBlocked = true;
    } else {
      throw err;
    }
  }

  if (createdAuthUid) {
    const batch = writeBatch(db);
    const userDoc: Omit<UserProfile, 'createdAt' | 'updatedAt'> = {
      uid: createdAuthUid,
      fullName,
      email,
      role: input.role,
      identityType: input.identityType,
      identityNumber,
      linkedEntityId: input.linkedEntityId || '',
      linkedEntityType: input.linkedEntityType,
      status: input.status,
      mustResetPassword: true,
      createdBy: actor.uid,
      updatedBy: actor.uid,
    };

    batch.set(doc(db, 'users', createdAuthUid), {
      ...userDoc,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (input.linkedEntityId && input.linkedEntityType === 'TEACHER') {
      batch.update(doc(db, 'teachers', input.linkedEntityId), {
        userId: createdAuthUid,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    } else if (input.linkedEntityId && input.linkedEntityType === 'STUDENT') {
      batch.update(doc(db, 'students', input.linkedEntityId), {
        userId: createdAuthUid,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    } else if (input.linkedEntityId && input.linkedEntityType === 'PARENT') {
      batch.update(doc(db, 'parents', input.linkedEntityId), {
        userId: createdAuthUid,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    }

    if (input.role === 'ORANG_TUA' && input.linkedStudentIds.length > 0) {
      for (const studentId of input.linkedStudentIds) {
        const linkId = `${createdAuthUid}_${studentId}`;
        batch.set(doc(db, 'parent_student_links', linkId), {
          id: linkId,
          parentId: input.linkedEntityId || makeSafeId('ortu', createdAuthUid),
          parentUserId: createdAuthUid,
          studentId,
          studentUserId: '',
          relationship: input.parentRelationship || 'WALI',
          verified: true,
          status: 'ACTIVE',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          createdBy: actor.uid,
          updatedBy: actor.uid,
        });
      }
    }

    await batch.commit();

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'USER_CREATE',
      targetCollection: 'users',
      targetId: createdAuthUid,
      summary: `Membuat akun ${email} dengan role ${input.role} dan mengirim tautan penetapan kata sandi.`,
      status: 'SUCCESS',
    });

    return {
      id: createdAuthUid,
      mode: 'AUTH_CREATED_RESET_SENT',
      message: `Akun untuk ${email} berhasil dibuat. Tautan penetapan kata sandi telah dikirim ke email pengguna.`,
    };
  }

  // Fallback aman saat penyedia Email/Password belum diaktifkan di Firebase Console:
  // simpan sebagai undangan resmi yang langsung aktif saat pengguna login Google dengan email tersebut.
  const inviteId = makeSafeId('inv', email);
  await setDoc(doc(db, 'user_invites', inviteId), {
    id: inviteId,
    fullName,
    email,
    role: input.role,
    identityType: input.identityType,
    identityNumber,
    linkedEntityId: input.linkedEntityId || '',
    linkedEntityType: input.linkedEntityType,
    linkedStudentIds: input.linkedStudentIds.slice(0, 10),
    assignedStatus: input.status,
    status: 'PENDING',
    claimedByUid: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: actor.uid,
    updatedBy: actor.uid,
  });

  await recordAuditLog({
    actorUid: actor.uid,
    actorName: actor.fullName,
    actorRole: actor.role,
    actionType: 'USER_INVITE_CREATE',
    targetCollection: 'user_invites',
    targetId: inviteId,
    summary: `Membuat undangan akun terverifikasi untuk ${email} dengan role ${input.role}.`,
    status: 'SUCCESS',
  });

  return {
    id: inviteId,
    mode: 'INVITE_PENDING',
    message: authMethodBlocked
      ? `Undangan akun untuk ${email} tersimpan. Pengguna dapat langsung masuk menggunakan Google Sign-In dengan email tersebut (atau aktifkan Email/Password di Firebase Console).`
      : `Undangan akun untuk ${email} berhasil dibuat.`,
  };
}

export async function updateManagedUser(
  userId: string,
  updates: {
    fullName: string;
    role: UserRole;
    identityType: IdentityType;
    identityNumber: string;
    linkedEntityId: string;
    linkedEntityType: LinkedEntityType;
    status: AccountStatus;
  },
  previousRole: UserRole,
  actor: { uid: string; fullName: string; role: string },
): Promise<void> {
  const path = `users/${userId}`;
  try {
    await updateDoc(doc(db, 'users', userId), {
      fullName: sanitizeText(updates.fullName, MAX_LENGTHS.fullName),
      role: updates.role,
      identityType: updates.identityType,
      identityNumber: sanitizeText(updates.identityNumber || '', MAX_LENGTHS.identityNumber),
      linkedEntityId: sanitizeText(updates.linkedEntityId || '', MAX_LENGTHS.id),
      linkedEntityType: updates.linkedEntityType,
      status: updates.status,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: previousRole !== updates.role ? 'ROLE_CHANGE' : 'USER_UPDATE',
      targetCollection: 'users',
      targetId: userId,
      summary:
        previousRole !== updates.role
          ? `Mengubah role pengguna ${updates.fullName} dari ${previousRole} menjadi ${updates.role}.`
          : `Memperbarui profil pengguna ${updates.fullName}.`,
      status: 'SUCCESS',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleUserAccountStatus(
  targetUser: UserProfile,
  nextStatus: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED',
  actor: { uid: string; fullName: string; role: string },
): Promise<void> {
  const path = `users/${targetUser.uid}`;
  try {
    await updateDoc(doc(db, 'users', targetUser.uid), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: nextStatus === 'ACTIVE' ? 'USER_ACTIVATE' : 'USER_DEACTIVATE',
      targetCollection: 'users',
      targetId: targetUser.uid,
      summary: `Mengubah status akun ${targetUser.email} menjadi ${nextStatus}.`,
      status: 'SUCCESS',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function triggerAdminPasswordReset(
  targetUser: UserProfile,
  actor: { uid: string; fullName: string; role: string },
): Promise<void> {
  await withSecondaryAuth(async (secondaryAuth) => {
    await sendPasswordResetEmail(secondaryAuth, targetUser.email);
  });

  await updateDoc(doc(db, 'users', targetUser.uid), {
    mustResetPassword: true,
    updatedAt: serverTimestamp(),
    updatedBy: actor.uid,
  });

  await recordAuditLog({
    actorUid: actor.uid,
    actorName: actor.fullName,
    actorRole: actor.role,
    actionType: 'ADMIN_PASSWORD_RESET',
    targetCollection: 'users',
    targetId: targetUser.uid,
    summary: `Mengirim email reset password untuk pengguna ${targetUser.email}.`,
    status: 'SUCCESS',
  });
}

export async function revokePendingInvite(
  invite: UserInvite,
  actor: { uid: string; fullName: string; role: string },
): Promise<void> {
  const path = `user_invites/${invite.id}`;
  try {
    await updateDoc(doc(db, 'user_invites', invite.id), {
      status: 'REVOKED',
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'USER_INVITE_REVOKE',
      targetCollection: 'user_invites',
      targetId: invite.id,
      summary: `Mencabut undangan akun untuk ${invite.email}.`,
      status: 'SUCCESS',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function executeBulkUserImport(
  fileName: string,
  validRows: BulkImportParsedRow[],
  existingEmails: Set<string>,
  actor: { uid: string; fullName: string; role: string },
): Promise<{ batchId: string; summary: ImportBatch; items: ImportBatchItem[] }> {
  const batchId = makeSafeId('imp');

  if (firebaseRuntimeMeta.useCloudFunctions) {
    const callable = httpsCallable(functionsClient, 'bulkImportUsers');
    const res = await callable({ fileName, rows: validRows });
    return res.data as { batchId: string; summary: ImportBatch; items: ImportBatchItem[] };
  }

  const batchDoc: Omit<ImportBatch, 'createdAt' | 'updatedAt'> = {
    id: batchId,
    fileName: sanitizeText(fileName, 200),
    totalRows: validRows.length,
    successCount: 0,
    failedCount: 0,
    skippedCount: 0,
    status: 'PROCESSING',
    createdBy: actor.uid,
    updatedBy: actor.uid,
  };

  await setDoc(doc(db, 'import_batches', batchId), {
    ...batchDoc,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  let successCount = 0;
  let failedCount = 0;
  let skippedCount = 0;
  const items: ImportBatchItem[] = [];

  for (const row of validRows) {
    const itemId = makeSafeId('row', `${row.rowNumber}_${row.email}`);
    if (!row.isValid || !row.role || !row.identityType || !row.assignedStatus) {
      failedCount++;
      const item: ImportBatchItem = {
        id: itemId,
        batchId,
        rowNumber: row.rowNumber,
        email: row.email,
        fullName: row.fullName,
        role: row.roleRaw,
        outcome: 'FAILED',
        message: row.errors.join(' '),
      };
      await setDoc(doc(db, 'import_batches', batchId, 'items', itemId), {
        ...item,
        createdAt: serverTimestamp(),
      });
      items.push(item);
      continue;
    }

    if (existingEmails.has(row.email)) {
      skippedCount++;
      const item: ImportBatchItem = {
        id: itemId,
        batchId,
        rowNumber: row.rowNumber,
        email: row.email,
        fullName: row.fullName,
        role: row.role,
        outcome: 'SKIPPED',
        message: 'Email sudah terdaftar (dilewati agar idempoten).',
      };
      await setDoc(doc(db, 'import_batches', batchId, 'items', itemId), {
        ...item,
        createdAt: serverTimestamp(),
      });
      items.push(item);
      continue;
    }

    const linkedEntityType: LinkedEntityType =
      row.role === 'GURU_MAPEL' || row.role === 'WALI_KELAS'
        ? 'TEACHER'
        : row.role === 'PESERTA_DIDIK'
          ? 'STUDENT'
          : row.role === 'ORANG_TUA'
            ? 'PARENT'
            : 'NONE';

    const linkedStudentIds =
      row.role === 'ORANG_TUA' && row.linkedEntityId
        ? row.linkedEntityId.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

    try {
      const outcome = await createManualUser(
        {
          fullName: row.fullName,
          email: row.email,
          role: row.role,
          identityType: row.identityType,
          identityNumber: '',
          linkedEntityId: row.role === 'ORANG_TUA' ? '' : row.linkedEntityId,
          linkedEntityType,
          linkedStudentIds,
          status: row.assignedStatus,
        },
        actor,
      );
      existingEmails.add(row.email);
      successCount++;
      const item: ImportBatchItem = {
        id: itemId,
        batchId,
        rowNumber: row.rowNumber,
        email: row.email,
        fullName: row.fullName,
        role: row.role,
        outcome: 'SUCCESS',
        message: outcome.message.slice(0, 290),
      };
      await setDoc(doc(db, 'import_batches', batchId, 'items', itemId), {
        ...item,
        createdAt: serverTimestamp(),
      });
      items.push(item);
    } catch (err) {
      failedCount++;
      const errMsg = err instanceof Error ? err.message : String(err);
      const item: ImportBatchItem = {
        id: itemId,
        batchId,
        rowNumber: row.rowNumber,
        email: row.email,
        fullName: row.fullName,
        role: row.role,
        outcome: 'FAILED',
        message: errMsg.slice(0, 290),
      };
      await setDoc(doc(db, 'import_batches', batchId, 'items', itemId), {
        ...item,
        createdAt: serverTimestamp(),
      });
      items.push(item);
    }
  }

  const finalStatus: ImportBatch['status'] =
    failedCount === 0
      ? 'COMPLETED'
      : successCount > 0
        ? 'PARTIAL'
        : 'FAILED';

  await updateDoc(doc(db, 'import_batches', batchId), {
    successCount,
    failedCount,
    skippedCount,
    status: finalStatus,
    updatedAt: serverTimestamp(),
    updatedBy: actor.uid,
  });

  await recordAuditLog({
    actorUid: actor.uid,
    actorName: actor.fullName,
    actorRole: actor.role,
    actionType: 'BULK_IMPORT',
    targetCollection: 'import_batches',
    targetId: batchId,
    summary: `Impor massal "${fileName}": ${successCount} berhasil, ${skippedCount} dilewati, ${failedCount} gagal.`,
    status: failedCount === validRows.length && validRows.length > 0 ? 'FAILED' : 'SUCCESS',
  });

  return {
    batchId,
    summary: {
      ...batchDoc,
      successCount,
      failedCount,
      skippedCount,
      status: finalStatus,
    },
    items,
  };
}

export async function fetchImportBatches(): Promise<ImportBatch[]> {
  const path = 'import_batches';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as ImportBatch);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
