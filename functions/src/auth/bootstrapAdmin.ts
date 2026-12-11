import { FieldValue } from 'firebase-admin/firestore';
import { HttpsError, onCall } from 'firebase-functions/v2/https';
import { writeBackendAuditLog } from '../audit/auditService';
import { adminAuth, adminDb } from '../shared/authGuard';

interface BootstrapPayload {
  fullName: string;
  bootstrapSecret: string;
}

/**
 * Prosedur backend terkendali untuk inisialisasi Administrator pertama.
 * Membutuhkan INITIAL_ADMIN_BOOTSTRAP_SECRET yang disimpan pada Secret Manager / env backend
 * dan otomatis terkunci permanen setelah administrator pertama terbentuk.
 */
export const bootstrapFirstAdmin = onCall<BootstrapPayload>(
  { region: 'asia-southeast2' },
  async (request) => {
    if (!request.auth || !request.auth.token.email_verified) {
      throw new HttpsError(
        'unauthenticated',
        'Autentikasi dengan email terverifikasi diperlukan untuk bootstrap administrator.',
      );
    }

    const configuredSecret = process.env.INITIAL_ADMIN_BOOTSTRAP_SECRET;
    if (!configuredSecret || configuredSecret.length < 16) {
      throw new HttpsError(
        'failed-precondition',
        'Secret bootstrap backend belum dikonfigurasi pada environment Cloud Functions.',
      );
    }

    if (request.data.bootstrapSecret !== configuredSecret) {
      throw new HttpsError('permission-denied', 'Kode rahasia bootstrap tidak sesuai.');
    }

    const lockRef = adminDb.collection('system_bootstrap').doc('status');
    const uid = request.auth.uid;
    const email = String(request.auth.token.email || '').toLowerCase();
    const fullName = String(request.data.fullName || 'Administrator Sekolah').trim().slice(0, 150);

    await adminDb.runTransaction(async (tx) => {
      const lockSnap = await tx.get(lockRef);
      if (lockSnap.exists && lockSnap.data()?.initialized === true) {
        throw new HttpsError(
          'already-exists',
          'Mekanisme bootstrap sudah terkunci dan tidak dapat dijalankan ulang.',
        );
      }

      tx.set(lockRef, {
        initialized: true,
        initializedByUid: uid,
        lockedAt: FieldValue.serverTimestamp(),
      });

      tx.set(adminDb.collection('users').doc(uid), {
        uid,
        fullName,
        email,
        role: 'ADMINISTRATOR',
        identityType: 'NONE',
        identityNumber: '',
        linkedEntityId: '',
        linkedEntityType: 'NONE',
        status: 'ACTIVE',
        mustResetPassword: false,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
        createdBy: uid,
        updatedBy: uid,
      });
    });

    await adminAuth.setCustomUserClaims(uid, { role: 'ADMINISTRATOR' });

    await writeBackendAuditLog({
      actorUid: uid,
      actorName: fullName,
      actorRole: 'ADMINISTRATOR',
      actionType: 'BOOTSTRAP_FIRST_ADMIN',
      targetCollection: 'system_bootstrap',
      targetId: 'status',
      summary: `Bootstrap Administrator pertama (${email}) berhasil dan dikunci melalui Cloud Functions.`,
      status: 'SUCCESS',
    });

    return { ok: true, uid, role: 'ADMINISTRATOR' };
  },
);
