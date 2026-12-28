import { json, readJson } from '../../_lib/auth.js';

const STATUSES = ['new', 'confirmed', 'cooking', 'delivering', 'done', 'cancelled'];

export async function onRequestGet({ env }) {
  const orders = (await env.DB.prepare('SELECT o.*, r.name AS restaurant_name FROM orders o LEFT JOIN restaurants r ON r.id = o.restaurant_id ORDER BY o.id DESC LIMIT 200').all()).results;
  const items = (await env.DB.prepare(
    'SELECT order_id, name, price_cents, qty FROM order_items WHERE order_id IN (SELECT id FROM orders ORDER BY id DESC LIMIT 200)'
  ).all()).results;
  const map = new Map();
  for (const it of items) (map.get(it.order_id) || map.set(it.order_id, []).get(it.order_id)).push(it);
  return json({ orders: orders.map((o) => ({ ...o, items: map.get(o.id) || [] })) });
}

export async function onRequestPatch({ request, env }) {
  const b = await readJson(request);
  const id = Number(b && b.id);
  if (!Number.isInteger(id) || !STATUSES.includes(b.status)) return json({ error: 'Неверные данные' }, 400);
  const r = await env.DB.prepare('UPDATE orders SET status = ? WHERE id = ?').bind(b.status, id).run();
  if (!r.meta.changes) return json({ error: 'Заказ не найден' }, 404);
  return json({ ok: true });
}
