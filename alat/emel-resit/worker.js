/* eczanePOS: Cloudflare Worker untuk menghantar resit melalui Brevo.
 * Kunci Brevo TIDAK berada dalam app. Simpan sebagai Secret di Cloudflare:
 *   BREVO_KEY        (Secret)   kunci API Brevo
 *   SENDER_EMAIL     (Variable) alamat pengirim yang disahkan di Brevo
 *   SENDER_NAME      (Variable) nama pengirim, contoh: Farmasi Contoh
 *   FIREBASE_PROJECT (Variable) projectId Firebase kedai
 *   ALLOWED_ORIGIN   (Variable) contoh: https://eczanestudio.github.io
 *   ALLOWED_EMAIL    (Variable, pilihan) hanya akaun kedai ini boleh hantar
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
    if (req.method === 'GET') { const kurang = ['BREVO_KEY', 'SENDER_EMAIL', 'FIREBASE_PROJECT'].filter(k => !env[k]); return balas({ ok: !kurang.length, worker: 'eczanePOS e-mel resit', asal, ...(kurang.length ? { kurang } : {}) }); }
    if (req.method !== 'POST') return balas({ ok: false, ralat: 'Guna POST' }, 405);
    try {
    try { await sahToken((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''), env, ambil); }
    catch (e) { return balas({ ok: false, ralat: 'Tidak dibenarkan: ' + e.message }, 401); }
    let b; try { b = await req.json(); } catch { return balas({ ok: false, ralat: 'Data tidak sah' }, 400); }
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
