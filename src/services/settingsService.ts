import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { DEFAULT_SETTINGS_ID, MAX_LENGTHS } from '../config/constants';
import { db } from '../config/firebase';
import type { AppSettings, PermissionKey, RoleDefinition, UserPermission, UserRole } from '../types';
import { handleFirestoreError, OperationType } from '../utils/errorHandler';
import { sanitizeText } from '../utils/validation';
import { recordAuditLog } from './auditService';

export async function fetchAppSettings(): Promise<AppSettings | null> {
  const path = `app_settings/${DEFAULT_SETTINGS_ID}`;
  try {
    const snap = await getDoc(doc(db, 'app_settings', DEFAULT_SETTINGS_ID));
    return snap.exists() ? (snap.data() as AppSettings) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateAppSettings(
  data: Omit<AppSettings, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy'>,
  actor: { uid: string; fullName: string; role: string },
): Promise<void> {
  const path = `app_settings/${DEFAULT_SETTINGS_ID}`;
  const clean = {
    appName: sanitizeText(data.appName, 100),
    appSubtitle: sanitizeText(data.appSubtitle, 200),
    maintenanceMode: Boolean(data.maintenanceMode),
    allowPasswordReset: Boolean(data.allowPasswordReset),
    sessionTimeoutMinutes: Math.min(1440, Math.max(5, Number(data.sessionTimeoutMinutes) || 120)),
    cloudFunctionsEnabled: Boolean(data.cloudFunctionsEnabled),
    offlineSyncPlanned: Boolean(data.offlineSyncPlanned),
    localServerNote: sanitizeText(data.localServerNote, 400),
  };

  try {
    const existing = await getDoc(doc(db, 'app_settings', DEFAULT_SETTINGS_ID));
    if (!existing.exists()) {
      await setDoc(doc(db, 'app_settings', DEFAULT_SETTINGS_ID), {
        id: DEFAULT_SETTINGS_ID,
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid,
        updatedBy: actor.uid,
      });
    } else {
      await updateDoc(doc(db, 'app_settings', DEFAULT_SETTINGS_ID), {
        ...clean,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    }

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'SETTINGS_UPDATE',
      targetCollection: 'app_settings',
      targetId: DEFAULT_SETTINGS_ID,
      summary: 'Memperbarui konfigurasi sistem SIPENA RAPOR.',
      status: 'SUCCESS',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchRoleDefinitions(): Promise<RoleDefinition[]> {
  const path = 'roles';
  try {
    const snap = await getDocs(query(collection(db, path), limit(20)));
    return snap.docs.map((d) => d.data() as RoleDefinition);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateRolePermissions(
  roleCode: UserRole,
  payload: { name: string; description: string; defaultPermissions: PermissionKey[] },
  actor: { uid: string; fullName: string; role: string },
): Promise<void> {
  const path = `roles/${roleCode}`;
  try {
    await updateDoc(doc(db, 'roles', roleCode), {
      name: sanitizeText(payload.name, 100),
      description: sanitizeText(payload.description, 500),
      defaultPermissions: payload.defaultPermissions.slice(0, 40),
      status: 'ACTIVE',
      updatedAt: serverTimestamp(),
      updatedBy: actor.uid,
    });

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'ROLE_PERMISSION_UPDATE',
      targetCollection: 'roles',
      targetId: roleCode,
      summary: `Memperbarui matriks hak akses standar untuk role ${roleCode}.`,
      status: 'SUCCESS',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchUserPermission(userId: string): Promise<UserPermission | null> {
  const path = `user_permissions/${userId}`;
  try {
    const snap = await getDoc(doc(db, 'user_permissions', userId));
    return snap.exists() ? (snap.data() as UserPermission) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchAllUserPermissions(): Promise<UserPermission[]> {
  const path = 'user_permissions';
  try {
    const snap = await getDocs(query(collection(db, path), limit(200)));
    return snap.docs.map((d) => d.data() as UserPermission);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveUserPermission(
  userId: string,
  payload: {
    customPermissions: PermissionKey[];
    revokedPermissions: PermissionKey[];
    notes: string;
  },
  actor: { uid: string; fullName: string; role: string },
): Promise<void> {
  const path = `user_permissions/${userId}`;
  try {
    const existing = await getDoc(doc(db, 'user_permissions', userId));
    if (!existing.exists()) {
      await setDoc(doc(db, 'user_permissions', userId), {
        userId,
        customPermissions: payload.customPermissions.slice(0, 40),
        revokedPermissions: payload.revokedPermissions.slice(0, 40),
        notes: sanitizeText(payload.notes, MAX_LENGTHS.notes),
        status: 'ACTIVE',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid,
        updatedBy: actor.uid,
      });
    } else {
      await updateDoc(doc(db, 'user_permissions', userId), {
        customPermissions: payload.customPermissions.slice(0, 40),
        revokedPermissions: payload.revokedPermissions.slice(0, 40),
        notes: sanitizeText(payload.notes, MAX_LENGTHS.notes),
        status: 'ACTIVE',
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    }

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'USER_PERMISSION_UPDATE',
      targetCollection: 'user_permissions',
      targetId: userId,
      summary: `Memperbarui konfigurasi hak akses tambahan pengguna (${userId}).`,
      status: 'SUCCESS',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
