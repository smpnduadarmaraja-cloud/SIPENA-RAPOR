import { FieldValue } from 'firebase-admin/firestore';
import { onCall } from 'firebase-functions/v2/https';
import { writeBackendAuditLog } from '../audit/auditService';
import { adminAuth, adminDb, requireActiveRole, type RoleCode } from '../shared/authGuard';

interface BulkRowInput {
  rowNumber: number;
  fullName: string;
  email: string;
  role: RoleCode;
  identityType: 'NIP' | 'NUPTK' | 'NISN' | 'NIK' | 'NONE';
  linkedEntityId: string;
  assignedStatus: 'ACTIVE' | 'INACTIVE';
}

export const bulkImportUsers = onCall<{ fileName: string; rows: BulkRowInput[] }>(
  { region: 'asia-southeast2' },
  async (request) => {
    const actor = await requireActiveRole(request, ['ADMINISTRATOR']);
    const { fileName, rows } = request.data;

    const batchId = `imp_${Date.now()}`;
    const batchRef = adminDb.collection('import_batches').doc(batchId);
    await batchRef.set({
      id: batchId,
      fileName: String(fileName || 'import.xlsx').slice(0, 200),
      totalRows: rows.length,
      successCount: 0,
      failedCount: 0,
      skippedCount: 0,
      status: 'PROCESSING',
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
      createdBy: actor.uid,
      updatedBy: actor.uid,
    });

    let successCount = 0;
    let failedCount = 0;
    let skippedCount = 0;
    const items: Array<Record<string, unknown>> = [];

    for (const row of rows) {
      const email = String(row.email || '').trim().toLowerCase();
      const itemId = `row_${row.rowNumber}_${Date.now()}`;
      try {
        // Idempoten: lewati jika email sudah ada di Firebase Auth
        const existing = await adminAuth.getUserByEmail(email).catch(() => null);
        if (existing) {
          skippedCount++;
          const item = {
            id: itemId,
            batchId,
            rowNumber: row.rowNumber,
            email,
            fullName: row.fullName,
            role: row.role,
            outcome: 'SKIPPED',
            message: 'Email sudah terdaftar di Firebase Auth (dilewati).',
            createdAt: FieldValue.serverTimestamp(),
          };
          await batchRef.collection('items').doc(itemId).set(item);
          items.push(item);
          continue;
        }

        const created = await adminAuth.createUser({
          email,
          displayName: row.fullName,
          emailVerified: true,
          disabled: row.assignedStatus !== 'ACTIVE',
        });
        await adminAuth.setCustomUserClaims(created.uid, { role: row.role });

        await adminDb.collection('users').doc(created.uid).set({
          uid: created.uid,
          fullName: row.fullName,
          email,
          role: row.role,
          identityType: row.identityType || 'NONE',
          identityNumber: '',
          linkedEntityId: row.linkedEntityId || '',
          linkedEntityType:
            row.role === 'GURU_MAPEL' || row.role === 'WALI_KELAS'
              ? 'TEACHER'
              : row.role === 'PESERTA_DIDIK'
                ? 'STUDENT'
                : row.role === 'ORANG_TUA'
                  ? 'PARENT'
                  : 'NONE',
          status: row.assignedStatus,
          mustResetPassword: true,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
          createdBy: actor.uid,
          updatedBy: actor.uid,
        });

        successCount++;
        const item = {
          id: itemId,
          batchId,
          rowNumber: row.rowNumber,
          email,
          fullName: row.fullName,
          role: row.role,
          outcome: 'SUCCESS',
          message: 'Akun berhasil dibuat melalui Cloud Functions.',
          createdAt: FieldValue.serverTimestamp(),
        };
        await batchRef.collection('items').doc(itemId).set(item);
        items.push(item);
      } catch (err) {
        failedCount++;
        const msg = err instanceof Error ? err.message : String(err);
        const item = {
          id: itemId,
          batchId,
          rowNumber: row.rowNumber,
          email,
          fullName: row.fullName,
          role: row.role,
          outcome: 'FAILED',
          message: msg.slice(0, 290),
          createdAt: FieldValue.serverTimestamp(),
        };
        await batchRef.collection('items').doc(itemId).set(item);
        items.push(item);
      }
    }

    const finalStatus =
      failedCount === 0 ? 'COMPLETED' : successCount > 0 ? 'PARTIAL' : 'FAILED';

    await batchRef.update({
      successCount,
      failedCount,
      skippedCount,
      status: finalStatus,
      updatedAt: FieldValue.serverTimestamp(),
      updatedBy: actor.uid,
    });

    await writeBackendAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'BULK_IMPORT',
      targetCollection: 'import_batches',
      targetId: batchId,
      summary: `Impor massal Cloud Functions (${fileName}): ${successCount} berhasil, ${skippedCount} dilewati, ${failedCount} gagal.`,
      status: 'SUCCESS',
    });

    return {
      batchId,
      summary: {
        id: batchId,
        fileName,
        totalRows: rows.length,
        successCount,
        failedCount,
        skippedCount,
        status: finalStatus,
      },
      items,
    };
  },
);
