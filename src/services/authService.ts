import {
  GoogleAuthProvider,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAP_ADMIN_EMAIL,
  DEFAULT_ROLE_PERMISSIONS,
  DEFAULT_SCHOOL_ID,
  DEFAULT_SETTINGS_ID,
  INITIAL_SCHOOL_DEFAULTS,
  ROLE_DESCRIPTIONS,
  ROLE_LABELS,
} from '../config/constants';
import { auth, db } from '../config/firebase';
import type { PermissionKey, UserInvite, UserPermission, UserProfile, UserRole } from '../types';
import { handleFirestoreError, OperationType } from '../utils/errorHandler';
import { makeSafeId, sanitizeText } from '../utils/validation';
import { recordAuditLog } from './auditService';

export async function loginWithEmail(email: string, password: string): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  return credential.user;
}

export async function loginWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const credential = await signInWithPopup(auth, provider);
  return credential.user;
}

export async function requestPasswordReset(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim());
}

export async function logoutCurrentUser(profile?: UserProfile | null): Promise<void> {
  if (profile) {
    await recordAuditLog({
      actorUid: profile.uid,
      actorName: profile.fullName,
      actorRole: profile.role,
      actionType: 'LOGOUT',
      targetCollection: 'users',
      targetId: profile.uid,
      summary: `Pengguna ${profile.fullName} keluar dari sistem SIPENA RAPOR.`,
      status: 'SUCCESS',
    });
  }
  await signOut(auth);
}

export async function checkBootstrapStatus(): Promise<boolean> {
  try {
    const snap = await getDoc(doc(db, 'system_bootstrap', 'status'));
    return snap.exists() && Boolean(snap.data()?.initialized);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'system_bootstrap/status');
  }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function resolveEffectivePermissions(
  role: UserRole,
  uid: string,
): Promise<PermissionKey[]> {
  let basePermissions: PermissionKey[] = [...(DEFAULT_ROLE_PERMISSIONS[role] || [])];
  try {
    const roleSnap = await getDoc(doc(db, 'roles', role));
    if (roleSnap.exists()) {
      const roleData = roleSnap.data();
      if (Array.isArray(roleData.defaultPermissions)) {
        basePermissions = roleData.defaultPermissions as PermissionKey[];
      }
    }
  } catch {
    // Fallback ke definisi bawaan bila dokumen roles belum diinisialisasi
  }

  try {
    const permSnap = await getDoc(doc(db, 'user_permissions', uid));
    if (permSnap.exists()) {
      const override = permSnap.data() as UserPermission;
      if (override.status === 'ACTIVE') {
        const merged = new Set<PermissionKey>(basePermissions);
        for (const p of override.customPermissions || []) merged.add(p);
        for (const r of override.revokedPermissions || []) merged.delete(r);
        return Array.from(merged);
      }
    }
  } catch {
    // Abaikan jika belum ada konfigurasi hak akses tambahan
  }

  return basePermissions;
}

export async function bootstrapFirstAdministrator(
  firebaseUser: User,
  fullNameInput: string,
): Promise<UserProfile> {
  const email = (firebaseUser.email || '').toLowerCase();
  if (!firebaseUser.emailVerified || email !== BOOTSTRAP_ADMIN_EMAIL) {
    throw new Error(
      `Inisialisasi administrator pertama hanya diizinkan untuk email resmi terverifikasi (${BOOTSTRAP_ADMIN_EMAIL}) atau melalui prosedur backend Cloud Functions.`,
    );
  }

  const alreadyBootstrapped = await checkBootstrapStatus();
  if (alreadyBootstrapped) {
    throw new Error('Mekanisme bootstrap administrator pertama sudah terkunci dan tidak dapat dijalankan ulang.');
  }

  const fullName = sanitizeText(fullNameInput || firebaseUser.displayName || 'Administrator Sekolah', 150);
  const batch = writeBatch(db);

  batch.set(doc(db, 'system_bootstrap', 'status'), {
    initialized: true,
    initializedByUid: firebaseUser.uid,
    lockedAt: serverTimestamp(),
  });

  const adminProfileData = {
    uid: firebaseUser.uid,
    fullName,
    email,
    role: 'ADMINISTRATOR' as UserRole,
    identityType: 'NONE' as const,
    identityNumber: '',
    linkedEntityId: '',
    linkedEntityType: 'NONE' as const,
    status: 'ACTIVE' as const,
    mustResetPassword: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: firebaseUser.uid,
    updatedBy: firebaseUser.uid,
  };
  batch.set(doc(db, 'users', firebaseUser.uid), adminProfileData);

  batch.set(doc(db, 'schools', DEFAULT_SCHOOL_ID), {
    ...INITIAL_SCHOOL_DEFAULTS,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: firebaseUser.uid,
    updatedBy: firebaseUser.uid,
  });

  batch.set(doc(db, 'app_settings', DEFAULT_SETTINGS_ID), {
    id: DEFAULT_SETTINGS_ID,
    appName: 'SIPENA RAPOR',
    appSubtitle: 'Sistem Informasi Pengelolaan Nilai dan Rapor - SMP Negeri 2 Darmaraja',
    maintenanceMode: false,
    allowPasswordReset: true,
    sessionTimeoutMinutes: 120,
    cloudFunctionsEnabled: false,
    offlineSyncPlanned: true,
    localServerNote:
      'Fase 1 beroperasi terpusat di Cloud Firestore agar dapat diakses melalui LAN sekolah maupun internet. Rancangan sinkronisasi server lokal disiapkan untuk fase lanjutan.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: firebaseUser.uid,
    updatedBy: firebaseUser.uid,
  });

  const roles: UserRole[] = [
    'ADMINISTRATOR',
    'KEPALA_SEKOLAH',
    'WAKASEK_KURIKULUM',
    'GURU_MAPEL',
    'WALI_KELAS',
    'ORANG_TUA',
    'PESERTA_DIDIK',
  ];
  for (const roleCode of roles) {
    batch.set(doc(db, 'roles', roleCode), {
      id: roleCode,
      code: roleCode,
      name: ROLE_LABELS[roleCode],
      description: ROLE_DESCRIPTIONS[roleCode],
      defaultPermissions: DEFAULT_ROLE_PERMISSIONS[roleCode],
      isSystemRole: true,
      status: 'ACTIVE',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      createdBy: firebaseUser.uid,
      updatedBy: firebaseUser.uid,
    });
  }

  batch.set(doc(db, 'academic_years', 'tp_2026_2027'), {
    id: 'tp_2026_2027',
    label: '2026/2027',
    startYear: 2026,
    endYear: 2027,
    isActive: true,
    status: 'ACTIVE',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: firebaseUser.uid,
    updatedBy: firebaseUser.uid,
  });

  await batch.commit();

  // Buat semester setelah tahun pelajaran tp_2026_2027 tersimpan (divalidasi oleh rules exists)
  await setDoc(doc(db, 'semesters', 'sem_2026_2027_1'), {
    id: 'sem_2026_2027_1',
    academicYearId: 'tp_2026_2027',
    name: 'Ganjil',
    semesterNumber: 1,
    isActive: true,
    status: 'ACTIVE',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: firebaseUser.uid,
    updatedBy: firebaseUser.uid,
  });

  await setDoc(doc(db, 'semesters', 'sem_2026_2027_2'), {
    id: 'sem_2026_2027_2',
    academicYearId: 'tp_2026_2027',
    name: 'Genap',
    semesterNumber: 2,
    isActive: false,
    status: 'UPCOMING',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    createdBy: firebaseUser.uid,
    updatedBy: firebaseUser.uid,
  });

  await recordAuditLog({
    actorUid: firebaseUser.uid,
    actorName: fullName,
    actorRole: 'ADMINISTRATOR',
    actionType: 'BOOTSTRAP_FIRST_ADMIN',
    targetCollection: 'system_bootstrap',
    targetId: 'status',
    summary: `Inisialisasi administrator pertama (${email}) dan fondasi SMP Negeri 2 Darmaraja selesai. Bootstrap dikunci.`,
    status: 'SUCCESS',
  });

  return adminProfileData;
}

export async function claimPendingInviteIfExists(firebaseUser: User): Promise<UserProfile | null> {
  const email = (firebaseUser.email || '').toLowerCase();
  if (!email || !firebaseUser.emailVerified) return null;

  const q = query(
    collection(db, 'user_invites'),
    where('email', '==', email),
    where('status', '==', 'PENDING'),
    limit(1),
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;

  const invite = snap.docs[0].data() as UserInvite;
  const batch = writeBatch(db);

  const profile: UserProfile = {
    uid: firebaseUser.uid,
    fullName: invite.fullName,
    email,
    role: invite.role,
    identityType: invite.identityType,
    identityNumber: invite.identityNumber || '',
    linkedEntityId: invite.linkedEntityId || '',
    linkedEntityType: invite.linkedEntityType,
    status: invite.assignedStatus,
    mustResetPassword: false,
    inviteId: invite.id,
    createdBy: firebaseUser.uid,
    updatedBy: firebaseUser.uid,
  };

  batch.set(doc(db, 'users', firebaseUser.uid), {
    ...profile,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.update(doc(db, 'user_invites', invite.id), {
    status: 'CLAIMED',
    claimedByUid: firebaseUser.uid,
    updatedAt: serverTimestamp(),
    updatedBy: firebaseUser.uid,
  });

  if (invite.linkedEntityId && invite.linkedEntityType === 'TEACHER') {
    batch.update(doc(db, 'teachers', invite.linkedEntityId), {
      userId: firebaseUser.uid,
      updatedAt: serverTimestamp(),
      updatedBy: firebaseUser.uid,
    });
  } else if (invite.linkedEntityId && invite.linkedEntityType === 'STUDENT') {
    batch.update(doc(db, 'students', invite.linkedEntityId), {
      userId: firebaseUser.uid,
      updatedAt: serverTimestamp(),
      updatedBy: firebaseUser.uid,
    });
  } else if (invite.linkedEntityId && invite.linkedEntityType === 'PARENT') {
    batch.update(doc(db, 'parents', invite.linkedEntityId), {
      userId: firebaseUser.uid,
      updatedAt: serverTimestamp(),
      updatedBy: firebaseUser.uid,
    });
  }

  if (invite.role === 'ORANG_TUA' && invite.linkedStudentIds?.length) {
    for (const studentId of invite.linkedStudentIds) {
      const linkId = `${firebaseUser.uid}_${studentId}`;
      batch.set(doc(db, 'parent_student_links', linkId), {
        id: linkId,
        parentId: invite.linkedEntityId || makeSafeId('ortu', firebaseUser.uid),
        parentUserId: firebaseUser.uid,
        studentId,
        studentUserId: '',
        relationship: 'WALI',
        verified: true,
        status: 'ACTIVE',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: firebaseUser.uid,
        updatedBy: firebaseUser.uid,
      });
    }
  }

  await batch.commit();

  await recordAuditLog({
    actorUid: firebaseUser.uid,
    actorName: profile.fullName,
    actorRole: profile.role,
    actionType: 'INVITE_CLAIMED',
    targetCollection: 'users',
    targetId: firebaseUser.uid,
    summary: `Akun undangan untuk ${email} berhasil diaktifkan dengan role ${profile.role}.`,
    status: 'SUCCESS',
  });

  return profile;
}
