import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { writeBackendAuditLog } from '../audit/auditService';
import { adminAuth, adminDb, requireActiveRole, type RoleCode } from '../shared/authGuard';

interface CreateUserPayload {
  fullName: string;
  email: string;
  role: RoleCode;
  identityType: 'NIP' | 'NUPTK' | 'NISN' | 'NIK' | 'NONE';
  identityNumber?: string;
  linkedEntityId?: string;
  linkedEntityType: 'TEACHER' | 'STUDENT' | 'PARENT' | 'NONE';
  linkedStudentIds?: string[];
  parentRelationship?: 'AYAH' | 'IBU' | 'WALI';
  status: 'ACTIVE' | 'INACTIVE';
}

const VALID_ROLES: RoleCode[] = [
  'ADMINISTRATOR',
  'KEPALA_SEKOLAH',
  'WAKASEK_KURIKULUM',
  'GURU_MAPEL',
  'WALI_KELAS',
  'ORANG_TUA',
  'PESERTA_DIDIK',
];

export const createManagedUser = onCall<CreateUserPayload>(
  { region: 'asia-southeast2' },
  async (request) => {
    const actor = await requireActiveRole(request, ['ADMINISTRATOR']);
    const payload = request.data;

    const email = String(payload.email || '').trim().toLowerCase();
    const fullName = String(payload.fullName || '').trim().slice(0, 150);
    if (!email || !fullName || !VALID_ROLES.includes(payload.role)) {
      throw new HttpsError('invalid-argument', 'Data pengguna tidak lengkap atau role tidak valid.');
    }

    const userRecord = await adminAuth.createUser({
      email,
      displayName: fullName,
      emailVerified: true,
      disabled: payload.status !== 'ACTIVE',
    });

    await adminAuth.setCustomUserClaims(userRecord.uid, { role: payload.role });
    // Hasilkan link reset password aman di server (tidak pernah dicetak ke log atau ditampilkan sebagai password permanen)
    await adminAuth.generatePasswordResetLink(email);

    const batch = adminDb.batch();
    batch.set(adminDb.collection('users').doc(userRecord.uid), {
      uid: userRecord.uid,
      fullName,
      email,
      role: payload.role,
      identityType: payload.identityType || 'NONE',
      identityNumber: String(payload.identityNumber || '').slice(0, 50),
      linkedEntityId: String(payload.linkedEntityId || '').slice(0, 128),
      linkedEntityType: payload.linkedEntityType || 'NONE',
      status: payload.status,
      mustResetPassword: true,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: actor.uid,
      updatedBy: actor.uid,
    });

    if (payload.linkedEntityId && payload.linkedEntityType === 'TEACHER') {
      batch.update(adminDb.collection('teachers').doc(payload.linkedEntityId), {
        userId: userRecord.uid,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: actor.uid,
      });
    } else if (payload.linkedEntityId && payload.linkedEntityType === 'STUDENT') {
      batch.update(adminDb.collection('students').doc(payload.linkedEntityId), {
        userId: userRecord.uid,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: actor.uid,
      });
    } else if (payload.linkedEntityId && payload.linkedEntityType === 'PARENT') {
      batch.update(adminDb.collection('parents').doc(payload.linkedEntityId), {
        userId: userRecord.uid,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: actor.uid,
      });
    }

    if (payload.role === 'ORANG_TUA' && Array.isArray(payload.linkedStudentIds)) {
      for (const studentId of payload.linkedStudentIds.slice(0, 10)) {
        const linkId = `${userRecord.uid}_${studentId}`;
        batch.set(adminDb.collection('parent_student_links').doc(linkId), {
          id: linkId,
          parentId: payload.linkedEntityId || `ortu_${userRecord.uid}`,
          parentUserId: userRecord.uid,
          studentId,
          studentUserId: '',
          relationship: payload.parentRelationship || 'WALI',
          verified: true,
          status: 'ACTIVE',
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
          createdBy: actor.uid,
          updatedBy: actor.uid,
        });
      }
    }

    await batch.commit();

    await writeBackendAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'USER_CREATE',
      targetCollection: 'users',
      targetId: userRecord.uid,
      summary: `Membuat akun ${email} (${payload.role}) melalui Firebase Admin SDK.`,
      status: 'SUCCESS',
    });

    return {
      id: userRecord.uid,
      mode: 'CLOUD_FUNCTION',
      message: `Akun ${email} berhasil dibuat melalui backend aman.`,
    };
  },
);

export const updateUserRoleAndStatus = onCall<{
  targetUid: string;
  role: RoleCode;
  status: 'ACTIVE' | 'INACTIVE' | 'ARCHIVED';
}>({ region: 'asia-southeast2' }, async (request) => {
  const actor = await requireActiveRole(request, ['ADMINISTRATOR']);
  const { targetUid, role, status } = request.data;

  if (!targetUid || !VALID_ROLES.includes(role)) {
    throw new HttpsError('invalid-argument', 'Parameter pengguna atau role tidak valid.');
  }

  await adminAuth.setCustomUserClaims(targetUid, { role });
  await adminAuth.updateUser(targetUid, { disabled: status !== 'ACTIVE' });
  if (status !== 'ACTIVE') {
    await adminAuth.revokeRefreshTokens(targetUid);
  }

  await adminDb.collection('users').doc(targetUid).update({
    role,
    status,
    updatedAt: FieldValue.serverTimestamp(),
    updatedBy: actor.uid,
  });

  await writeBackendAuditLog({
    actorUid: actor.uid,
    actorName: actor.fullName,
    actorRole: actor.role,
    actionType: 'ROLE_OR_STATUS_CHANGE',
    targetCollection: 'users',
    targetId: targetUid,
    summary: `Mengubah role/status akun (${targetUid}) menjadi ${role} / ${status} via Admin SDK.`,
    status: 'SUCCESS',
  });

  return { ok: true };
});
