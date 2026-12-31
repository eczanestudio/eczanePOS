/* eczanePOS: mod luar talian.
   - Halaman (index.html): rangkaian dahulu, simpanan jika luar talian atau lambat (>4 s).
   - Pustaka Firebase (www.gstatic.com, berversi): simpanan dahulu.
   Data kedai tidak disimpan di sini; ia kekal dalam IndexedDB dan Firestore. */
const VERSI = 'ecz-v6';
const HALAMAN = './index.html', PAPARAN = './paparan.html';
const FB = ['app', 'auth', 'firestore'].map(n => `https://www.gstatic.com/firebasejs/10.12.2/firebase-${n}.js`);

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSI);
    await c.add(new Request(HALAMAN, { cache: 'reload' }));
    await c.add(new Request(PAPARAN, { cache: 'reload' })).catch(() => {});
    await Promise.all(FB.map(u => c.add(u).catch(() => {})));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSI) await caches.delete(k);
    await self.clients.claim();
  })());
});

const tamat = (p, ms) => Promise.race([p, new Promise((_, x) => setTimeout(() => x(Error('lambat')), ms))]);

self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET') return;
  // Halaman sistem (termasuk ?paparan=pelanggan)
  if (r.mode === 'navigate' || (u.origin === location.origin && /\/(index\.html|paparan\.html)?$/.test(u.pathname))) {
    // Skrin pelanggan ringan (paparan.html) disimpan berasingan daripada aplikasi utama
    const KUNCI = u.pathname.endsWith('/paparan.html') ? PAPARAN : HALAMAN;
    e.respondWith((async () => {
      const c = await caches.open(VERSI);
      const segar = fetch(r.mode === 'navigate' ? new Request(u.origin + u.pathname, { cache: 'no-cache' }) : r).then(res => {
        if (res.ok && res.type === 'basic') c.put(KUNCI, res.clone());
        return res;
      });
      try { return await tamat(segar, 4000); }
      catch { const s = await c.match(KUNCI); if (s) { segar.catch(() => {}); return s; } return segar; }
    })());
    return;
  }
  // Pustaka dalam repo (pengimbas barcode)
  if (u.origin === location.origin && u.pathname.includes('/vendor/')) {
    e.respondWith((async () => { const c = await caches.open(VERSI), s = await c.match(r); if (s) return s; const res = await fetch(r); if (res.ok) c.put(r, res.clone()); return res; })());
    return;
  }
  // Pustaka Firebase berversi
  if (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/')) {
    e.respondWith((async () => {
      const c = await caches.open(VERSI), s = await c.match(r.url);
      if (s) return s;
      const res = await fetch(r); if (res.ok) c.put(r.url, res.clone()); return res;
    })());
  }
});
