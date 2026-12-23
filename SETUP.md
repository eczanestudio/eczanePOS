# eczanePOS — Panduan Persediaan Firebase

Projek: `eczane-pos-58036` (konfigurasi web sudah dalam `index.html`).

## 1. Firebase Authentication
1. Console → **Authentication → Sign-in method** → aktifkan **Email/Password**.
2. **Authentication → Settings → Authorized domains**: tambah domain hosting anda (cth. `eczanestudio.github.io` atau `eczane-pos-58036.web.app`). `localhost` sudah dibenarkan secara lalai.
3. (Disyorkan) Google Cloud Console → APIs & Services → Credentials → sekat API key kepada domain hosting anda (HTTP referrer).

## 2. Cloud Firestore
1. Console → **Firestore Database → Create database** (mod *production*, lokasi `asia-southeast1` untuk Malaysia).
2. Deploy rules dari repo ini:
   ```bash
   npm i -g firebase-tools && firebase login
   firebase deploy --only firestore:rules --project eczane-pos-58036
   ```
   atau salin kandungan `firestore.rules` ke tab **Rules** dan tekan Publish.
   **Tanpa rules ini, login akan gagal dengan "Akses ditolak".**

## 3. Cipta farmasi (tenant) dan pentadbir pertama
Pentadbir pertama tidak boleh dicipta dari aplikasi (sengaja, supaya tiada pengguna boleh menjadikan diri sendiri admin).

1. **Authentication → Users → Add user**: e-mel + kata laluan pentadbir. Salin **User UID**.
2. **Firestore → Start collection** `tenants`, Document ID cth. `farmasi-01`:
   | field | type | value |
   |---|---|---|
   | name | string | Farmasi Anda Sdn Bhd |
   | status | string | active |
   | createdAt | timestamp | (sekarang) |
3. Collection `users`, **Document ID = UID dari langkah 1** (bukan e-mel):
   | field | type | value |
   |---|---|---|
   | uid | string | (UID yang sama) |
   | email | string | admin@farmasi.my |
   | name | string | Nama Pentadbir |
   | role | string | admin |
   | tenantId | string | farmasi-01 |
   | branchId | string | utama |
   | status | string | active |
   | createdBy | string | console |
   | createdAt | timestamp | (sekarang) |

   `permissions` tidak wajib untuk admin (admin sentiasa ada semua akses).
4. Log masuk ke eczanePOS dengan akaun ini.

## 4. Staf seterusnya (dalam aplikasi)
Backoffice → **Pengguna**:
- **Cipta akaun staf**: mencipta akaun Firebase Auth (e-mel + kata laluan sementara) dan profil `users/{uid}` sekali gus. Staf boleh tukar kata laluan melalui "Lupa kata laluan?".
- **Sediakan profil (UID)**: untuk akaun yang sudah wujud dalam Auth (cth. dicipta di Console). Staf log masuk, salin UID dari skrin *"Profil pengguna belum disediakan"*, dan admin tampal UID itu.

Peranan: `admin` (Pentadbir), `pharmacist` (Ahli farmasi), `supervisor` (Penyelia), `cashier` (Juruwang), `staff` (Staf). Kebenaran modul boleh diubah setiap pengguna (`permissions.{dashboard,pos,products,inventory,purchases,suppliers,expenses,reports}`).

**Had tanpa Cloud Functions (pelan Spark):** carian akaun Auth mengikut e-mel, padam akaun Auth dan set kata laluan orang lain memerlukan Admin SDK. Jika pelan Blaze digunakan kelak, fungsi `provisionUser` boleh ditambah dan butang "Cipta akaun staf" ditukar untuk memanggilnya.

## 5. Struktur data
```
users/{uid}                          profil (doc ID = UID Auth)
tenants/{tenantId}                   name, status (active | suspended)
tenants/{tenantId}/products|batches|sales|customers|shifts|movements|audit|held|settings|suppliers|purchases|expenses/{id}
tenants/{tenantId}/_ops/{k}          penanda idempotensi untuk increment stok
```
Semua data operasi berada di bawah tenant, jadi pengasingan dikuatkuasakan oleh path + rules, bukan oleh `tenantId` yang dihantar oleh frontend. Setiap rekod mempunyai `_m` (masa diubah) dan `_by` (UID pengubah).

Gantung farmasi: tukar `tenants/{id}.status` kepada `suspended` di Console.

## 6. Hosting
Fail `index.html` boleh dihoskan terus (Firebase Hosting / GitHub Pages). Mesti melalui HTTPS (atau `localhost`).
```bash
firebase init hosting   # public dir: .   single-page: No
firebase deploy --only hosting --project eczane-pos-58036
```

## 7. Ujian
Ujian dijalankan dengan Firebase Emulator (Auth + Firestore), bukan projek sebenar. Lihat `TEST_REPORT.md`.
