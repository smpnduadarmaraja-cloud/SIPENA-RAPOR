import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../config/firebase';
import { MAX_LENGTHS } from '../config/constants';
import type { AuditLogEntry } from '../types';
import { handleFirestoreError, OperationType } from '../utils/errorHandler';
import { makeSafeId, sanitizeText } from '../utils/validation';

export async function recordAuditLog(params: {
  actorUid: string;
  actorName: string;
  actorRole: string;
  actionType: string;
  targetCollection?: string;
  targetId?: string;
  summary: string;
  status: 'SUCCESS' | 'FAILED';
}): Promise<void> {
  if (!params.actorUid) return;
  const logId = makeSafeId('log');
  const logPath = `audit_logs/${logId}`;
  try {
    await setDoc(doc(db, 'audit_logs', logId), {
      id: logId,
      actorUid: params.actorUid,
      actorName: sanitizeText(params.actorName || 'Pengguna', MAX_LENGTHS.fullName),
      actorRole: sanitizeText(params.actorRole || 'UNKNOWN', 64),
      actionType: sanitizeText(params.actionType, 80),
      targetCollection: sanitizeText(params.targetCollection || '', 80),
      targetId: sanitizeText(params.targetId || '', MAX_LENGTHS.id),
      summary: sanitizeText(params.summary, MAX_LENGTHS.summary),
      status: params.status,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    // Jangan memblokir alur utama jika audit log gagal pada sesi transisi, tetapi tetap catat ke console
    console.warn('Gagal mencatat audit log pada path', logPath, error);
  }
}

export async function fetchAuditLogs(options?: {
  actionType?: string;
  maxRows?: number;
}): Promise<AuditLogEntry[]> {
  const path = 'audit_logs';
  const maxRows = Math.min(options?.maxRows ?? 100, 200);
  try {
    const q = options?.actionType && options.actionType !== 'ALL'
      ? query(
          collection(db, path),
          where('actionType', '==', options.actionType),
          orderBy('createdAt', 'desc'),
          limit(maxRows),
        )
      : query(
          collection(db, path),
          orderBy('createdAt', 'desc'),
          limit(maxRows),
        );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AuditLogEntry);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
