# eczanePOS — Laporan Ujian (Fasa 5)

Tarikh: 2026-12-23. Persekitaran: **Firebase Emulator** (Auth + Firestore, projek `demo-ecz`) + Chromium (Playwright). SDK Firebase 10.14.1 yang sama dengan CDN.
**Belum diuji pada projek sebenar `eczane-pos-58036`.** Rules belum di-deploy ke sana.

## A. Firestore Security Rules — 58/58 lulus (`tests/rules.test.mjs`)
| Senario (rujukan master prompt) | Keputusan |
|---|---|
| 8. Akses tanpa authentication: baca/tulis data tenant & users | Ditolak ✔ |
| 9. Tenant A cuba baca/tulis data, profil dan dokumen tenant B | Ditolak ✔ |
| 10. Juruwang cuba fungsi admin (provision, tetapan, audit, harga, kos batch) | Ditolak ✔ |
| Pengguna ubah role / tenantId / permissions sendiri | Ditolak ✔ (tukar nama sendiri dibenarkan) |
| Pengguna tanpa profil cipta profil admin sendiri | Ditolak ✔ |
| Admin provision ke tenant lain / rampas profil tenant lain | Ditolak ✔ |
| Akaun disabled, tenant digantung, tenant tidak wujud | Data disekat ✔ |
| Jualan: tidak boleh ubah jumlah atau padam; refund dibenarkan | ✔ |
| Audit & pergerakan stok tidak boleh diubah | ✔ |
| Kebenaran granular (`permissions.reports`, `expenses:false`) | ✔ |
| Increment stok berulang (penanda `_ops` sama) | Ditolak, tiada potongan berganda ✔ |

## B. Hujung-ke-hujung dalam browser — 21/21 lulus (`tests/e2e.mjs`)
| # | Ujian | Keputusan |
|---|---|---|
| 1 | Login profil lengkap → Dashboard | Lulus |
| 2 | Login tanpa profil → skrin "Profil pengguna belum disediakan" + UID | Lulus |
| 3 | Login akaun disabled → "Akaun tidak aktif" | Lulus |
| 4 | Login tenant tidak sah → "Farmasi tidak sah" | Lulus |
| — | Profil tidak lengkap → senarai ruangan hilang | Lulus |
| 5 | Kata laluan salah → "E-mel atau kata laluan salah." | Lulus |
| — | Lupa kata laluan → mesej generik | Lulus |
| 6 | Log keluar | Lulus |
| 7 | Refresh browser kekal log masuk | Lulus |
| — | Admin cipta akaun staf (Auth + profil) dan staf itu boleh log masuk | Lulus |
| — | Admin sediakan profil dengan UID | Lulus |
| 10 | Juruwang tiada Backoffice / Pengguna | Lulus |
| 13–15 | Jualan POS, FEFO pilih batch paling awal luput, stok ditolak di Firestore | Lulus |
| 16 | Resit dijana dengan no. resit unik | Lulus (lihat nota) |
| 11–12 | Jualan semasa luar talian → masuk outbox, tidak ke pelayan; selepas online diselaras | Lulus |
| — | Sync semula tidak menggandakan transaksi atau stok | Lulus |
| — | Refund dengan kelulusan kata laluan admin (salah → ditolak, betul → direkod) | Lulus |
| — | Admin nyahaktif juruwang → juruwang dilog keluar serta-merta | Lulus |
| — | Paparan telefon (390px) login & dashboard; tambah perbelanjaan | Lulus |

Tangkapan skrin: `docs/screenshots/`.

## C. Belum diuji / had diketahui
- **Cetakan fizikal 80mm**: hanya HTML resit dan CSS `@page 80mm` disemak; tiada pencetak sebenar.
- **Projek Firebase sebenar**: perlu deploy rules dan cipta tenant + admin pertama (SETUP.md).
- Kelulusan (diskaun melebihi had, refund, tunai keluar, ubat B/C) **memerlukan internet**, kerana kata laluan pelulus disahkan oleh Firebase Auth. PIN tempatan lama telah dibuang kerana hash PIN 4–6 digit mudah dipecahkan jika disimpan di awan.
- Juruwang yang meluluskan refund: kelulusan disemak di frontend; rules hanya mengehadkan medan yang berubah (`refunds`). Pengesahan pelulus di pelayan memerlukan Cloud Functions.
- Medan kos dalam `products`/`batches` boleh dibaca semua ahli tenant (Firestore tidak boleh sembunyi medan). Jika perlu, kos dipindah ke koleksi berasingan.
- No. PO masih guna kaunter dalam `settings` (boleh bertindih jika dua peranti mencipta PO serentak luar talian). No. resit sudah unik setiap peranti.
- Setiap sesi memuat turun semua dokumen tenant (cache memori). Untuk data besar (> beberapa puluh ribu jualan), had tarikh pada langganan `sales`/`movements`/`audit` perlu ditambah.
- Rekod outbox pengguna A yang belum dihantar akan dihantar oleh pengguna seterusnya di peranti sama; jika kebenaran pengguna itu lebih rendah, rekod ditandakan "ditolak" dan dipaparkan dalam panel Sync.
- Data versi lama (IndexedDB `eczanepos`, tanpa Firebase) tidak dipindah automatik: buka versi lama → Backup, kemudian Tetapan → Pulihkan backup dalam versi baharu.

## D. Konfigurasi Firebase yang masih diperlukan
1. Aktifkan Email/Password. 2. Cipta Firestore (`asia-southeast1`). 3. Deploy `firestore.rules`.
4. Cipta `tenants/{id}` dan `users/{uid}` pentadbir pertama. 5. Tambah domain hosting dalam Authorized domains.
