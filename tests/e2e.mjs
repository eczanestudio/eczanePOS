import { createRequire } from 'node:module'; const { chromium } = createRequire(process.env.PLAYWRIGHT_DIR || import.meta.url)('playwright');
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, setDoc, getDoc, getDocs, collection } from 'firebase/firestore';
const SH = process.argv[2] || 'shots';
const env = await initializeTestEnvironment({ projectId: 'demo-ecz', firestore: { rules: readFileSync('../firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 } });
await env.clearFirestore();
await fetch('http://127.0.0.1:9099/emulator/v1/projects/demo-ecz/accounts', { method: 'DELETE' });
const signUp = async (email, pw = 'Rahsia123!') => (await (await fetch('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=x', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email, password: pw, returnSecureToken: true }) })).json()).localId;
const U = {};
for (const k of ['admin', 'kasir', 'tiada', 'off', 'tenantx', 'taklengkap']) U[k] = await signUp(k + '@farmasi.my');
const tambahHari = n => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
await env.withSecurityRulesDisabled(async c => {
  const d = c.firestore(), P = (uid, role, ex = {}) => setDoc(doc(d, 'users', uid), { uid, email: Object.keys(U).find(k => U[k] === uid) + '@farmasi.my', name: ex.name || role, role, tenantId: 'A', branchId: 'utama', status: 'active', createdBy: 'console', ...ex });
  await setDoc(doc(d, 'tenants/A'), { name: 'Farmasi Ujian Sdn Bhd', status: 'active' });
  await P(U.admin, 'admin', { name: 'Puan Admin' }); await P(U.kasir, 'cashier', { name: 'Ali Juruwang' });
  await P(U.off, 'cashier', { status: 'disabled' }); await P(U.tenantx, 'admin', { tenantId: 'TIADA' });
  await setDoc(doc(d, 'users', U.taklengkap), { uid: U.taklengkap, email: 'taklengkap@farmasi.my', name: 'X' });
  const T = (c2, id, x) => setDoc(doc(d, 'tenants/A', c2, id), { id, ...x });
  await T('products', 'p1', { name: 'Paracetamol', strength: '500mg, 10 biji', category: 'Ubat', cls: 'OTC', ingredients: ['Paracetamol'], allergy: [], price: 450, cost: 260, unit: 'papan', min: 5, barcode: '9551234567890', mal: '', active: true });
  await T('products', 'p2', { name: 'Vitamin C', strength: '1000mg', category: 'Suplemen', cls: 'OTC', ingredients: ['Ascorbic acid'], allergy: [], price: 3290, cost: 2100, unit: 'botol', min: 3, barcode: '9550000000002', mal: '', active: true });
  await T('batches', 'b_lewat', { productId: 'p1', no: 'LEWAT', expiry: tambahHari(400), qty: 50, cost: 260 });
  await T('batches', 'b_awal', { productId: 'p1', no: 'AWAL', expiry: tambahHari(40), qty: 3, cost: 260 });
  await T('batches', 'b_vc', { productId: 'p2', no: 'VC1', expiry: tambahHari(200), qty: 10, cost: 2100 });
});
const fsData = async path => { let r; await env.withSecurityRulesDisabled(async c => { const s = await getDoc(doc(c.firestore(), path)); r = s.exists() ? s.data() : null; }); return r; };
const fsList = async path => { let r; await env.withSecurityRulesDisabled(async c => { r = (await getDocs(collection(c.firestore(), path))).docs.map(x => x.data()); }); return r; };

let html = readFileSync('../index.html', 'utf8');
html = html.replace("projectId: 'eczane-pos-58036'", "projectId: 'demo-ecz'")
  .replace("import { initializeApp }", "import { connectAuthEmulator } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js';\nimport { connectFirestoreEmulator } from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';\nimport { initializeApp }")
  .replace("ignoreUndefinedProperties: true });", "ignoreUndefinedProperties: true });\nconnectAuthEmulator(auth, 'http://localhost:9099', { disableWarnings: true }); connectFirestoreEmulator(fs, 'localhost', 8080);")
  .replace("const auth2 = () => auth2_ ??= initializeAuth(initializeApp(firebaseConfig, 'kedua'), { persistence: inMemoryPersistence });", "const auth2 = () => { if (!auth2_) { auth2_ = initializeAuth(initializeApp(firebaseConfig, 'kedua'), { persistence: inMemoryPersistence }); connectAuthEmulator(auth2_, 'http://localhost:9099', { disableWarnings: true }); } return auth2_; };");
if (!html.includes('connectFirestoreEmulator(fs')) throw Error('patch gagal');

import { writeFileSync } from 'node:fs'; writeFileSync('www/index.html', html);
const browser = await chromium.launch();
const hasil = []; let gagal = 0;
async function T(nama, f) { try { await f(); hasil.push('LULUS  ' + nama); console.log('LULUS  ' + nama); } catch (e) { gagal++; const pg = globalThis.PG; let x = ''; try { x = await pg.evaluate(() => [...document.querySelectorAll('dialog .ralat, #toast')].map(e => e.textContent).join(' | ') + ' || DIALOG: ' + [...document.querySelectorAll('dialog h2')].map(e => e.textContent).join(',')); await pg.screenshot({ path: SH + '/gagal-' + gagal + '.png' }); } catch {} console.log('GAGAL  ' + nama + ' :: ' + String(e.message).slice(0,200) + ' ## ' + x); hasil.push('GAGAL  ' + nama + ' :: ' + String(e.message).split('\n')[0]); } }
const ralatKonsol = [];
async function konteks(opts = {}) {
  const ctx = await browser.newContext({ deviceScaleFactor: 2, viewport: { width: 1360, height: 860 }, ...opts });
  await ctx.route(/gstatic|googleapis/, r => {
    const u = r.request().url();
    const m = u.match(/gstatic\.com\/firebasejs\/10\.14\.1\/(firebase-[a-z-]+\.js)/);
    if (m) return r.fulfill({ contentType: 'text/javascript', body: readFileSync('node_modules/firebase/' + m[1]) });
    if (/fonts\.(googleapis|gstatic)/.test(u)) return r.fulfill({ status: 200, contentType: 'text/css', body: '' });
    return r.continue();
  });
  const page = await ctx.newPage(); globalThis.PG = page;
  page.on('pageerror', e => ralatKonsol.push('pageerror: ' + e.message));
  return { ctx, page };
}
const masuk = async (page, email, pw = 'Rahsia123!') => { await page.fill('input[name=email]', email); await page.fill('input[name=pw]', pw); await page.click('#bm'); };
const tunggu = (page, teks) => page.getByText(teks).first().waitFor({ timeout: 15000 });

let { ctx, page } = await konteks();
await page.goto('http://localhost:5555/'); await tunggu(page, 'Selamat kembali');
await page.screenshot({ path: SH + '/01-login.png' });
await T('5. Kata laluan salah: mesej jelas', async () => { await masuk(page, 'admin@farmasi.my', 'salah123'); await tunggu(page, 'E-mel atau kata laluan salah.'); });
await T('Lupa kata laluan: mesej generik', async () => { await page.fill('input[name=email]', 'admin@farmasi.my'); await page.click('#lupa'); await tunggu(page, 'Jika e-mel ini berdaftar'); });
await T('2. Tiada profil: skrin + UID dipaparkan', async () => { await masuk(page, 'tiada@farmasi.my'); await tunggu(page, 'Profil pengguna belum disediakan'); if (!(await page.textContent('#uidteks')).includes(U.tiada)) throw Error('UID tiada'); await page.screenshot({ path: SH + '/02-tiada-profil.png' }); await page.click('#keluarpagar'); await tunggu(page, 'Selamat kembali'); });
await T('3. Akaun disabled disekat', async () => { await masuk(page, 'off@farmasi.my'); await tunggu(page, 'Akaun tidak aktif'); await page.click('#keluarpagar'); await tunggu(page, 'Selamat kembali'); });
await T('4. Tenant tidak sah disekat', async () => { await masuk(page, 'tenantx@farmasi.my'); await tunggu(page, 'Farmasi tidak sah'); await page.click('#keluarpagar'); await tunggu(page, 'Selamat kembali'); });
await T('Profil tidak lengkap: ruangan hilang disenaraikan', async () => { await masuk(page, 'taklengkap@farmasi.my'); await tunggu(page, 'Profil pengguna tidak lengkap'); const t = await page.textContent('.nota'); if (!/role/.test(t) || !/tenantId/.test(t) || !/status/.test(t)) throw Error(t); await page.click('#keluarpagar'); await tunggu(page, 'Selamat kembali'); });
await T('1. Login profil lengkap → dashboard', async () => { await masuk(page, 'admin@farmasi.my'); await page.locator('h1', { hasText: 'Dashboard' }).waitFor({ timeout: 15000 }); await page.getByText('Dalam talian, semua diselaras').waitFor({ timeout: 15000 }); await page.screenshot({ path: SH + '/03-dashboard.png' }); });
await T('7. Refresh browser kekal log masuk', async () => { await page.reload(); await page.locator('h1', { hasText: 'Dashboard' }).waitFor({ timeout: 15000 }); });
await T('Admin cipta akaun juruwang baharu (provision)', async () => {
  await page.click('[data-a=ruang][data-id=dashboard]').catch(() => { }); await page.click('[data-a=pergi][data-id=pengguna]');
  await page.click('[data-a=borangPengguna]:not([data-id])');
  const f = page.locator('dialog form');
  await f.locator('[name=name]').fill('Siti Staf Baru'); await f.locator('[name=email]').fill('siti@farmasi.my'); await f.locator('[name=pw]').fill('Sementara1');
  await f.locator('[name=role]').selectOption('staff'); await page.screenshot({ path: SH + '/04-cipta-pengguna.png' });
  await f.locator('footer .utama').click(); await tunggu(page, 'Profil pengguna disimpan.');
  await page.getByRole('cell', { name: /Siti Staf Baru/ }).waitFor({ timeout: 10000 });
});
await T('Admin sediakan profil dengan UID (akaun sedia ada)', async () => {
  await page.click('[data-a=sediaUID]'); const f = page.locator('dialog form');
  await f.locator('[name=uid]').fill(U.tiada); await f.locator('[name=name]').fill('Tiada Kini Ada'); await f.locator('[name=email]').fill('tiada@farmasi.my');
  await f.locator('[name=role]').selectOption('supervisor'); await f.locator('footer .utama').click();
  let p; for (let i = 0; i < 40 && !p; i++) { p = await fsData('users/' + U.tiada); if (!p) await page.waitForTimeout(250); } if (p?.role !== 'supervisor' || p.tenantId !== 'A' || p.createdBy !== U.admin) throw Error(JSON.stringify(p));
});
await T('6. Log keluar', async () => { await page.click('[data-a=keluar]'); await tunggu(page, 'Selamat kembali'); });
await T('Pengguna baharu (dicipta admin) boleh log masuk', async () => { await masuk(page, 'siti@farmasi.my', 'Sementara1'); await page.locator('#cari').waitFor({ timeout: 15000 }); await page.click('[data-a=keluar]'); await tunggu(page, 'Selamat kembali'); });
await T('10. Juruwang: tiada Backoffice/Pengguna', async () => {
  await masuk(page, 'kasir@farmasi.my'); await page.locator('#cari').waitFor({ timeout: 15000 });
  if (await page.locator('[data-a=ruang]').count()) throw Error('Ada butang Backoffice');
  if (await page.locator('[data-id=pengguna]').count()) throw Error('Ada menu Pengguna');
});
let noJual;
await T('13–15. Jualan POS + FEFO + tolak stok di Firestore', async () => {
  await page.getByText('Dalam talian, semua diselaras').waitFor({ timeout: 15000 });
  await page.fill('#cari', '9551234567890'); await page.press('#cari', 'Enter'); await page.fill('#cari', '9551234567890'); await page.press('#cari', 'Enter');
  await page.screenshot({ path: SH + '/05-pos.png' });
  await page.keyboard.press('F9');
  const bs = page.locator('dialog form'); await bs.locator('[name=float]').fill('100.00'); await bs.locator('footer .utama').click(); // buka syif
  const by = page.locator('dialog form', { hasText: 'Terima bayaran' }); await by.waitFor();
  await page.screenshot({ path: SH + '/06-bayaran.png' });
  await by.locator('footer .utama').click();
  await page.locator('dialog h2', { hasText: 'Jualan selesai' }).waitFor();
  await page.waitForFunction(() => document.querySelector('dialog .resit, dialog [class*=resit]') || document.querySelector('#cetak')?.innerHTML, null, { timeout: 8000 }).catch(() => { });
  await page.screenshot({ path: SH + '/07-resit.png' });
  for (let i = 0; i < 40; i++) { const s = await fsList('tenants/A/sales'); if (s.length) { noJual = s[0]; break; } await new Promise(r => setTimeout(r, 250)); }
  if (!noJual) throw Error('jualan tiada di Firestore');
  const al = noJual.items[0].allocs; if (al[0].batchNo !== 'AWAL') throw Error('FEFO salah: ' + al[0].batchNo);
  for (let i = 0; i < 20; i++) { const b = await fsData('tenants/A/batches/b_awal'); if (b.qty === 1) return; await new Promise(r => setTimeout(r, 250)); }
  throw Error('qty AWAL bukan 1: ' + (await fsData('tenants/A/batches/b_awal')).qty);
});
await T('16. Resit 80mm dijana (nombor resit unik)', async () => { const r = await page.evaluate(() => [...document.querySelectorAll('.resit')].map(x => x.textContent).join('|')); if (!r.includes(noJual.no) || !/^R\d{6}-[0-9A-F]{6}$/.test(noJual.no)) throw Error('resit: ' + noJual.no); await page.keyboard.press('Escape'); });
await T('11–12. Luar talian: jualan disimpan, kemudian diselaras', async () => {
  await page.locator('dialog').evaluateAll(ds => ds.forEach(d => d.close()));
  await ctx.setOffline(true); await page.waitForTimeout(500);
  await page.getByText(/Luar talian/).first().waitFor({ timeout: 5000 });
  await page.fill('#cari', '9550000000002'); await page.press('#cari', 'Enter');
  await page.keyboard.press('F9'); const by = page.locator('dialog form', { hasText: 'Terima bayaran' }); await by.waitFor();
  await by.locator('input[value=duitnow]').check({ force: true }); await by.locator('footer .utama').click();
  await page.waitForTimeout(800); await page.locator('dialog').evaluateAll(ds => ds.forEach(d => d.close()));
  const st = await page.textContent('#segerak'); if (!/belum diselaras/.test(st)) throw Error('status: ' + st);
  await page.screenshot({ path: SH + '/08-luar-talian.png' });
  const n0 = (await fsList('tenants/A/sales')).length; if (n0 !== 1) throw Error('jualan offline sudah ke pelayan?? ' + n0);
  await ctx.setOffline(false); await page.evaluate(() => dispatchEvent(new Event('online')));
  for (let i = 0; i < 60; i++) { if ((await fsList('tenants/A/sales')).length === 2) break; await page.waitForTimeout(250); }
  const s = await fsList('tenants/A/sales'); if (s.length !== 2) throw Error('tidak diselaras: ' + s.length);
  const vc = await fsData('tenants/A/batches/b_vc'); if (vc.qty !== 9) throw Error('qty VC ' + vc.qty);
  await page.getByText('Dalam talian, semua diselaras').waitFor({ timeout: 10000 });
});
await T('Tiada transaksi berganda selepas sync semula', async () => { await page.evaluate(() => dispatchEvent(new Event('online'))); await page.waitForTimeout(1500); const s = await fsList('tenants/A/sales'); const vc = await fsData('tenants/A/batches/b_vc'); if (s.length !== 2 || vc.qty !== 9) throw Error(s.length + '/' + vc.qty); });
await T('Kelulusan refund oleh admin (kata laluan pelulus)', async () => {
  await page.click('[data-a=pergi][data-id=transaksi]'); await page.locator('[data-a=lihatJualan]').first().click();
  await page.locator('dialog [data-refund]').click();
  const f = page.locator('dialog form', { hasText: 'Sebab refund' }); await f.waitFor();
  await f.locator('[name=q0]').fill('1'); await f.locator('[name=sebab]').fill('Pelanggan pulangkan'); await f.locator('footer .utama').click();
  const k = page.locator('dialog form', { hasText: 'Kata laluan pelulus' }); await k.waitFor();
  await page.screenshot({ path: SH + '/11-kelulusan.png' });
  await k.locator('[name=pelulus]').selectOption({ label: 'Puan Admin (Pentadbir)' });
  await k.locator('[name=pin]').fill('salah'); await k.locator('footer .utama').click();
  await k.getByText('Kata laluan pelulus salah.').waitFor({ timeout: 10000 });
  await k.locator('[name=pin]').fill('Rahsia123!'); await k.locator('footer .utama').click();
  for (let i = 0; i < 40; i++) { const s = (await fsList('tenants/A/sales')).find(x => x.refunds?.length); if (s) { if (s.refunds[0].approvedBy !== 'Puan Admin') throw Error('pelulus ' + s.refunds[0].approvedBy); return; } await page.waitForTimeout(250); }
  throw Error('refund tiada di Firestore');
});
await T('Admin nyahaktif juruwang → juruwang dilog keluar serta-merta', async () => {
  await env.withSecurityRulesDisabled(async c => setDoc(doc(c.firestore(), 'users', U.kasir), { status: 'disabled' }, { merge: true }));
  await tunggu(page, 'Selamat kembali');
});
await ctx.close();
// Mudah alih
({ ctx, page } = await konteks({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
await page.goto('http://localhost:5555/'); await tunggu(page, 'Selamat kembali'); await page.screenshot({ path: SH + '/09-login-telefon.png' });
await T('Responsif: login & dashboard telefon', async () => { await masuk(page, 'admin@farmasi.my'); await page.locator('h1', { hasText: 'Dashboard' }).waitFor({ timeout: 15000 }); await page.screenshot({ path: SH + '/10-dashboard-telefon.png' }); });
await T('Perbelanjaan: tambah & masuk Firestore', async () => {
  await page.click('[data-a=menu]'); await page.click('[data-a=pergi][data-id=belanja]');
  await page.click('[data-a=borangBelanja]'); const f = page.locator('dialog form'); await f.locator('[name=amount]').fill('350.00'); await f.locator('[name=note]').fill('Bil elektrik'); await f.locator('[name=category]').selectOption('utiliti'); await f.locator('footer .utama').click();
  for (let i = 0; i < 40; i++) { if ((await fsList('tenants/A/expenses')).length) return; await page.waitForTimeout(250); } throw Error('tiada');
});
await ctx.close(); await browser.close(); await env.cleanup();
 console.log(`\n${hasil.length - gagal}/${hasil.length} lulus`); if (ralatKonsol.length) console.log('Ralat halaman:\n' + ralatKonsol.join('\n'));
process.exit(0);
