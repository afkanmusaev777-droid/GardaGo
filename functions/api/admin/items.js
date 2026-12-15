import { json, readJson } from '../../_lib/auth.js';

function clean(b) {
  if (!b || typeof b !== 'object') return { error: 'Неверный запрос' };
  const name = String(b.name || '').trim().slice(0, 80);
  const description = String(b.description || '').trim().slice(0, 300);
  const price_cents = Math.round(Number(b.price) * 100);
  const category_id = Number(b.category_id);
  const image_url = String(b.image_url || '').trim();
  const name_az = String(b.name_az || '').trim().slice(0, 80);
  const name_ka = String(b.name_ka || '').trim().slice(0, 80);
  const description_az = String(b.description_az || '').trim().slice(0, 300);
  const description_ka = String(b.description_ka || '').trim().slice(0, 300);
  const emoji = String(b.emoji || '').trim().slice(0, 8) || '🍽️';
  if (name.length < 2) return { error: 'Название слишком короткое' };
  if (!Number.isFinite(price_cents) || price_cents < 0 || price_cents > 1000000) return { error: 'Неверная цена' };
  if (!Number.isInteger(category_id)) return { error: 'Выберите категорию' };
  if (image_url && (!/^(https:\/\/|\/)/.test(image_url) || image_url.length > 500)) return { error: 'Ссылка на фото должна начинаться с https:// или /' };
  return { v: { name, name_az, name_ka, description, description_az, description_ka, price_cents, category_id, image_url, emoji, available: b.available ? 1 : 0 } };
}

async function categoryExists(env, id) {
  return Boolean(await env.DB.prepare('SELECT 1 FROM categories WHERE id = ?').bind(id).first());
}

export async function onRequestGet({ env }) {
  const categories = (await env.DB.prepare('SELECT id, name, icon FROM categories ORDER BY sort, id').all()).results;
  const items = (await env.DB.prepare('SELECT * FROM items ORDER BY category_id, id').all()).results;
  return json({ categories, items });
}

export async function onRequestPost({ request, env }) {
  const { v, error } = clean(await readJson(request));
  if (error) return json({ error }, 400);
  if (!(await categoryExists(env, v.category_id))) return json({ error: 'Категория не найдена' }, 400);
  const r = await env.DB.prepare(
    'INSERT INTO items (category_id, name, name_az, name_ka, description, description_az, description_ka, price_cents, image_url, emoji, available) VALUES (?,?,?,?,?,?,?,?,?,?,?)'
  ).bind(v.category_id, v.name, v.name_az, v.name_ka, v.description, v.description_az, v.description_ka, v.price_cents, v.image_url, v.emoji, v.available).run();
  return json({ ok: true, id: r.meta.last_row_id }, 201);
}

export async function onRequestPut({ request, env }) {
  const b = await readJson(request);
  const id = Number(b && b.id);
  const { v, error } = clean(b);
  if (error || !Number.isInteger(id)) return json({ error: error || 'Неверный id' }, 400);
  if (!(await categoryExists(env, v.category_id))) return json({ error: 'Категория не найдена' }, 400);
  const r = await env.DB.prepare(
    'UPDATE items SET category_id=?, name=?, name_az=?, name_ka=?, description=?, description_az=?, description_ka=?, price_cents=?, image_url=?, emoji=?, available=? WHERE id=?'
  ).bind(v.category_id, v.name, v.name_az, v.name_ka, v.description, v.description_az, v.description_ka, v.price_cents, v.image_url, v.emoji, v.available, id).run();
  if (!r.meta.changes) return json({ error: 'Товар не найден' }, 404);
  return json({ ok: true });
}

export async function onRequestDelete({ request, env }) {
  const id = Number(new URL(request.url).searchParams.get('id'));
  if (!Number.isInteger(id)) return json({ error: 'Неверный id' }, 400);
  await env.DB.prepare('DELETE FROM items WHERE id = ?').bind(id).run();
  return json({ ok: true });
}
