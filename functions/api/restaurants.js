import { json } from '../_lib/auth.js';

export async function onRequestGet({ env }) {
  try {
    const r = await env.DB.prepare(
      `SELECT slug, name, kind, cuisine, description, description_az, description_ka, description_en, accent, accent2, logo_url, cover_url,
              hours_text, delivery_fee_cents, min_order_cents, accepts_card, is_open
       FROM restaurants WHERE status = 'active' ORDER BY is_open DESC, sort, id`
    ).all();
    return json({ restaurants: r.results });
  } catch (e) {
    return json({ error: 'Не удалось загрузить заведения', code: 'server' }, 500);
  }
}
