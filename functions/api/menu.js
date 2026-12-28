import { json, isAdmin } from '../_lib/auth.js';

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url);
  const slug = (u.searchParams.get('restaurant') || '').slice(0, 60);
  try {
    const preview = u.searchParams.get('preview') === '1' && (await isAdmin(request, env));
    const r = await env.DB.prepare(
      `SELECT id, slug, name, kind, cuisine, description, description_az, description_ka, description_en, accent, accent2, logo_url, cover_url,
              phone, address, hours_text, delivery_fee_cents, min_order_cents, accepts_card, is_open, status
       FROM restaurants WHERE slug = ?` + (preview ? '' : " AND status = 'active'")
    ).bind(slug).first();
    if (!r) return json({ error: 'Заведение не найдено', code: 'restaurant' }, 404);
    const items = (await env.DB.prepare(
      `SELECT id, category_id, name, name_az, name_ka, description, description_az, description_ka, price_cents, image_url
       FROM items WHERE restaurant_id = ? AND available = 1 ORDER BY id`
    ).bind(r.id).all()).results;
    const categories = (await env.DB.prepare(
      `SELECT DISTINCT c.id, c.name, c.name_az, c.name_ka FROM categories c
       JOIN items i ON i.category_id = c.id WHERE i.restaurant_id = ? AND i.available = 1 ORDER BY c.sort, c.id`
    ).bind(r.id).all()).results;
    const { id, ...restaurant } = r;
    return json({ restaurant, categories, items });
  } catch (e) {
    return json({ error: 'Не удалось загрузить меню', code: 'server' }, 500);
  }
}
