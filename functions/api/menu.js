import { json } from '../_lib/auth.js';

export async function onRequestGet({ env }) {
  try {
    const cats = await env.DB.prepare('SELECT id, name, name_az, name_ka, icon FROM categories ORDER BY sort, id').all();
    const items = await env.DB.prepare(
      'SELECT id, category_id, name, name_az, name_ka, description, description_az, description_ka, price_cents, image_url, emoji FROM items WHERE available = 1 ORDER BY id'
    ).all();
    return json({ categories: cats.results, items: items.results });
  } catch (e) {
    return json({ error: 'Не удалось загрузить меню', code: 'server' }, 500);
  }
}
