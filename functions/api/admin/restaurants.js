import { json, readJson } from '../../_lib/auth.js';

const KINDS = ['cafe', 'restaurant', 'fastfood'], STATUSES = ['draft', 'active', 'hidden'];
const HEX = /^#[0-9a-fA-F]{6}$/, IMG = /^(https:\/\/|\/)/;
const cents = (v, max) => { const n = Math.round(Number(v || 0) * 100); return Number.isFinite(n) && n >= 0 && n <= max ? n : null; };

function clean(b) {
  if (!b || typeof b !== 'object') return { error: 'Неверный запрос' };
  const name = String(b.name || '').trim().slice(0, 80);
  if (name.length < 2) return { error: 'Название слишком короткое' };
  if (!KINDS.includes(b.kind)) return { error: 'Выберите тип заведения' };
  if (!STATUSES.includes(b.status)) return { error: 'Неверный статус' };
  const fee = cents(b.delivery_fee, 100000), min = cents(b.min_order, 1000000);
  if (fee === null || min === null) return { error: 'Неверная стоимость доставки или минимальная сумма' };
  const comm = Math.round(Number(b.commission || 0) * 100);
  if (!Number.isFinite(comm) || comm < 0 || comm > 10000) return { error: 'Комиссия должна быть от 0 до 100%' };
  for (const k of ['logo_url', 'cover_url']) {
    const u = String(b[k] || '').trim();
    if (u && (!IMG.test(u) || u.length > 500)) return { error: 'Ссылка на изображение должна начинаться с https:// или /' };
  }
  const t = (k, n) => String(b[k] || '').trim().slice(0, n);
  return { v: {
    name, kind: b.kind, status: b.status, is_open: b.is_open ? 1 : 0, accepts_card: b.accepts_card ? 1 : 0,
    cuisine: String(b.cuisine || '').toLowerCase().replace(/[^a-z,]/g, '').slice(0, 100),
    description: t('description', 400), description_az: t('description_az', 400), description_ka: t('description_ka', 400), description_en: t('description_en', 400),
    phone: t('phone', 30), address: t('address', 150), hours_text: t('hours_text', 120),
    delivery_fee_cents: fee, min_order_cents: min, commission_bp: comm,
    telegram_chat_id: t('telegram_chat_id', 40).replace(/[^-0-9A-Za-z@_]/g, ''),
    accent: HEX.test(b.accent) ? b.accent : '#FF6A00', accent2: HEX.test(b.accent2) ? b.accent2 : '#E85500',
    logo_url: t('logo_url', 500), cover_url: t('cover_url', 500),
  } };
}
const COLS = ['name','kind','status','is_open','accepts_card','cuisine','description','description_az','description_ka','description_en','phone','address','hours_text','delivery_fee_cents','min_order_cents','commission_bp','telegram_chat_id','accent','accent2','logo_url','cover_url'];

export async function onRequestGet({ env }) {
  const r = await env.DB.prepare(
    'SELECT r.*, (SELECT COUNT(*) FROM items i WHERE i.restaurant_id = r.id AND i.available = 1) AS items_count FROM restaurants r ORDER BY sort, id'
  ).all();
  return json({ restaurants: r.results });
}

export async function onRequestPost({ request, env }) {
  const b = await readJson(request);
  const slug = String((b && b.slug) || '').trim().toLowerCase();
  if (!/^[a-z0-9-]{2,60}$/.test(slug)) return json({ error: 'Адрес (slug): латиница, цифры и дефис, 2–60 символов' }, 400);
  const { v, error } = clean({ ...b, status: 'draft' });
  if (error) return json({ error }, 400);
  if (await env.DB.prepare('SELECT 1 FROM restaurants WHERE slug = ?').bind(slug).first()) return json({ error: 'Такой адрес уже занят' }, 409);
  const r = await env.DB.prepare(`INSERT INTO restaurants (slug, ${COLS.join(',')}) VALUES (?, ${COLS.map(() => '?').join(',')})`)
    .bind(slug, ...COLS.map((c) => v[c])).run();
  return json({ ok: true, id: r.meta.last_row_id }, 201);
}

export async function onRequestPut({ request, env }) {
  const b = await readJson(request);
  const id = Number(b && b.id);
  const { v, error } = clean(b);
  if (error || !Number.isInteger(id)) return json({ error: error || 'Неверный id' }, 400);
  if (v.status === 'active') {
    const c = await env.DB.prepare('SELECT COUNT(*) AS c FROM items WHERE restaurant_id = ? AND available = 1').bind(id).first();
    if (!c || !c.c) return json({ error: 'Нельзя опубликовать заведение без блюд: сначала добавьте меню' }, 409);
  }
  const r = await env.DB.prepare(`UPDATE restaurants SET ${COLS.map((c) => c + '=?').join(', ')} WHERE id = ?`)
    .bind(...COLS.map((c) => v[c]), id).run();
  if (!r.meta.changes) return json({ error: 'Заведение не найдено' }, 404);
  return json({ ok: true });
}
