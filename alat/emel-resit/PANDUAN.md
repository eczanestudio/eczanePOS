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
