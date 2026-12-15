const enc = new TextEncoder();

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });

async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a, b) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

export const configured = (env) => Boolean(env.ADMIN_PASSWORD && env.SESSION_SECRET && env.SESSION_SECRET.length >= 16);

export async function checkPassword(env, password) {
  const [a, b] = await Promise.all([hmac(env.SESSION_SECRET, String(password)), hmac(env.SESSION_SECRET, env.ADMIN_PASSWORD)]);
  return safeEqual(a, b);
}

export async function makeSessionCookie(env) {
  const exp = String(Date.now() + 12 * 3600 * 1000);
  const token = exp + '.' + (await hmac(env.SESSION_SECRET, exp));
  return `gg_admin=${token}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200`;
}

export const clearCookie = 'gg_admin=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0';

export async function isAdmin(request, env) {
  if (!configured(env)) return false;
  const m = /(?:^|;\s*)gg_admin=([^;]+)/.exec(request.headers.get('Cookie') || '');
  if (!m) return false;
  const [exp, sig] = m[1].split('.');
  if (!exp || !sig || Number(exp) < Date.now()) return false;
  return safeEqual(sig, await hmac(env.SESSION_SECRET, exp));
}

export async function readJson(request) {
  try { return await request.json(); } catch { return null; }
}
