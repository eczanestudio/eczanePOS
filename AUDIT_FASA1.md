# eczanePOS — Laporan Audit Fasa 1

Tarikh: 2026-12-23 · Fail diaudit: `index.html` (1,373 baris, commit `961d118`)

## 1. Penemuan kritikal

**Kod dalam repositori ini tidak menggunakan Firebase langsung.**

- Tiada Firebase SDK, tiada `firebaseConfig`, tiada `signInWithEmailAndPassword`, tiada `getDoc(doc(db, 'users', uid))`.
- Mesej ralat *"Profil pengguna tidak dijumpai. Minta admin sediakan users/{uid}"* **tidak wujud** dalam kod ini.
- Hanya ada satu cawangan (branch) dan dua commit, kedua-duanya prototaip luar talian.

Maksudnya, ralat login yang dilaporkan datang daripada **versi lain** sistem (mungkin fail tempatan atau versi yang sudah di-deploy tetapi belum di-push ke GitHub). Punca sebenar ralat itu tidak boleh disahkan daripada repositori ini.

## 2. Seni bina semasa

| Aspek | Keadaan sekarang |
|---|---|
| Storan | IndexedDB sahaja (`eczanepos` v2), 12 object store |
| Penyelarasan antara tab | `BroadcastChannel` |
| Login | Pilih nama staf + PIN 4–6 digit (SHA-256 + garam), sekatan 30 saat selepas 5 cubaan salah |
| Peranan | `staf`, `manager`, `owner` + bendera `pharmacist` |
| Kawalan akses | Jadual `AKSES` di frontend sahaja |
| Multi-tenant | Tiada. Satu kedai per browser (`settings/kedai`) |
| Data awal | `benih()` mencipta data contoh dengan PIN demo |
| Tema | Hijau botol/teal (`--botol #0d4a45`, `--teal #0f766e`) |
| Escape HTML | Templat `h\`\`` meng-escape semua nilai (baik, elak XSS) |
| Wang | Disimpan sebagai sen (integer) — betul |

Jadual IndexedDB: `products, batches, sales, customers, users, shifts, movements, audit, held, settings, suppliers, purchases`.

## 3. Fungsi yang sudah tersedia dan berfungsi

- **POS**: carian/barcode, kategori, troli, diskaun dengan had dan kelulusan, pembundaran 5 sen tunai, kaedah Tunai/Kad/DuitNow QR/E-wallet, tahan & sambung bil, resit (cetak), refund separa/penuh dan batal jualan dengan PIN pelulus.
- **Semakan klinikal**: amaran alahan pelanggan vs bahan aktif; ubat Racun B/C perlu ahli farmasi.
- **Inventori**: batch + tarikh luput, **FEFO** (`agih()`), pelarasan/pelupusan stok, rekod pergerakan stok, amaran stok rendah dan luput.
- **Belian**: PO, hantar, terima barang (GRN) dengan batch/luput, bayaran pembekal, terma kredit.
- **Pembekal, pelanggan, syif & tunai** (float, cash in/out, tutup syif, perbezaan kiraan).
- **Dashboard, laporan** (jualan, kos, untung, kaedah bayaran, produk, staf), eksport CSV.
- **Pengguna, log audit, tetapan kedai, backup/pulih JSON, reset**.

## 4. Jurang berbanding master prompt

| Keperluan | Status |
|---|---|
| Firebase Auth Email/Password | Tiada |
| Firestore + `users/{uid}` | Tiada |
| Multi-tenant + Security Rules | Tiada |
| Sync queue offline → Firestore | Tiada (sistem 100% tempatan) |
| Kaedah Debit/Credit/Bank Transfer berasingan | Sebahagian (hanya "Kad", "E-wallet") |
| Modul perbelanjaan (expenses) | Tiada |
| Peranan Pharmacist/Supervisor/Cashier | Sebahagian (staf/manager/owner + bendera farmasi) |
| Permission granular per modul | Sebahagian (ikut peranan, bukan per pengguna) |
| Tema #004593 + Inter | Belum |
| Login page email/password premium | Belum |

## 5. Risiko keselamatan semasa

1. Semua data, termasuk hash PIN, berada dalam browser. Sesiapa yang ada akses ke komputer boleh baca/ubah IndexedDB.
2. Kawalan peranan hanya di frontend.
3. PIN demo dipaparkan pada skrin login apabila `demo: true`.
4. Tiada salinan data di pelayan; kehilangan data browser = kehilangan data kedai (ada backup JSON manual sahaja).

## 6. Maklumat diperlukan sebelum Fasa 2

1. **`firebaseConfig`** projek Firebase (apiKey, authDomain, projectId, dll.). Ini bukan rahsia, selamat diletak dalam HTML.
2. **Versi HTML yang memaparkan ralat `users/{uid}`**, jika mahu struktur Firestore sedia ada dikekalkan. Jika tiada, saya akan guna struktur cadangan master prompt.
3. Sama ada **Cloud Functions (pelan Blaze)** boleh digunakan. Tanpanya, admin tidak boleh mencipta akaun Firebase Auth untuk staf lain dari browser secara selamat; alternatifnya staf daftar sendiri dan admin hanya provision profil `users/{uid}`.

## 7. Cadangan pelan Fasa 2–5

- Tambah lapisan Firebase **di belakang objek `DB`** sedia ada (kod sudah direka untuk "ganti objek DB sahaja"), supaya semua modul dikekalkan.
- IndexedDB kekal sebagai cache luar talian + barisan sync dengan UUID (elak transaksi berganda).
- Login Email/Password → baca `users/{uid}` → semak `status`, `tenantId`, `tenants/{tenantId}` → bezakan `not-found`, `permission-denied`, `unavailable`.
- PIN tempatan dikekalkan untuk kelulusan pantas di kaunter.
- `firestore.rules` dengan pengasingan tenant dan pengguna tidak boleh ubah `role`/`tenantId` sendiri.
- Tema #004593 menerusi pemboleh ubah CSS sedia ada (perubahan menyeluruh dan selamat).
