import { json, readJson, configured, checkPassword, makeSessionCookie } from '../../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (!configured(env)) return json({ error: 'На сервере не заданы ADMIN_PASSWORD и SESSION_SECRET (см. README)' }, 500);
  const b = await readJson(request);
  if (!b || !(await checkPassword(env, b.password || ''))) {
    await new Promise((r) => setTimeout(r, 700));
    return json({ error: 'Неверный пароль' }, 401);
  }
  return json({ ok: true }, 200, { 'Set-Cookie': await makeSessionCookie(env) });
}
