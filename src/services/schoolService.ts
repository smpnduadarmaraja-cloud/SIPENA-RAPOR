import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { DEFAULT_SCHOOL_ID, INITIAL_SCHOOL_DEFAULTS, MAX_LENGTHS } from '../config/constants';
import { db, storage } from '../config/firebase';
import type { SchoolProfile } from '../types';
import { handleFirestoreError, OperationType } from '../utils/errorHandler';
import { sanitizeText } from '../utils/validation';
import { recordAuditLog } from './auditService';

export async function fetchSchoolProfile(): Promise<SchoolProfile | null> {
  const path = `schools/${DEFAULT_SCHOOL_ID}`;
  try {
    const snap = await getDoc(doc(db, 'schools', DEFAULT_SCHOOL_ID));
    if (!snap.exists()) return null;
    return snap.data() as SchoolProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function updateSchoolProfile(
  payload: Omit<SchoolProfile, 'id' | 'createdAt' | 'updatedAt' | 'createdBy' | 'updatedBy' | 'status'>,
  actor: { uid: string; fullName: string; role: string },
): Promise<void> {
  const path = `schools/${DEFAULT_SCHOOL_ID}`;
  const cleanPayload = {
    name: sanitizeText(payload.name, MAX_LENGTHS.schoolName),
    npsn: sanitizeText(payload.npsn, MAX_LENGTHS.npsn),
    educationLevel: payload.educationLevel,
    address: sanitizeText(payload.address, MAX_LENGTHS.address),
    village: sanitizeText(payload.village, MAX_LENGTHS.regionField),
    district: sanitizeText(payload.district, MAX_LENGTHS.regionField),
    regency: sanitizeText(payload.regency, MAX_LENGTHS.regionField),
    province: sanitizeText(payload.province, MAX_LENGTHS.regionField),
    postalCode: sanitizeText(payload.postalCode, MAX_LENGTHS.postalCode),
    phone: sanitizeText(payload.phone, MAX_LENGTHS.phone),
    email: sanitizeText(payload.email, 120),
    website: sanitizeText(payload.website, MAX_LENGTHS.website),
    logoUrl: sanitizeText(payload.logoUrl, MAX_LENGTHS.logoUrl),
    principalName: sanitizeText(payload.principalName, MAX_LENGTHS.fullName),
    principalNip: sanitizeText(payload.principalNip, MAX_LENGTHS.principalNip),
    activeAcademicYear: sanitizeText(payload.activeAcademicYear, MAX_LENGTHS.academicYear),
  };

  try {
    const existing = await getDoc(doc(db, 'schools', DEFAULT_SCHOOL_ID));
    if (!existing.exists()) {
      await setDoc(doc(db, 'schools', DEFAULT_SCHOOL_ID), {
        ...INITIAL_SCHOOL_DEFAULTS,
        ...cleanPayload,
        id: DEFAULT_SCHOOL_ID,
        status: 'ACTIVE',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        createdBy: actor.uid,
        updatedBy: actor.uid,
      });
    } else {
      await updateDoc(doc(db, 'schools', DEFAULT_SCHOOL_ID), {
        ...cleanPayload,
        updatedAt: serverTimestamp(),
        updatedBy: actor.uid,
      });
    }

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'SCHOOL_UPDATE',
      targetCollection: 'schools',
      targetId: DEFAULT_SCHOOL_ID,
      summary: `Memperbarui identitas sekolah "${cleanPayload.name}".`,
      status: 'SUCCESS',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

async function validateImageReadable(file: File): Promise<void> {
  if (file.type === 'image/svg+xml') {
    const text = await file.text();
    if (!text.toLowerCase().includes('<svg')) {
      throw new Error('File SVG tidak valid atau rusak. Pastikan file berisi gambar SVG yang benar.');
    }
    return;
  }

  await new Promise<void>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      if (img.naturalWidth < 16 || img.naturalHeight < 16) {
        reject(new Error('Resolusi gambar logo terlalu kecil (minimal 16x16 piksel).'));
        return;
      }
      resolve();
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('File gambar rusak atau tidak dapat dibaca. Gunakan file PNG, JPG, WebP, atau SVG yang valid.'));
    };
    img.src = objectUrl;
  });
}

export async function uploadSchoolLogo(
  file: File,
  actor: { uid: string; fullName: string; role: string },
): Promise<string> {
  const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/svg+xml'];
  const allowedExts = ['png', 'jpg', 'jpeg', 'webp', 'svg'];
  const ext = (file.name.split('.').pop() || '').toLowerCase().replace(/[^a-z0-9]/g, '');

  if (file.size === 0) {
    throw new Error('File logo kosong (0 byte). Pilih file gambar yang valid.');
  }
  if (!allowedTypes.includes(file.type) || !allowedExts.includes(ext)) {
    throw new Error('Format logo tidak didukung. Gunakan file PNG, JPG, WebP, atau SVG.');
  }
  if (file.size > 2 * 1024 * 1024) {
    throw new Error('Ukuran file logo melebihi batas 2 MB. Kompres gambar terlebih dahulu.');
  }

  await validateImageReadable(file);

  const storagePath = `schools/${DEFAULT_SCHOOL_ID}/logo/logo_sekolah_${Date.now()}.${ext || 'png'}`;
  const storageRef = ref(storage, storagePath);

  try {
    await uploadBytes(storageRef, file, { contentType: file.type });
    const downloadUrl = await getDownloadURL(storageRef);

    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'SCHOOL_LOGO_UPLOAD',
      targetCollection: 'schools',
      targetId: DEFAULT_SCHOOL_ID,
      summary: `Mengunggah logo sekolah ke Firebase Storage (${file.name}).`,
      status: 'SUCCESS',
    });

    return downloadUrl;
  } catch (error) {
    await recordAuditLog({
      actorUid: actor.uid,
      actorName: actor.fullName,
      actorRole: actor.role,
      actionType: 'SCHOOL_LOGO_UPLOAD',
      targetCollection: 'schools',
      targetId: DEFAULT_SCHOOL_ID,
      summary: `Gagal mengganti logo sekolah (${file.name}): ${error instanceof Error ? error.message : String(error)}`,
      status: 'FAILED',
    });
    throw error;
  }
}
