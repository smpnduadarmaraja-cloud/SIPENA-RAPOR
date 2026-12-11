import { FieldValue } from 'firebase-admin/firestore';
import { adminDb } from '../shared/authGuard';

export async function writeBackendAuditLog(params: {
  actorUid: string;
  actorName: string;
  actorRole: string;
  actionType: string;
  targetCollection: string;
  targetId: string;
  summary: string;
  status: 'SUCCESS' | 'FAILED';
}): Promise<void> {
  const logId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  await adminDb
    .collection('audit_logs')
    .doc(logId)
    .set({
      id: logId,
      actorUid: params.actorUid,
      actorName: params.actorName.slice(0, 150),
      actorRole: params.actorRole.slice(0, 64),
      actionType: params.actionType.slice(0, 80),
      targetCollection: params.targetCollection.slice(0, 80),
      targetId: params.targetId.slice(0, 128),
      summary: params.summary.slice(0, 500),
      status: params.status,
      createdAt: FieldValue.serverTimestamp(),
    });
}
