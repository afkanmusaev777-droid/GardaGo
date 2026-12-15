'use strict';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (c) => (c / 100).toFixed(2).replace(/\.00$/, '') + ' ₾';
const safeUrl = (u) => (/^(https:\/\/|\/)/.test(u || '') ? u : '');
const STATUS = { new: 'Новый', confirmed: 'Подтверждён', cooking: 'Готовится', delivering: 'В пути', done: 'Доставлен', cancelled: 'Отменён' };
const PAY = { cash: '💵 Наличными', card: '💳 Картой' };
let cats = [], items = [], orders = [], timer = null;

async function api(url, opt = {}) {
  const r = await fetch(url, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opt });
  if (r.status === 401 && !url.endsWith('/login')) { showLogin(); throw new Error('auth'); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(d.error || 'Ошибка сервера');
  return d;
}
function showLogin() { clearInterval(timer); $('#panel').hidden = true; $('#login').hidden = false; $('#pw').focus(); }
function showPanel() { $('#login').hidden = true; $('#panel').hidden = false; loadOrders(); loadMenu(); clearInterval(timer); timer = setInterval(loadOrders, 30000); }

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault(); $('#loginErr').textContent = '';
  try { await api('/api/admin/login', { method: 'POST', body: JSON.stringify({ password: $('#pw').value }) }); $('#pw').value = ''; showPanel(); }
  catch (x) { $('#loginErr').textContent = x.message; }
});
$('#logout').addEventListener('click', async () => { try { await api('/api/admin/logout', { method: 'POST' }); } catch (e) {} showLogin(); });

document.querySelector('.tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]'); if (!b) return;
  document.querySelectorAll('.tabs .chip').forEach((c) => c.classList.toggle('on', c === b));
  $('#tabOrders').hidden = b.dataset.tab !== 'orders'; $('#tabMenu').hidden = b.dataset.tab !== 'menu';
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
      <small>${esc(dt)}</small>
      <div><b>${esc(o.customer_name)}</b> · <a href="tel:${tel}">${esc(o.phone)}</a></div>
      <div>📍 ${esc(o.address)}</div>
      ${o.comment ? `<div class="cm">💬 ${esc(o.comment)}</div>` : ''}
      <ul>${o.items.map((i) => `<li><span>${esc(i.name)} × ${i.qty}</span><span>${money(i.price_cents * i.qty)}</span></li>`).join('')}</ul>
      <div class="tot"><span>${PAY[o.payment_method] || ''}</span><span>${money(o.total_cents)}</span></div></article>`;
  }).join('') : '<p class="msg" style="color:var(--mut)">Заказов пока нет.</p>';
}
$('#orders').addEventListener('change', async (e) => {
  const s = e.target.closest('[data-st]'); if (!s) return;
  try { await api('/api/admin/orders', { method: 'PATCH', body: JSON.stringify({ id: Number(s.dataset.st), status: s.value }) }); await loadOrders(); }
  catch (x) { alert(x.message); loadOrders(); }
});

/* ---------- Меню ---------- */
async function loadMenu() {
  try { const d = await api('/api/admin/items'); cats = d.categories; items = d.items; renderMenu(); } catch (e) {}
}
function renderMenu() {
  $('#iCat').innerHTML = cats.map((c) => `<option value="${c.id}">${esc(c.icon)} ${esc(c.name)}</option>`).join('');
  $('#items').innerHTML = items.map((i) => {
    const c = cats.find((x) => x.id === i.category_id), u = safeUrl(i.image_url);
    return `<div class="it"><div class="e">${u ? `<img src="${esc(u)}" alt="">` : esc(i.emoji)}</div>
      <div class="n ${i.available ? '' : 'off'}"><b>${esc(i.name)}</b><small>${c ? esc(c.name) : '—'} · ${money(i.price_cents)}${i.available ? '' : ' · скрыто'}</small></div>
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
    $('#iId').value = i.id; $('#iName').value = i.name; $('#iCat').value = i.category_id; $('#iPrice').value = i.price_cents / 100;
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
  const body = { id: id ? Number(id) : undefined, name: $('#iName').value, category_id: Number($('#iCat').value), price: $('#iPrice').value, emoji: $('#iEmoji').value, image_url: $('#iImg').value, description: $('#iDesc').value, name_az: $('#iNameAz').value, name_ka: $('#iNameKa').value, description_az: $('#iDescAz').value, description_ka: $('#iDescKa').value, available: $('#iAvail').checked };
  try { await api('/api/admin/items', { method: id ? 'PUT' : 'POST', body: JSON.stringify(body) }); resetForm(); await loadMenu(); }
  catch (x) { $('#itemErr').textContent = x.message; }
});

(async () => { try { await api('/api/admin/orders'); showPanel(); } catch (e) { showLogin(); } })();
