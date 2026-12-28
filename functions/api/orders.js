import { json, readJson } from '../_lib/auth.js';

const bad = (code, error, status = 400, extra = {}) => json({ error, code, ...extra }, status);
const num = (v, lo, hi) => { const n = Number(v); return v !== null && v !== '' && Number.isFinite(n) && n >= lo && n <= hi ? n : null; };

export async function onRequestPost({ request, env }) {
  const b = await readJson(request);
  if (!b || typeof b !== 'object') return bad('server', 'Неверный запрос');
  if (b.website) return json({ ok: true, id: 0, total_cents: 0 }); // honeypot для ботов

  const name = String(b.name || '').trim();
  const phone = String(b.phone || '').trim();
  const address = String(b.address || '').trim();
  const comment = String(b.comment || '').trim();
  const payment = b.payment;
  const lang = ['ru', 'az', 'ka', 'en'].includes(b.lang) ? b.lang : 'ru';
  const slug = String(b.restaurant || '').slice(0, 60);
  const idem = /^[A-Za-z0-9-]{8,64}$/.test(String(b.idem || '')) ? String(b.idem) : null;
  const lat = num(b.lat, 40, 45), lng = num(b.lng, 39, 48);
  const hasLoc = lat !== null && lng !== null;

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
    if (idem) { // повторная отправка той же формы возвращает тот же заказ
      const ex = await env.DB.prepare(
        'SELECT o.id, o.total_cents, r.name AS rname FROM orders o LEFT JOIN restaurants r ON r.id = o.restaurant_id WHERE o.idem_key = ?'
      ).bind(idem).first();
      if (ex) return json({ ok: true, id: ex.id, total_cents: ex.total_cents, restaurant: ex.rname, repeat: true });
    }
    const rest = await env.DB.prepare(
      "SELECT id, name, is_open, delivery_fee_cents, min_order_cents, accepts_card FROM restaurants WHERE slug = ? AND status = 'active'"
    ).bind(slug).first();
    if (!rest) return bad('restaurant', 'Заведение недоступно', 404);
    if (!rest.is_open) return bad('closed', 'Заведение сейчас закрыто', 409);
    if (payment === 'card' && !rest.accepts_card) return bad('payment', 'Оплата картой недоступна');

    const ids = [...qtyById.keys()];
    const rows = (await env.DB.prepare(
      `SELECT id, name, price_cents FROM items WHERE available = 1 AND restaurant_id = ? AND id IN (${ids.map(() => '?').join(',')})`
    ).bind(rest.id, ...ids).all()).results;
    if (rows.length !== ids.length) return bad('unavailable', 'Некоторые блюда недоступны', 409, { reload: true });

    let subtotal = 0;
    for (const r of rows) subtotal += r.price_cents * qtyById.get(r.id);
    if (subtotal < rest.min_order_cents) return bad('minorder', 'Сумма заказа меньше минимальной', 409, { min: rest.min_order_cents });
    const total = subtotal + rest.delivery_fee_cents;

    const res = await env.DB.prepare(
      `INSERT INTO orders (customer_name, phone, address, comment, payment_method, total_cents, lang, restaurant_id, delivery_fee_cents, lat, lng, idem_key)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(name, phone, address, comment, payment, total, lang, rest.id, rest.delivery_fee_cents, hasLoc ? lat : null, hasLoc ? lng : null, idem).run();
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
    return json({ ok: true, id: orderId, total_cents: total, restaurant: rest.name }, 201);
  } catch (e) {
    return bad('server', 'Не удалось оформить заказ', 500);
  }
}
