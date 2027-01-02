/* eczanePOS: Cloudflare Worker untuk menghantar resit melalui Brevo.
 * Kunci Brevo TIDAK berada dalam app. Simpan sebagai Secret di Cloudflare:
 *   BREVO_KEY        (Secret)   kunci API Brevo
 *   SENDER_EMAIL     (Variable) alamat pengirim yang disahkan di Brevo
 *   SENDER_NAME      (Variable) nama pengirim, contoh: Farmasi Contoh
 *   FIREBASE_PROJECT (Variable) projectId Firebase kedai
 *   ALLOWED_ORIGIN   (Variable) contoh: https://eczanestudio.github.io
 *   ALLOWED_EMAIL    (Variable, pilihan) hanya akaun kedai ini boleh hantar
 *   RESIT            (R2 bucket binding, pilihan) storan PDF untuk pautan WhatsApp
 *   HARI_SIMPAN      (Variable, pilihan) berapa hari pautan PDF aktif, lalai 30
 * Setiap permintaan mesti membawa token log masuk Firebase kedai (Authorization: Bearer ...). */
const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let jwks = null, jwksAt = 0;
const b64u = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
const jsonU = s => JSON.parse(new TextDecoder().decode(b64u(s)));

export async function sahToken(tok, env, ambil = fetch) {
  const [h, p, sig] = String(tok || '').split('.'); if (!sig) throw Error('Token tiada');
  const H = jsonU(h), P = jsonU(p), now = Math.floor(Date.now() / 1000);
  if (H.alg !== 'RS256') throw Error('Algoritma token tidak sah');
  if (P.aud !== env.FIREBASE_PROJECT || P.iss !== 'https://securetoken.google.com/' + env.FIREBASE_PROJECT) throw Error('Token bukan untuk projek ini');
  if (!(P.exp > now) || !(P.iat <= now + 300) || !P.sub) throw Error('Token tamat tempoh');
  if (env.ALLOWED_EMAIL && String(P.email || '').toLowerCase() !== env.ALLOWED_EMAIL.toLowerCase()) throw Error('Akaun tidak dibenarkan');
  if (!jwks || Date.now() - jwksAt > 3600e3) { jwks = (await (await ambil(JWKS_URL)).json()).keys; jwksAt = Date.now(); }
  const k = jwks.find(x => x.kid === H.kid); if (!k) throw Error('Kunci token tidak dikenali');
  const key = await crypto.subtle.importKey('jwk', k, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  if (!await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(sig), new TextEncoder().encode(h + '.' + p))) throw Error('Tandatangan token tidak sah');
  return P;
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export default {
  async fetch(req, env, ctx, ambil = fetch) {
    const asal = String(env.ALLOWED_ORIGIN || '*').trim().replace(/^(https?:\/\/[^/]+).*$/, '$1');
    const cors = { 'Access-Control-Allow-Origin': asal, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Authorization' };
    const balas = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { ...cors, 'Content-Type': 'application/json' } });
    if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
    const U = new URL(req.url), rm = U.pathname.match(/^\/r\/([A-Za-z0-9_-]{24,64})$/);
    if (req.method === 'GET' && rm) { /* pautan PDF awam: kod rawak tidak boleh diteka, tamat tempoh */
      const tiada = () => new Response('Resit tidak dijumpai atau pautan sudah tamat tempoh.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
      if (!env.RESIT) return tiada(); const o = await env.RESIT.get('r/' + rm[1]); if (!o) return tiada();
      if (+(o.customMetadata?.tamat || 0) < Date.now()) { ctx?.waitUntil?.(env.RESIT.delete('r/' + rm[1])); return tiada(); }
      return new Response(o.body, { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${o.customMetadata?.nama || 'resit.pdf'}"`, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'no-referrer' } }); }
    if (req.method === 'GET') { const kurang = ['BREVO_KEY', 'SENDER_EMAIL', 'FIREBASE_PROJECT'].filter(k => !env[k]); return balas({ ok: !kurang.length, worker: 'eczanePOS e-mel resit', asal, r2: !!env.RESIT, ...(kurang.length ? { kurang } : {}) }); }
    if (req.method !== 'POST') return balas({ ok: false, ralat: 'Guna POST' }, 405);
    try {
    try { await sahToken((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), env, ambil); }
    catch (e) { return balas({ ok: false, ralat: 'Tidak dibenarkan: ' + e.message }, 401); }
    let b; try { b = await req.json(); } catch { return balas({ ok: false, ralat: 'Data tidak sah' }, 400); }
    if (U.pathname === '/simpan') { /* simpan PDF dan pulangkan pautan untuk WhatsApp */
      if (!env.RESIT) return balas({ ok: false, ralat: 'Storan R2 (RESIT) belum disambung pada Worker' }, 501);
      if (!b.pdf || b.pdf.length > 2e6) return balas({ ok: false, ralat: 'PDF tiada atau terlalu besar' }, 400);
      const id = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(24)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
      const hari = Math.min(365, Math.max(1, +env.HARI_SIMPAN || 30)), tamat = Date.now() + hari * 864e5;
      await env.RESIT.put('r/' + id, Uint8Array.from(atob(b.pdf), c => c.charCodeAt(0)), { httpMetadata: { contentType: 'application/pdf' }, customMetadata: { tamat: String(tamat), nama: String(b.namaFail || 'resit.pdf').replace(/[^\w.-]/g, '_') } });
      return balas({ ok: true, url: `${U.origin}/r/${id}`, tamat }); }
    const to = String(b.to || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return balas({ ok: false, ralat: 'Alamat e-mel tidak sah' }, 400);
    if (b.pdf && b.pdf.length > 2e6) return balas({ ok: false, ralat: 'Lampiran terlalu besar' }, 413);
    const teks = String(b.teks || '').slice(0, 5000), subjek = String(b.subjek || 'Resit').slice(0, 200);
    const r = await ambil('https://api.brevo.com/v3/smtp/email', { method: 'POST', headers: { 'api-key': env.BREVO_KEY, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { email: env.SENDER_EMAIL, name: env.SENDER_NAME || b.kedai || 'Farmasi' }, to: [{ email: to, ...(b.nama ? { name: String(b.nama).slice(0, 100) } : {}) }],
        subject: subjek, textContent: teks, htmlContent: `<div style="font-family:sans-serif;font-size:15px;line-height:1.5">${esc(teks).replace(/\n/g, '<br>')}</div>`,
        ...(b.pdf ? { attachment: [{ content: b.pdf, name: String(b.namaFail || 'resit.pdf').replace(/[^\w.-]/g, '_') }] } : {}) }) });
    if (!r.ok) return balas({ ok: false, ralat: 'Brevo: ' + (await r.text()).slice(0, 200) }, 502);
    return balas({ ok: true });
    } catch (e) { return balas({ ok: false, ralat: 'Ralat Worker: ' + e.message }, 500); }
  }
};
