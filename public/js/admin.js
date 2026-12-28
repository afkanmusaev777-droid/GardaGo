'use strict';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (c) => (c / 100).toFixed(2).replace(/\.00$/, '') + ' ₾';
const safeUrl = (u) => (/^(https:\/\/|\/)/.test(u || '') ? u : '');
const STATUS = { new: 'Новый', confirmed: 'Подтверждён', cooking: 'Готовится', delivering: 'В пути', done: 'Доставлен', cancelled: 'Отменён' };
const PAY = { cash: '💵 Наличными', card: '💳 Картой' };
let cats = [], items = [], rests = [], orders = [], timer = null;

async function api(url, opt = {}) {
  const r = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opt });
  if (r.status === 401 && !url.endsWith('/login')) { showLogin(); throw new Error('auth'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Ошибка сервера');
  return d;
}
function showLogin() { clearInterval(timer); $('#panel').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
function showPanel() { $('#login').hidden = true; $('#panel').hidden = false; loadOrders(); loadMenu(); loadRests(); clearInterval(timer); timer = setInterval(loadOrders, 30000); }

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#loginErr').textContent = '';
  try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('#pw').value }) }); $('#pw').value = ''; showPanel(); }
  catch (x) { $('#loginErr').textContent = x.message; }
});
$('#logout').addEventListener('click', async () => { try { await api('/api/admin/logout', { method: 'POST' }); } catch (e) {} showLogin(); });

document.querySelector('.tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  document.querySelectorAll('.tabs .chip').forEach((c) => c.classList.toggle('on', c === b));
  $('#tabOrders').hidden = b.dataset.tab !== 'orders'; $('#tabRest').hidden = b.dataset.tab !== 'rest'; $('#tabMenu').hidden = b.dataset.tab !== 'menu';
});

/* ---------- Заказы ---------- */
$('#fStatus').innerHTML = '<option value="">Все заказы</option>' + Object.entries(STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
$('#fStatus').addEventListener('change', renderOrders);
$('#refresh').addEventListener('click', loadOrders);

async function loadOrders() {
  try { orders = (await api('/api/admin/orders')).orders; renderOrders(); } catch (e) { if (e.message !== 'auth') $('#orders').innerHTML = `<p class="msg">${esc(e.message)}</p>`; }
}
function renderOrders() {
  const f = $('#fStatus').value, n = orders.filter((o) => o.status === 'new').length;
  $('#newCnt').textContent = n || '';
  const list = orders.filter((o) => !f || o.status === f);
  $('#orders').innerHTML = list.length ? list.map((o) => {
    const dt = new Date(o.created_at.replace(' ', 'T') + 'Z').toLocaleString('ru-RU');
    const tel = esc(o.phone.replace(/[^0-9+]/g, ''));
    return `<article class="o ${o.status === 'new' ? 'new' : ''}">
      <div class="h"><b>№${o.id} <small>${esc((o.lang || 'ru').toUpperCase())}</small></b><select data-st="${o.id}" aria-label="Статус заказа ${o.id}">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <small>${esc(dt)}${o.restaurant_name ? ' · ' + esc(o.restaurant_name) : ''}</small>
      <div><b>${esc(o.customer_name)}</b> · <a href="tel:${tel}">${esc(o.phone)}</a></div>
      <div>📍 ${esc(o.address)}${o.lat != null ? ` · <a target="_blank" rel="noopener" href="https://www.google.com/maps?q=${Number(o.lat)},${Number(o.lng)}">Открыть на карте</a>` : ''}</div>
      ${o.comment ? `<div class="cm">💬 ${esc(o.comment)}</div>` : ''}
      <ul>${o.items.map((i) => `<li><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.price_cents * i.qty)}</span></li>`).join('')}</ul>
      <div class="tot"><span>${PAY[o.payment_method] || ''}${o.delivery_fee_cents ? ' · доставка ' + money(o.delivery_fee_cents) : ''}</span><span>${money(o.total_cents)}</span></div></article>`;
  }).join('') : '<p class="msg" style="color:var(--mut)">Заказов пока нет.</p>';
}
$('#orders').addEventListener('change', async (e) => {
  const s = e.target.closest('[data-st]'); if (!s) return;
  try { await api('/api/admin/orders', { method: 'PATCH', body: JSON.stringify({ id: Number(s.dataset.st), status: s.value }) }); await loadOrders(); }
  catch (x) { alert(x.message); loadOrders(); }
});

/* ---------- Меню ---------- */
async function loadMenu() {
  try { const d = await api('/api/admin/items'); cats = d.categories; items = d.items; rests = d.restaurants; renderMenu(); } catch (e) {}
}
function renderMenu() {
  $('#iRest').innerHTML = '<option value="">— без заведения (старое меню)</option>' + rests.map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
  $('#iCat').innerHTML = cats.map((c) => `<option value="${c.id}">${esc(c.icon)} ${esc(c.name)}</option>`).join('');
  $('#items').innerHTML = items.map((i) => {
    const c = cats.find((x) => x.id === i.category_id), u = safeUrl(i.image_url);
    return `<div class="it"><div class="e">${u ? `<img src="${esc(u)}" alt="">` : esc(i.emoji)}</div>
      <div class="n ${i.available ? '' : 'off'}"><b>${esc(i.name)}</b><small>${(rests.find((x) => x.id === i.restaurant_id) || { name: 'без заведения' }).name} · ${c ? esc(c.name) : '—'} · ${money(i.price_cents)}${i.available ? '' : ' · скрыто'}</small></div>
      <button data-edit="${i.id}">Изменить</button><button class="del" data-del="${i.id}">Удалить</button></div>`;
  }).join('') || '<p class="msg" style="color:var(--mut)">Меню пусто. Добавьте первое блюдо.</p>';
}
function resetForm() {
  $('#itemForm').reset(); $('#iId').value = ''; $('#formTitle').textContent = 'Новое блюдо'; $('#itemCancel').hidden = true; $('#itemErr').textContent = ''; $('#iAvail').checked = true;
}
$('#itemCancel').addEventListener('click', resetForm);
$('#items').addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.edit) {
    const i = items.find((x) => x.id === Number(b.dataset.edit));
    $('#iId').value = i.id; $('#iRest').value = i.restaurant_id || ''; $('#iName').value = i.name; $('#iCat').value = i.category_id; $('#iPrice').value = i.price_cents / 100;
    $('#iEmoji').value = i.emoji; $('#iImg').value = i.image_url; $('#iDesc').value = i.description; $('#iNameAz').value = i.name_az; $('#iNameKa').value = i.name_ka; $('#iDescAz').value = i.description_az; $('#iDescKa').value = i.description_ka; $('#iAvail').checked = !!i.available;
    $('#formTitle').textContent = 'Изменить блюдо'; $('#itemCancel').hidden = false; $('#itemForm').scrollIntoView({ behavior: 'smooth' });
  } else if (b.dataset.del) {
    const i = items.find((x) => x.id === Number(b.dataset.del));
    if (!confirm(`Удалить «${i.name}»? Старые заказы с ним сохранятся.`)) return;
    try { await api('/api/admin/items?id=' + i.id, { method: 'DELETE' }); await loadMenu(); } catch (x) { alert(x.message); }
  }
});
$('#itemForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#itemErr').textContent = '';
  const id = $('#iId').value;
  const body = { id: id ? Number(id) : undefined, name: $('#iName').value, category_id: Number($('#iCat').value), restaurant_id: $('#iRest').value || null, price: $('#iPrice').value, emoji: $('#iEmoji').value, image_url: $('#iImg').value, description: $('#iDesc').value, name_az: $('#iNameAz').value, name_ka: $('#iNameKa').value, description_az: $('#iDescAz').value, description_ka: $('#iDescKa').value, available: $('#iAvail').checked };
  try { await api('/api/admin/items', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) }); resetForm(); await loadMenu(); }
  catch (x) { $('#itemErr').textContent = x.message; }
});

(async () => { try { await api('/api/admin/orders'); showPanel(); } catch (e) { showLogin(); } })();

/* ---------- Заведения ---------- */
const ST = { draft: 'Черновик', active: 'Опубликовано', hidden: 'Скрыто' };
async function loadRests() { try { rests = (await api('/api/admin/restaurants')).restaurants; renderRests(); } catch (e) {} }
function renderRests() {
  $('#rList').innerHTML = rests.map((r) => `<div class="it"><div class="e">${safeUrl(r.logo_url) ? `<img src="${esc(r.logo_url)}" alt="">` : '🏪'}</div>
    <div class="n"><b>${esc(r.name)}</b><small>${ST[r.status]} · ${r.is_open ? 'открыто' : 'закрыто'} · блюд: ${r.items_count}</small></div>
    <button data-redit="${r.id}">Изменить</button><a href="/restaurant/${esc(r.slug)}?preview=1" target="_blank" rel="noopener"><button type="button">Просмотр</button></a></div>`).join('') || '<p class="msg" style="color:var(--mut)">Заведений нет.</p>';
}
function rReset() { $('#rForm').reset(); $('#rId').value = ''; $('#rSlug').disabled = false; $('#rTitle').textContent = 'Новое заведение'; $('#rCancel').hidden = true; $('#rErr').textContent = ''; }
$('#rCancel').addEventListener('click', rReset);
$('#rList').addEventListener('click', (e) => {
  const b = e.target.closest('[data-redit]'); if (!b) return;
  const r = rests.find((x) => x.id === Number(b.dataset.redit)); const set = (id, v) => { $(id).value = v == null ? '' : v; };
  set('#rId', r.id); set('#rName', r.name); set('#rSlug', r.slug); $('#rSlug').disabled = true; set('#rKind', r.kind); set('#rCuisine', r.cuisine);
  set('#rFee', r.delivery_fee_cents / 100); set('#rMin', r.min_order_cents / 100); set('#rComm', r.commission_bp / 100); set('#rHours', r.hours_text);
  set('#rPhone', r.phone); set('#rAddr', r.address); set('#rChat', r.telegram_chat_id); set('#rStatus', r.status); set('#rAcc', r.accent); set('#rAcc2', r.accent2);
  set('#rLogo', r.logo_url); set('#rCover', r.cover_url); set('#rDesc', r.description); set('#rDescAz', r.description_az); set('#rDescKa', r.description_ka); set('#rDescEn', r.description_en);
  $('#rOpen').checked = !!r.is_open; $('#rCard').checked = !!r.accepts_card;
  $('#rTitle').textContent = 'Изменить: ' + r.name; $('#rCancel').hidden = false; $('#rForm').scrollIntoView({ behavior: 'smooth' });
});
$('#rForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#rErr').textContent = ''; const id = $('#rId').value, v = (x) => $(x).value;
  const body = { id: id ? Number(id) : undefined, slug: v('#rSlug'), name: v('#rName'), kind: v('#rKind'), cuisine: v('#rCuisine'), delivery_fee: v('#rFee'), min_order: v('#rMin'), commission: v('#rComm'),
    hours_text: v('#rHours'), phone: v('#rPhone'), address: v('#rAddr'), telegram_chat_id: v('#rChat'), status: id ? v('#rStatus') : 'draft', accent: v('#rAcc'), accent2: v('#rAcc2'),
    logo_url: v('#rLogo'), cover_url: v('#rCover'), description: v('#rDesc'), description_az: v('#rDescAz'), description_ka: v('#rDescKa'), description_en: v('#rDescEn'),
    is_open: $('#rOpen').checked, accepts_card: $('#rCard').checked };
  try { await api('/api/admin/restaurants', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) }); rReset(); await loadRests(); await loadMenu(); }
  catch (x) { $('#rErr').textContent = x.message; }
});
