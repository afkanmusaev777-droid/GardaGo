import { json, readJson } from '../_lib/auth.js';

const bad = (code, error, status = 400, extra = {}) => json({ error, code, ...extra }, status);

export async function onRequestPost({ request, env }) {
  const b = await readJson(request);
  if (!b || typeof b !== 'object') return bad('server', 'Неверный запрос');
  if (b.website) return json({ ok: true, id: 0, total_cents: 0 }); // honeypot для ботов

  const name = String(b.name || '').trim();
  const phone = String(b.phone || '').trim();
  const address = String(b.address || '').trim();
  const comment = String(b.comment || '').trim();
  const payment = b.payment;
  const lang = ['ru', 'az', 'ka'].includes(b.lang) ? b.lang : 'ru';

  if (name.length < 2 || name.length > 60) return bad('name', 'Укажите имя (от 2 символов)');
  if (!/^\+?[0-9 ()-]{7,20}$/.test(phone)) return bad('phone', 'Укажите корректный телефон');
  if (address.length < 5 || address.length > 200) return bad('address', 'Укажите адрес доставки');
  if (comment.length > 300) return bad('server', 'Комментарий слишком длинный');
  if (payment !== 'cash' && payment !== 'card') return bad('payment', 'Выберите способ оплаты');
  if (!Array.isArray(b.items) || b.items.length < 1 || b.items.length > 50) return bad('empty', 'Корзина пуста');

  const qtyById = new Map();
  for (const it of b.items) {
    const id = Number(it && it.id), qty = Number(it && it.qty);
    if (!Number.isInteger(id) || !Number.isInteger(qty) || qty < 1 || qty > 50) return bad('server', 'Неверный состав заказа');
    qtyById.set(id, (qtyById.get(id) || 0) + qty);
  }

  try {
    const ids = [...qtyById.keys()];
    const rows = (await env.DB.prepare(
      `SELECT id, name, price_cents FROM items WHERE available = 1 AND id IN (${ids.map(() => '?').join(',')})`
    ).bind(...ids).all()).results;
    if (rows.length !== ids.length) return bad('unavailable', 'Некоторые блюда больше недоступны', 409, { reload: true });

    let total = 0;
    for (const r of rows) total += r.price_cents * qtyById.get(r.id);

    const res = await env.DB.prepare(
      'INSERT INTO orders (customer_name, phone, address, comment, payment_method, total_cents, lang) VALUES (?,?,?,?,?,?,?)'
    ).bind(name, phone, address, comment, payment, total, lang).run();
    const orderId = res.meta.last_row_id;

    try {
      await env.DB.batch(rows.map((r) =>
        env.DB.prepare('INSERT INTO order_items (order_id, item_id, name, price_cents, qty) VALUES (?,?,?,?,?)')
          .bind(orderId, r.id, r.name, r.price_cents, qtyById.get(r.id))
      ));
    } catch (e) {
      await env.DB.prepare('DELETE FROM orders WHERE id = ?').bind(orderId).run();
      throw e;
    }
    return json({ ok: true, id: orderId, total_cents: total }, 201);
  } catch (e) {
    return bad('server', 'Не удалось оформить заказ', 500);
  }
}
