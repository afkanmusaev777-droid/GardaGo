import { json, readJson } from '../../_lib/auth.js';

function clean(b) {
  if (!b || typeof b !== 'object') return { error: 'Неверный запрос' };
  const t = (k, n) => String(b[k] || '').trim().slice(0, n);
  const name = t('name', 80);
  const price_cents = Math.round(Number(b.price) * 100);
  const category_id = Number(b.category_id);
  const restaurant_id = b.restaurant_id === null || b.restaurant_id === '' || b.restaurant_id === undefined ? null : Number(b.restaurant_id);
  const image_url = t('image_url', 500);
  if (name.length < 2) return { error: 'Название слишком короткое' };
  if (!Number.isFinite(price_cents) || price_cents < 0 || price_cents > 1000000) return { error: 'Неверная цена' };
  if (!Number.isInteger(category_id)) return { error: 'Выберите категорию' };
  if (restaurant_id !== null && !Number.isInteger(restaurant_id)) return { error: 'Неверное заведение' };
  if (image_url && !/^(https:\/\/|\/)/.test(image_url)) return { error: 'Ссылка на фото должна начинаться с https:// или /' };
  return { v: {
    name, name_az: t('name_az', 80), name_ka: t('name_ka', 80), description: t('description', 300), description_az: t('description_az', 300),
    description_ka: t('description_ka', 300), price_cents, category_id, restaurant_id, image_url, emoji: t('emoji', 8) || '🍽️', available: b.available ? 1 : 0,
  } };
}
const COLS = ['category_id','restaurant_id','name','name_az','name_ka','description','description_az','description_ka','price_cents','image_url','emoji','available'];

async function refsOk(env, v) {
  if (!(await env.DB.prepare('SELECT 1 FROM categories WHERE id = ?').bind(v.category_id).first())) return 'Категория не найдена';
  if (v.restaurant_id !== null && !(await env.DB.prepare('SELECT 1 FROM restaurants WHERE id = ?').bind(v.restaurant_id).first())) return 'Заведение не найдено';
  return null;
}

export async function onRequestGet({ env }) {
  const categories = (await env.DB.prepare('SELECT id, name, icon FROM categories ORDER BY sort, id').all()).results;
  const restaurants = (await env.DB.prepare('SELECT id, name FROM restaurants ORDER BY sort, id').all()).results;
  const items = (await env.DB.prepare('SELECT * FROM items ORDER BY restaurant_id, category_id, id').all()).results;
  return json({ categories, restaurants, items });
}

export async function onRequestPost({ request, env }) {
  const { v, error } = clean(await readJson(request));
  if (error) return json({ error }, 400);
  const bad = await refsOk(env, v); if (bad) return json({ error: bad }, 400);
  const r = await env.DB.prepare(`INSERT INTO items (${COLS.join(',')}) VALUES (${COLS.map(() => '?').join(',')})`).bind(...COLS.map((c) => v[c])).run();
  return json({ ok: true, id: r.meta.last_row_id }, 201);
}

export async function onRequestPut({ request, env }) {
  const b = await readJson(request);
  const id = Number(b && b.id);
  const { v, error } = clean(b);
  if (error || !Number.isInteger(id)) return json({ error: error || 'Неверный id' }, 400);
  const bad = await refsOk(env, v); if (bad) return json({ error: bad }, 400);
  const r = await env.DB.prepare(`UPDATE items SET ${COLS.map((c) => c + '=?').join(', ')} WHERE id = ?`).bind(...COLS.map((c) => v[c]), id).run();
  if (!r.meta.changes) return json({ error: 'Товар не найден' }, 404);
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id)) return json({ error: 'Неверный id' }, 400);
  await env.DB.prepare('DELETE FROM items WHERE id = ?').bind(id).run();
  return json({ ok: true });
}
