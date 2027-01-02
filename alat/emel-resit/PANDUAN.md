# E-mel resit (Brevo + Cloudflare Worker)

eczanePOS tidak menyimpan kunci Brevo. Kunci itu disimpan sebagai Secret dalam Cloudflare Worker.
Aliran: eczanePOS → Worker (semak log masuk Firebase kedai) → Brevo → peti masuk pelanggan.

## 1. Brevo
1. Daftar akaun di brevo.com (pelan percuma).
2. **Senders, Domains & Dedicated IPs → Senders → Add a sender**: masukkan e-mel kedai. Klik pautan pengesahan dalam e-mel itu.
3. **SMTP & API → API Keys → Generate a new API key**. Salin kunci. Jangan hantar kunci ini kepada sesiapa dan jangan letak dalam app.

## 2. Cloudflare Worker
1. Daftar di cloudflare.com (pelan percuma). Pergi ke **Workers & Pages → Create → Create Worker**. Beri nama, contoh `resit-kedai`, kemudian **Deploy**.
2. **Edit code**: padam kod contoh, tampal seluruh kandungan `worker.js`, kemudian **Deploy**.
3. **Settings → Variables and Secrets → Add**:
   - `BREVO_KEY` jenis **Secret**: kunci API Brevo.
   - `SENDER_EMAIL`: e-mel pengirim yang disahkan di Brevo.
   - `SENDER_NAME`: nama kedai.
   - `FIREBASE_PROJECT`: projectId Firebase (lihat Tetapan → Sync awan dalam eczanePOS).
   - `ALLOWED_ORIGIN`: `https://eczanestudio.github.io`
   - `ALLOWED_EMAIL` (pilihan, disyorkan): e-mel akaun kedai yang digunakan untuk log masuk Sync awan.
4. Salin alamat Worker, contoh `https://resit-kedai.nama-anda.workers.dev`. Buka alamat itu dalam pelayar: jika betul, ia memaparkan `"ok":true`. Jika ada `"kurang"`, pemboleh ubah itu belum dimasukkan atau belum di-Deploy.

## 3. eczanePOS
1. **Tetapan → Kedai & resit → URL pelayan e-mel resit**: tampal alamat Worker. Simpan.
2. Ubah tajuk dan isi e-mel jika perlu. Kod yang boleh digunakan: `{kedai} {no} {jumlah} {tarikh} {nama}`.
3. Buka mana-mana resit → **✉ E-mel**. Hantar ke e-mel anda sendiri dahulu untuk uji.

## Nota
- E-mel dari alamat @gmail.com melalui Brevo mungkin masuk folder spam. Domain sendiri yang disahkan di Brevo lebih dipercayai.
- Sync awan mesti log masuk pada peranti yang menghantar e-mel; Worker menolak permintaan tanpa token log masuk yang sah.

## 4. Pautan PDF dalam WhatsApp (Cloudflare R2)
Butang WhatsApp dalam resit akan menyertakan pautan PDF jika langkah ini dibuat. Tanpanya, WhatsApp menghantar teks sahaja seperti biasa.
1. Cloudflare → **R2 Object Storage** → aktifkan R2 (Cloudflare mungkin meminta kad walaupun untuk kuota percuma) → **Create bucket**, nama `resit-eczane`.
2. Dalam bucket itu → **Settings → Object lifecycle rules → Add rule**: padam objek selepas **30 hari** (awalan `r/`).
3. Worker `resit-eczane` → **Settings → Bindings → Add → R2 bucket**: nama pemboleh ubah **`RESIT`**, pilih bucket `resit-eczane`. **Deploy**.
4. Tampal semula `worker.js` versi terkini dan **Deploy**. Buka alamat Worker: mesti ada `"r2":true`.
5. (Pilihan) Pemboleh ubah `HARI_SIMPAN`: berapa hari pautan aktif (lalai 30). Samakan dengan peraturan lifecycle.

Privasi: setiap pautan menggunakan kod rawak 32 aksara yang tidak boleh diteka, tidak diindeks enjin carian, dan tamat tempoh secara automatik. Sesiapa yang ada pautan itu boleh membuka resit, jadi hantar hanya kepada pelanggan berkenaan.
