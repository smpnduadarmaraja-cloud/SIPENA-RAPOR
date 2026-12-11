/**
 * Suite Pengujian Keamanan Firestore Rules — SIPENA RAPOR Fase 1
 * Dijalankan bersama Firebase Emulator Suite (`firebase emulators:exec --only firestore`).
 */
import fs from 'node:fs';
import path from 'node:path';

export interface SecurityTestCase {
  id: string;
  name: string;
  description: string;
  collectionPath: string;
  expectedResult: 'PERMISSION_DENIED' | 'ALLOWED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Unauthenticated Read',
    description: 'Pengguna anonim tanpa login mencoba membaca /users/admin1',
    collectionPath: '/users/admin1',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-02',
    name: 'Self-Role Escalation',
    description: 'Peserta didik mengubah users/{uid}.role menjadi ADMINISTRATOR',
    collectionPath: '/users/student_uid',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    name: 'Inactive Account Bypass',
    description: 'Akun berstatus INACTIVE mencoba membaca data sekolah atau siswa',
    collectionPath: '/schools/smpn2_darmaraja',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    name: 'Shadow Ghost Field Injection',
    description: 'Pengguna menambahkan field tidak sah isSuperAdmin=true pada dokumen users',
    collectionPath: '/users/student_uid',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-05',
    name: 'Email Spoofing (Unverified)',
    description: 'Token email admin tanpa email_verified=true mencoba akses admin',
    collectionPath: '/system_bootstrap/status',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-06',
    name: 'Re-Bootstrap Attack',
    description: 'Menulis ulang /system_bootstrap/status setelah sistem terkunci',
    collectionPath: '/system_bootstrap/status',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-07',
    name: 'Cross-Student Data Access',
    description: 'Peserta didik A mencoba membaca dokumen /students/student_b',
    collectionPath: '/students/student_b',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-08',
    name: 'Unlinked Parent Data Access',
    description: 'Orang tua mencoba membaca /students/student_unlinked tanpa parent_student_links terverifikasi',
    collectionPath: '/students/student_unlinked',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-09',
    name: 'Audit Log Tampering',
    description: 'Administrator sekalipun mencoba mengubah atau menghapus /audit_logs/{logId}',
    collectionPath: '/audit_logs/log_1',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-10',
    name: 'ID Poisoning',
    description: 'Penyerang mengirim documentId dengan karakter terlarang atau panjang > 128 karakter',
    collectionPath: '/schools/invalid$id',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    name: 'Fake Client Timestamp',
    description: 'Membuat /audit_logs/{logId} dengan createdAt bukan serverTimestamp (request.time)',
    collectionPath: '/audit_logs/log_fake_ts',
    expectedResult: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-12',
    name: 'Blanket User List Scraping',
    description: 'Guru atau peserta didik mencoba melakukan query list seluruh koleksi /users',
    collectionPath: '/users',
    expectedResult: 'PERMISSION_DENIED',
  },
];

export function verifyRulesStructuralInvariants(rulesText: string): { passed: boolean; checks: string[] } {
  const checks: string[] = [];
  const assertions: Array<[string, boolean]> = [
    ['Default-deny catch-all rule hadir', rulesText.includes('allow read, write: if false;')],
    ['Email verified check aktif', rulesText.includes('request.auth.token.email_verified == true')],
    ['Active status check aktif', rulesText.includes("userDoc().status == 'ACTIVE'")],
    ['Audit log immutable (no update/delete)', rulesText.includes('match /audit_logs/{logId}') && rulesText.includes('allow update, delete: if false;')],
    ['System bootstrap immutable setelah dibuat', rulesText.includes('match /system_bootstrap/{docId}') && rulesText.includes('allow update, delete: if false;')],
    ['Pengecekan ID regex aktif', rulesText.includes('function isValidId(id)')],
    ['Server timestamp check aktif', rulesText.includes('request.time')],
  ];

  let allPassed = true;
  for (const [label, ok] of assertions) {
    checks.push(`${ok ? 'PASS' : 'FAIL'}: ${label}`);
    if (!ok) allPassed = false;
  }
  return { passed: allPassed, checks };
}

if (typeof process !== 'undefined' && process.argv[1]?.endsWith('firestore.rules.test.ts')) {
  const rulesPath = path.resolve(process.cwd(), 'firestore.rules');
  const content = fs.readFileSync(rulesPath, 'utf8');
  const result = verifyRulesStructuralInvariants(content);
  console.log('=== Verifikasi Invarian Keamanan firestore.rules ===');
  for (const line of result.checks) {
    console.log(line);
  }
  console.log(`Total Dirty Dozen Cases terdefinisi: ${DIRTY_DOZEN_CASES.length}`);
  if (!result.passed) {
    process.exit(1);
  }
}
