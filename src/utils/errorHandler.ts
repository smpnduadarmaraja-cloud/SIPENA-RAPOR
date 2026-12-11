import { auth } from '../config/firebase';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function formatReadableError(error: unknown): string {
  const raw = error instanceof Error ? error.message : String(error);
  try {
    const parsed = JSON.parse(raw) as Partial<FirestoreErrorInfo>;
    if (parsed && parsed.error) {
      if (parsed.error.includes('Missing or insufficient permissions') || parsed.error.includes('PERMISSION_DENIED')) {
        return `Akses ditolak oleh aturan keamanan database pada path "${parsed.path ?? '-'}". Pastikan akun Anda berstatus Aktif dan memiliki kewenangan yang sesuai.`;
      }
      return parsed.error;
    }
  } catch {
    // Bukan JSON FirestoreErrorInfo
  }

  if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
    return 'Email atau kata sandi tidak sesuai. Silakan periksa kembali kredensial Anda.';
  }
  if (raw.includes('auth/too-many-requests')) {
    return 'Terlalu banyak percobaan login gagal. Silakan tunggu beberapa menit sebelum mencoba lagi.';
  }
  if (raw.includes('auth/operation-not-allowed')) {
    return 'Metode autentikasi Email/Password belum diaktifkan pada Firebase Console proyek ini.';
  }
  if (raw.includes('auth/email-already-in-use')) {
    return 'Alamat email tersebut sudah terdaftar pada Firebase Authentication.';
  }
  if (raw.includes('auth/popup-closed-by-user')) {
    return 'Jendela masuk Google ditutup sebelum proses verifikasi selesai.';
  }
  if (raw.includes('auth/network-request-failed')) {
    return 'Koneksi jaringan ke server autentikasi terganggu. Periksa sambungan internet sekolah Anda.';
  }
  if (raw.includes('storage/unauthorized')) {
    return 'Izin unggah logo ke Firebase Storage ditolak. Pastikan akun Anda berstatus Aktif, email terverifikasi, dan aturan storage.rules telah diterapkan pada Firebase Console.';
  }
  if (raw.includes('storage/unauthenticated')) {
    return 'Sesi autentikasi berakhir. Silakan masuk ulang sebelum mengganti logo sekolah.';
  }
  if (raw.includes('storage/bucket-not-found') || raw.includes('storage/project-not-found')) {
    return 'Bucket Firebase Storage belum diaktifkan pada Firebase Console proyek ini. Buka menu Build -> Storage -> Get started di Firebase Console.';
  }
  if (raw.includes('storage/quota-exceeded')) {
    return 'Kuota penyimpanan Firebase Storage telah penuh.';
  }
  if (raw.includes('storage/canceled')) {
    return 'Proses pengunggahan logo sekolah dibatalkan.';
  }
  if (raw.includes('storage/retry-limit-exceeded') || raw.includes('storage/unknown')) {
    return 'Gagal terhubung ke layanan Firebase Storage. Pastikan layanan Storage sudah diaktifkan di Firebase Console dan koneksi internet sekolah stabil.';
  }
  return raw;
}
