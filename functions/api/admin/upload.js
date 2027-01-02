import { json } from '../../_lib/auth.js';

const MAX = 400 * 1024; // после сжатия на телефоне фото весит 60-250 КБ
const URL_RE = /^\/media\/[0-9a-f]{24}$/;
const eq = (b, off, arr) => arr.every((v, i) => b[off + i] === v);

// Тип определяем по содержимому файла, заголовку и имени от клиента не верим.
function sniff(b) {
  if (b.length > 12 && eq(b, 0, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (b.length > 12 && eq(b, 0, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (b.length > 12 && eq(b, 0, [0x52, 0x49, 0x46, 0x46]) && eq(b, 8, [0x57, 0x45, 0x42, 0x50])) return 'image/webp';
  return null;
}
function b64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
const newId = () => [...crypto.getRandomValues(new Uint8Array(12))].map((x) => x.toString(16).padStart(2, '0')).join('');

// Фото старше суток, на которое никто не ссылается (бросили форму), удаляем.
async function sweep(env) {
  await env.DB.prepare(
    `DELETE FROM media WHERE created_at < datetime('now', '-1 day')
       AND ('/media/' || id) NOT IN (SELECT image_url FROM items)
       AND ('/media/' || id) NOT IN (SELECT logo_url FROM restaurants)
       AND ('/media/' || id) NOT IN (SELECT cover_url FROM restaurants)`
  ).run();
}
async function dropFile(env, url) {
  if (URL_RE.test(url || '')) await env.DB.prepare('DELETE FROM media WHERE id = ?').bind(url.slice(7)).run();
}

export async function onRequestPost({ request, env }) {
  const u = new URL(request.url);
  const itemId = u.searchParams.get('item_id');
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > MAX + 1024) return json({ error: 'Файл слишком большой (максимум 400 КБ после сжатия)' }, 413);
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length) return json({ error: 'Пустой файл' }, 400);
  if (bytes.length > MAX) return json({ error: 'Файл слишком большой (максимум 400 КБ после сжатия)' }, 413);
  const type = sniff(bytes);
  if (!type) return json({ error: 'Допустимы только фото JPEG, PNG или WebP' }, 400);

  let item = null;
  if (itemId !== null) {
    item = await env.DB.prepare('SELECT id, image_url FROM items WHERE id = ?').bind(Number(itemId)).first();
    if (!item) return json({ error: 'Блюдо не найдено' }, 404);
  }
  const id = newId(), url = '/media/' + id;
  await env.DB.prepare('INSERT INTO media (id, content_type, size, data) VALUES (?,?,?,?)').bind(id, type, bytes.length, b64(bytes)).run();
  if (item) {
    await env.DB.prepare('UPDATE items SET image_url = ? WHERE id = ?').bind(url, item.id).run();
    await dropFile(env, item.image_url);
  }
  try { await sweep(env); } catch (e) {}
  return json({ ok: true, url, size: bytes.length }, 201);
}

export async function onRequestDelete({ request, env }) {
  const u = new URL(request.url);
  const itemId = u.searchParams.get('item_id'), url = u.searchParams.get('url');
  if (itemId !== null) {
    const item = await env.DB.prepare('SELECT id, image_url FROM items WHERE id = ?').bind(Number(itemId)).first();
    if (!item) return json({ error: 'Блюдо не найдено' }, 404);
    await env.DB.prepare("UPDATE items SET image_url = '' WHERE id = ?").bind(item.id).run();
    await dropFile(env, item.image_url);
    return json({ ok: true });
  }
  if (url && URL_RE.test(url)) { // фото из формы нового блюда, которое ещё никуда не сохранено
    const used = await env.DB.prepare('SELECT 1 FROM items WHERE image_url = ? UNION SELECT 1 FROM restaurants WHERE logo_url = ? OR cover_url = ?').bind(url, url, url).first();
    if (!used) await dropFile(env, url);
    return json({ ok: true });
  }
  return json({ error: 'Неверный запрос' }, 400);
}
