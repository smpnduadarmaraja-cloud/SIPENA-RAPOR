import { FieldValue } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { writeBackendAuditLog } from '../audit/auditService';
import { adminDb, requireActiveRole } from '../shared/authGuard';

export const updateSchoolProfileAdmin = onCall<Record<string, unknown>>(
  { region: 'asia-southeast2' },
  async (request) => {
    const actor = await requireActiveRole(request, ['ADMINISTRATOR']);
    const schoolId = 'smpn2_darmaraja';

    await adminDb
      .collection('schools')
      .doc(schoolId)
      .set(
        {
          ...request.data,
          id: schoolId,
          status: 'ACTIVE',
          updatedAt: FieldValue.serverTimestamp(),
          updatedBy: actor.uid,
        },
        { merge: true },
      );

    await writeBackendAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'SCHOOL_UPDATE',
      targetCollection: 'schools',
      targetId: schoolId,
      summary: 'Memperbarui identitas sekolah melalui Cloud Functions.',
      status: 'SUCCESS',
    });

    return { ok: true };
  },
);
