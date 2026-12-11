import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { HttpsError, type CallableRequest } from 'firebase-functions/v2/https';

const app = getApps().length ? getApp() : initializeApp();
const databaseId = process.env.FIRESTORE_DATABASE_ID || 'ai-studio-a4febaf2-42b4-4e5f-a83f-14984f4467a2';

export const adminAuth = getAuth(app);
export const adminDb =
  databaseId && databaseId !== '(default)'
    ? getFirestore(app, databaseId)
    : getFirestore(app);

export type RoleCode =
  | 'ADMINISTRATOR'
  | 'KEPALA_SEKOLAH'
  | 'WAKASEK_KURIKULUM'
  | 'GURU_MAPEL'
  | 'WALI_KELAS'
  | 'ORANG_TUA'
  | 'PESERTA_DIDIK';

export interface VerifiedActor {
  uid: string;
  email: string;
  fullName: string;
  role: RoleCode;
}

/**
 * Verifikasi identitas, status aktif, dan kewenangan role secara eksplisit di backend
 * karena Firebase Admin SDK melewati Firestore Security Rules.
 */
export async function requireActiveRole(
  request: CallableRequest<unknown>,
  allowedRoles: RoleCode[],
): Promise<VerifiedActor> {
  if (!request.auth) {
    throw new HttpsError('unauthenticated', 'Pengguna wajib login terlebih dahulu.');
  }

  const uid = request.auth.uid;
  const userSnap = await adminDb.collection('users').doc(uid).get();
  if (!userSnap.exists) {
    throw new HttpsError('permission-denied', 'Profil pengguna tidak ditemukan di sistem.');
  }

  const data = userSnap.data()!;
  if (data.status !== 'ACTIVE') {
    throw new HttpsError(
      'permission-denied',
      'Akun Anda berstatus nonaktif atau diarsipkan dan tidak diizinkan menjalankan operasi ini.',
    );
  }

  const role = data.role as RoleCode;
  if (!allowedRoles.includes(role)) {
    throw new HttpsError(
      'permission-denied',
      `Role ${role} tidak memiliki kewenangan untuk operasi ini.`,
    );
  }

  return {
    uid,
    email: String(data.email || request.auth.token.email || ''),
    fullName: String(data.fullName || 'Pengguna'),
    role,
  };
}
