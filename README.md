# SIPENA RAPOR — Fase 1 (Fondasi Sistem)
**Sistem Informasi Pengelolaan Nilai dan Rapor**  
**SMP NEGERI 2 DARMARAJA**  
Alamat: Jalan Pataruman, Desa Neglasari, Kecamatan Darmaraja, Kabupaten Sumedang, Provinsi Jawa Barat.

---

## 1. Arsitektur Fase 1
- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4.
- **Database**: Cloud Firestore terpusat (1 database cloud untuk seluruh perangkat di LAN sekolah maupun internet).
- **Autentikasi**: Firebase Authentication (Google Sign-In & Email/Password + Reset Password).
- **Penyimpanan**: Firebase Storage (logo sekolah).
- **Keamanan**: Firestore Security Rules (`firestore.rules`), Storage Rules (`storage.rules`), dan modul Cloud Functions (`functions/src/`) berbasis Firebase Admin SDK.

## 2. Panduan Konfigurasi Firebase Console (Langkah demi Langkah)
Proyek Firebase saat ini sudah terhubung ke:
- **Project ID**: `extreme-shoreline-3nm8c`
- **Firestore Database ID**: `ai-studio-a4febaf2-42b4-4e5f-a83f-14984f4467a2`

Untuk mengaktifkan seluruh fitur login Email/Password, Storage, dan Cloud Functions di lingkungan produksi:
1. Buka **Firebase Console** (`https://console.firebase.google.com/project/extreme-shoreline-3nm8c`).
2. **Aktifkan Email/Password Authentication**:
   - Buka menu **Build -> Authentication -> Sign-in method**.
   - Klik **Add new provider -> Email/Password**, aktifkan toggle **Enable**, lalu klik **Save**.
3. **Aktifkan Firebase Storage** (untuk unggah logo sekolah):
   - Buka menu **Build -> Storage -> Get started**, pilih lokasi yang sama, lalu terapkan `storage.rules`.
4. **Upgrade ke Blaze Plan (Opsional jika ingin mendeploy Cloud Functions & Admin SDK)**:
   - Klik tombol **Upgrade** pada pojok kiri bawah Firebase Console atau Google Cloud Console.
   - Setelah upgrade, pasang dependency di folder `functions/` dan jalankan deployment Cloud Functions.

## 3. Prosedur Bootstrap Administrator Pertama (Aman & Sekali Pakai)
1. Buka aplikasi dan klik **Masuk dengan Akun Google** menggunakan email resmi pemilik proyek: `smpnduadarmaraja@gmail.com`.
2. Sistem akan mendeteksi bahwa dokumen `system_bootstrap/status` belum ada dan menampilkan layar **Aktivasi Administrator Pertama**.
3. Isi nama lengkap administrator, lalu klik **Aktifkan & Kunci Sistem**.
4. Sistem secara atomik:
   - Membuat profil `ADMINISTRATOR` aktif pertama,
   - Mengisi data awal `SMP NEGERI 2 DARMARAJA` dan Tahun Pelajaran `2026/2027`,
   - Mengunci dokumen `system_bootstrap/status` secara permanen sehingga tidak dapat diklaim ulang oleh siapa pun.

## 4. Menjalankan Secara Lokal & Emulator Suite
```bash
# Install dependencies frontend
npm install

# Jalankan aplikasi dev di port 3000
npm run dev

# Validasi aturan keamanan Firestore
npx eslint firestore.rules
npx tsx firestore.rules.test.ts

# Menjalankan Firebase Emulator Suite (opsional jika Java JDK terpasang)
firebase emulators:start
```

## 5. Deployment Produksi
```bash
# Build frontend
npm run build

# Deploy aturan keamanan, indeks, hosting, dan cloud functions
firebase deploy --only firestore:rules,firestore:indexes,storage,hosting,functions
```
