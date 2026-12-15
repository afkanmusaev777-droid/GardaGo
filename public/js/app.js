'use strict';
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (c) => (c / 100).toFixed(2).replace(/\.00$/, '') + ' ₾';
const safeUrl = (u) => (/^(https:\/\/|\/)/.test(u || '') ? u : '');

let lang = (() => {
  try { const s = localStorage.getItem('gg_lang'); if (LANGS.includes(s)) return s; } catch (e) {}
  const n = (navigator.language || '').slice(0, 2).toLowerCase();
  return n === 'az' ? 'az' : n === 'ka' ? 'ka' : 'ru';
})();
const t = (k, v) => {
  let s = (I18N[lang] && I18N[lang][k]) || I18N.ru[k] || k;
  if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]);
  return s;
};
const L = (o, f) => (lang !== 'ru' && o[f + '_' + lang]) || o[f];

let menu = { categories: [], items: [] }, cat = 0, q = '', cart = {}, lastOk = null;
try { cart = JSON.parse(localStorage.getItem('gg_cart') || '{}'); } catch (e) { cart = {}; }
const persist = () => { try { localStorage.setItem('gg_cart', JSON.stringify(cart)); } catch (e) {} };
const find = (id) => menu.items.find((i) => i.id === Number(id));
const count = () => Object.values(cart).reduce((a, b) => a + b, 0);
const total = () => Object.entries(cart).reduce((s, [id, n]) => s + (find(id) ? find(id).price_cents * n : 0), 0);

function applyStatic() {
  document.documentElement.lang = lang;
  document.title = t('title');
  document.querySelectorAll('[data-i18n]').forEach((e) => { e.textContent = t(e.dataset.i18n); });
  document.querySelectorAll('[data-ph]').forEach((e) => { e.placeholder = t(e.dataset.ph); });
  document.querySelectorAll('[data-aria]').forEach((e) => { e.setAttribute('aria-label', t(e.dataset.aria)); });
  document.querySelectorAll('[data-lang]').forEach((b) => { b.classList.toggle('on', b.dataset.lang === lang); b.setAttribute('aria-pressed', b.dataset.lang === lang); });
  if (lastOk) { $('#okTitle').textContent = t('okTitle', { id: lastOk.id }); $('#okText').textContent = t('okText', { sum: money(lastOk.total) }); }
}

function pic(i) {
  const u = safeUrl(i.image_url);
  return `<div class="pic">${u ? `<img src="${esc(u)}" alt="${esc(L(i, 'name'))}" loading="lazy">` : `<div class="plate"><span>${esc(i.emoji)}</span></div>`}</div>`;
}
function ctrl(i) {
  const n = cart[i.id];
  return n
    ? `<div class="qty"><button data-dec="${i.id}" aria-label="${esc(t('less'))}">−</button><b>${n}</b><button data-inc="${i.id}" aria-label="${esc(t('more'))}">+</button></div>`
    : `<button class="add" data-inc="${i.id}">${esc(t('add'))}</button>`;
}
function renderCats() {
  const all = [{ id: 0, name: t('all'), icon: '✨' }, ...menu.categories.map((c) => ({ ...c, name: L(c, 'name') }))];
  $('#cats').innerHTML = all.map((c) => `<button class="chip ${c.id === cat ? 'on' : ''}" data-cat="${c.id}"><span>${esc(c.icon)}</span>${esc(c.name)}</button>`).join('');
}
function renderGrid() {
  const s = q.trim().toLowerCase();
  const list = menu.items.filter((i) => (!cat || i.category_id === cat) && (!s || [i.name, i.name_az, i.name_ka, i.description, i.description_az, i.description_ka].join(' ').toLowerCase().includes(s)));
  $('#grid').innerHTML = list.length
    ? list.map((i) => `<article class="card">${pic(i)}<div class="info"><h3>${esc(L(i, 'name'))}</h3><p>${esc(L(i, 'description'))}</p><div class="buy"><span class="price">${money(i.price_cents)}</span><div class="ctl" data-ctl="${i.id}">${ctrl(i)}</div></div></div></article>`).join('')
    : `<div class="empty">${esc(t('notFound'))}</div>`;
}
function renderCart() {
  const ids = Object.keys(cart).filter((id) => find(id));
  $('#cartBody').innerHTML = ids.length
    ? ids.map((id) => { const i = find(id); return `<div class="line"><div class="t">${esc(L(i, 'name'))}<small>${money(i.price_cents)}</small></div><div class="qty"><button data-dec="${id}" aria-label="${esc(t('less'))}">−</button><b>${cart[id]}</b><button data-inc="${id}" aria-label="${esc(t('more'))}">+</button></div></div>`; }).join('')
    : `<div class="empty">${esc(t('emptyCart'))}</div>`;
  const s = money(total());
  $('#cartSum').textContent = s; $('#coSum').textContent = s;
  $('#toCheckout').disabled = !ids.length;
  $('#barCount').textContent = count() + ' ' + t('pcs'); $('#barSum').textContent = s;
  $('#cartBar').classList.toggle('show', count() > 0);
}
function renderAll() { renderGrid(); renderCart(); }
function setQty(id, n) {
  if (n <= 0) delete cart[id]; else cart[id] = Math.min(n, 50);
  persist();
  document.querySelectorAll(`[data-ctl="${id}"]`).forEach((el) => { el.innerHTML = ctrl(find(id)); });
  renderCart();
  const bar = $('#cartBar'); bar.classList.remove('bump'); void bar.offsetWidth; bar.classList.add('bump');
  if (!count()) closeAll();
}
function open(id) { $('#ov').classList.add('on'); const s = $(id); s.classList.add('on'); s.setAttribute('aria-hidden', 'false'); }
function closeAll() { $('#ov').classList.remove('on'); document.querySelectorAll('.sheet').forEach((s) => { s.classList.remove('on'); s.setAttribute('aria-hidden', 'true'); }); }
function setLang(l) {
  lang = l; try { localStorage.setItem('gg_lang', l); } catch (e) {}
  applyStatic(); renderCats(); renderAll();
}

document.addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.lang) setLang(b.dataset.lang);
  else if (b.dataset.cat !== undefined) { cat = Number(b.dataset.cat); renderCats(); renderGrid(); }
  else if (b.dataset.inc) setQty(b.dataset.inc, (cart[b.dataset.inc] || 0) + 1);
  else if (b.dataset.dec) setQty(b.dataset.dec, (cart[b.dataset.dec] || 0) - 1);
  else if (b.id === 'cartBar') open('#cartSheet');
  else if (b.id === 'toCheckout') { closeAll(); $('#coErr').textContent = ''; open('#coSheet'); }
  else if ('close' in b.dataset) closeAll();
  else if (b.id === 'okBack') { lastOk = null; $('#success').hidden = true; $('#shop').hidden = false; window.scrollTo(0, 0); }
  else if (b.id === 'retry') load();
});
$('#ov').addEventListener('click', closeAll);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeAll(); });
$('#q').addEventListener('input', (e) => { q = e.target.value; renderGrid(); });

$('#coForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target, err = $('#coErr'), btn = $('#coBtn');
  err.textContent = '';
  const el = f.elements;
  const body = {
    name: el.name.value, phone: el.phone.value, address: el.address.value, comment: el.comment.value,
    payment: el.payment.value, website: el.website.value, lang,
    items: Object.entries(cart).map(([id, qty]) => ({ id: Number(id), qty })),
  };
  btn.disabled = true; btn.textContent = t('sending');
  try {
    const r = await fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { err.textContent = t('e_' + d.code) !== 'e_' + d.code ? t('e_' + d.code) : t('e_server'); if (d.reload) await load(); return; }
    cart = {}; persist(); f.reset(); renderAll(); closeAll();
    lastOk = { id: d.id, total: d.total_cents }; applyStatic();
    $('#shop').hidden = true; $('#success').hidden = false; window.scrollTo(0, 0);
  } catch (x) {
    err.textContent = t('e_network');
  } finally { btn.disabled = false; btn.textContent = t('confirm'); }
});

/* 3D-наклон карточек и сцена в шапке (только мышь/тачпад, без reduce-motion) */
if (matchMedia('(hover:hover) and (pointer:fine)').matches && !matchMedia('(prefers-reduced-motion:reduce)').matches) {
  const pos = (el, e) => { const r = el.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * 2 - 1, ((e.clientY - r.top) / r.height) * 2 - 1]; };
  const grid = $('#grid');
  grid.addEventListener('pointermove', (e) => {
    const c = e.target.closest('.card'); if (!c) return;
    const [x, y] = pos(c, e); c.style.setProperty('--tx', x.toFixed(3)); c.style.setProperty('--ty', y.toFixed(3));
  });
  grid.addEventListener('pointerout', (e) => {
    const c = e.target.closest('.card');
    if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--tx', 0); c.style.setProperty('--ty', 0); }
  });
  const hero = $('#hero'), stage = $('#stage');
  hero.addEventListener('pointermove', (e) => { const [x, y] = pos(hero, e); stage.style.setProperty('--px', x.toFixed(3)); stage.style.setProperty('--py', y.toFixed(3)); });
  hero.addEventListener('pointerleave', () => { stage.style.setProperty('--px', 0); stage.style.setProperty('--py', 0); });
}

async function load() {
  try {
    const r = await fetch('/api/menu');
    if (!r.ok) throw new Error();
    menu = await r.json();
    for (const id of Object.keys(cart)) if (!find(id)) delete cart[id];
    persist(); renderCats(); renderAll();
  } catch (e) {
    $('#grid').innerHTML = `<div class="err">${esc(t('loadErr'))}<br><button id="retry" class="btn ghost">${esc(t('retry'))}</button></div>`;
  }
}
applyStatic();
load();
