# Security Specification & Payload-First TDD — SIPENA RAPOR Fase 1

## 1. Data Invariants
1. **Master Gate & Active Status**: Pengguna dengan `status != 'ACTIVE'` pada dokumen `/users/{uid}` dilarang membaca atau menulis data akademik, pengguna lain, maupun pengaturan sekolah.
2. **No Self-Assigned Privilege Escalation**: Pengguna biasa tidak pernah diizinkan menetapkan atau mengubah field `role`, `status`, atau `linkedEntityId` pada dokumen `/users/{uid}` miliknya sendiri. Hanya `ADMINISTRATOR` aktif (atau mekanisme bootstrap terkunci satu kali sebelum `system_bootstrap/status` ada) yang dapat menetapkan role.
3. **One-Time Bootstrap Lock**: Dokumen `/system_bootstrap/status` hanya dapat dibuat satu kali saat belum ada administrator (`!exists(/system_bootstrap/status)`) dan bersifat permanen (`allow update, delete: if false`).
4. **PII Isolation**: Dokumen `/users/{uid}`, `/teachers/{id}`, `/students/{id}`, `/parents/{id}` tidak boleh dibaca secara massal (`allow list: if isSignedIn()`) oleh pengguna biasa. Orang tua hanya boleh membaca data anak yang memiliki tautan terverifikasi pada `/parent_student_links` (`parentUserId == request.auth.uid && verified == true && status == 'ACTIVE'`). Peserta didik hanya boleh membaca profil miliknya sendiri (`userId == request.auth.uid`).
5. **Audit Log Immutability**: Dokumen `/audit_logs/{logId}` hanya boleh dibuat oleh pengguna terautentikasi dengan `actorUid == request.auth.uid` dan `createdAt == request.time`, serta tidak pernah dapat diubah atau dihapus (`allow update, delete: if false`) oleh siapa pun termasuk Administrator.
6. **Temporal & ID Integrity**: Semua ID dokumen harus memenuhi `^[a-zA-Z0-9_\-]+$` (`size <= 128`), seluruh string dibatasi panjang maksimalnya, dan seluruh timestamp menggunakan `request.time`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unauthenticated Read**: Membaca `/users/{uid}` atau `/schools/smpn2_darmaraja` tanpa login -> `PERMISSION_DENIED`.
2. **Self-Role Escalation**: Pengguna `PESERTA_DIDIK` mengubah `users/{uid}.role` menjadi `'ADMINISTRATOR'` -> `PERMISSION_DENIED`.
3. **Inactive Account Bypass**: Pengguna berstatus `'INACTIVE'` mencoba membaca `/students/{studentId}` miliknya atau `/schools/smpn2_darmaraja` -> `PERMISSION_DENIED`.
4. **Shadow / Ghost Field Injection**: Admin atau user mengirim field tersembunyi `isSuperAdmin: true` saat membuat/memperbarui `/users/{uid}` -> `PERMISSION_DENIED`.
5. **Email Spoofing (Unverified Email)**: Token memiliki `email: 'smpnduadarmaraja@gmail.com'` tetapi `email_verified: false` saat mencoba bootstrap atau admin write -> `PERMISSION_DENIED`.
6. **Re-Bootstrap Attack**: Setelah `/system_bootstrap/status` dibuat, penyerang mencoba menimpa atau membuat ulang dokumen bootstrap -> `PERMISSION_DENIED`.
7. **Cross-Student Data Access**: Pengguna `PESERTA_DIDIK` membaca dokumen `/students/{otherStudentId}` milik siswa lain -> `PERMISSION_DENIED`.
8. **Unlinked Parent Data Access**: Pengguna `ORANG_TUA` mencoba membaca `/students/{studentId}` tanpa dokumen `/parent_student_links` yang terverifikasi -> `PERMISSION_DENIED`.
9. **Audit Log Tampering**: Pengguna atau bahkan Administrator mencoba menghapus atau mengubah dokumen `/audit_logs/{logId}` -> `PERMISSION_DENIED`.
10. **ID Poisoning**: Penyerang mencoba menulis dokumen dengan ID berisi karakter ilegal `../../admin` atau string 200+ karakter -> `PERMISSION_DENIED`.
11. **Fake Client Timestamp**: Pengguna mencoba membuat `/audit_logs/{logId}` dengan `createdAt` dimanipulasi ke masa lalu/masa depan selain `request.time` -> `PERMISSION_DENIED`.
12. **Blanket User List Scraping**: Guru atau Siswa mencoba melakukan `getDocs(collection(db, 'users'))` -> `PERMISSION_DENIED`.
