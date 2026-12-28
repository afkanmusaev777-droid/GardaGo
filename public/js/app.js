'use strict';
const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (c) => (c / 100).toFixed(2).replace(/\.00$/, '') + ' ₾';
const safeUrl = (u) => (/^(https:\/\/|\/)/.test(u || '') ? u : '');
const hex = (h) => (/^#[0-9a-fA-F]{6}$/.test(h || '') ? h : '#FF6A00');
const P = (d) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const IC = {
  search: P('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'), pin: P('<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>'),
  home: P('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>'), bag: P('<path d="M5 8h14l-1 12H6L5 8z"/><path d="M9 8a3 3 0 0 1 6 0"/>'),
  back: P('<path d="m15 5-7 7 7 7"/>'), plus: P('<path d="M12 5v14M5 12h14"/>'), minus: P('<path d="M5 12h14"/>'), close: P('<path d="M6 6l12 12M18 6 6 18"/>'),
  check: P('<path d="m5 12 5 5 9-10"/>'), clock: P('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'), moto: P('<circle cx="6" cy="17" r="3"/><circle cx="18" cy="17" r="3"/><path d="M9 17h6l-3-8h-3M14 9h3l1 5"/>'),
  dish: P('<path d="M4 13h16a8 8 0 0 1-16 0z"/><path d="M12 5v3M3 13h18"/>'), nav: P('<path d="m4 11 16-7-7 16-2-7-7-2z"/>'),
};

let lang = (() => {
  try { const s = localStorage.getItem('gg_lang'); if (LANGS.includes(s)) return s; } catch (e) {}
  const n = (navigator.language || '').slice(0, 2).toLowerCase();
  return LANGS.includes(n) ? n : 'ru';
})();
const t = (k, v) => { let s = (I18N[lang] && I18N[lang][k]) || I18N.ru[k] || k; if (v) for (const x in v) s = s.replace('{' + x + '}', v[x]); return s; };
const L = (o, f) => (lang !== 'ru' && o[f + '_' + lang]) || o[f];
const rd = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } };
const wr = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

let restaurants = null, menus = {}, cart = rd('gg_cart2', { slug: '', lines: {} }), loc = rd('gg_loc', null);
let kind = 'all', q = '', mq = '', cat = 0, cur = null, view = 'home', idem = '', lastOk = null;
const count = () => Object.values(cart.lines).reduce((a, b) => a + b, 0);
const saveCart = () => wr('gg_cart2', cart);
const feeText = (r) => (r.delivery_fee_cents ? money(r.delivery_fee_cents) : t('free'));
const cuisine = (r) => String(r.cuisine || '').split(',').filter(Boolean).map((c) => I18N[lang].cu[c] || I18N.ru.cu[c] || c).slice(0, 3).join(' · ');

async function api(url, opt) {
  const r = await fetch(url, opt); const d = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(d.error || 'error'); e.data = d; e.status = r.status; throw e; }
  return d;
}
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { el.hidden = true; }, 4200); }

function logo(r, cls) {
  const u = safeUrl(r.logo_url);
  return u ? `<img class="lg ${cls || ''}" src="${esc(u)}" alt="${esc(r.name)}" loading="lazy" decoding="async" data-ph="${esc(r.name.charAt(0))}">` : `<span class="lg ph ${cls || ''}">${esc(r.name.charAt(0))}</span>`;
}
document.addEventListener('error', (e) => {
  const im = e.target; if (!im || im.tagName !== 'IMG' || !im.dataset.ph) return;
  const s = document.createElement('span'); s.className = im.className + ' ph'; s.textContent = im.dataset.ph; im.replaceWith(s);
}, true);

/* ---------- навигация ---------- */
function go(path) { if (path !== location.pathname + location.search) history.pushState({}, '', path); route(); window.scrollTo(0, 0); }
function route() {
  const m = location.pathname.match(/^\/restaurant\/([a-z0-9-]+)\/?$/);
  closeSheet();
  if (m) showRestaurant(m[1], new URLSearchParams(location.search).get('preview') === '1'); else showHome();
}
window.addEventListener('popstate', route);

/* ---------- главная ---------- */
async function showHome() {
  view = 'home'; cur = null; document.title = t('title');
  $('#view').innerHTML = `<section class="hero"><p class="eyebrow">Gardabani · გარდაბანი</p><h1>${esc(t('greet'))}</h1>
    <label class="search">${IC.search}<input id="q" type="search" placeholder="${esc(t('search'))}" aria-label="${esc(t('search'))}" value="${esc(q)}" autocomplete="off"></label>
    <button class="locbtn ${loc ? 'ok' : ''}" data-act="loc" type="button">${IC.pin}<span>${esc(loc ? t('locOn') : t('shareLoc'))}</span></button>
    <div class="chips" id="kinds"></div></section><section class="list" id="rlist"><div class="sk"></div><div class="sk"></div></section>`;
  chrome();
  if (!restaurants) {
    try { restaurants = (await api('/api/restaurants')).restaurants; } catch (e) { $('#rlist').innerHTML = errBox(); return; }
  }
  if (view !== 'home') return;
  renderKinds(); renderList();
}
const errBox = () => `<div class="empty">${IC.dish}<h2>${esc(t('loadErr'))}</h2><button class="btn ghost" style="width:auto;display:inline-flex;padding:0 24px" data-act="retry">${esc(t('retry'))}</button></div>`;
function renderKinds() {
  const ks = ['all', ...new Set((restaurants || []).map((r) => r.kind))];
  $('#kinds').innerHTML = ks.length > 2 ? ks.map((k) => `<button class="chip ${k === kind ? 'on' : ''}" data-k="${k}">${esc(k === 'all' ? t('kindAll') : t('kind_' + k))}</button>`).join('') : '';
}
function renderList() {
  const s = q.trim().toLowerCase();
  const list = (restaurants || []).filter((r) => (kind === 'all' || r.kind === kind) && (!s || (r.name + ' ' + cuisine(r) + ' ' + t('kind_' + r.kind)).toLowerCase().includes(s)));
  if (!restaurants.length) { $('#rlist').innerHTML = `<div class="empty">${IC.dish}<h2>${esc(t('noRest'))}</h2><p>${esc(t('noRestText'))}</p></div>`; return; }
  $('#rlist').innerHTML = list.length ? list.map(card).join('') : `<div class="empty"><h2>${esc(t('notFound'))}</h2></div>`;
}
function card(r) {
  const cv = safeUrl(r.cover_url);
  return `<a class="rc ${r.is_open ? '' : 'off'}" href="/restaurant/${esc(r.slug)}" data-link style="--acc:${hex(r.accent)};--acc2:${hex(r.accent2)}">
    <div class="cov">${cv ? `<img src="${esc(cv)}" alt="" loading="lazy">` : ''}<span class="st ${r.is_open ? 'on' : 'off'}">${esc(t(r.is_open ? 'open' : 'closed'))}</span></div>
    <div class="rb">${logo(r)}<div class="rt"><h3>${esc(r.name)}</h3><p>${esc(t('kind_' + r.kind))}${cuisine(r) ? ' · ' + esc(cuisine(r)) : ''}</p></div></div>
    <div class="rm"><span>${IC.moto}${esc(t('fee'))}: ${esc(feeText(r))}</span>${r.min_order_cents ? `<span>${IC.bag}${esc(t('min'))}: ${esc(money(r.min_order_cents))}</span>` : ''}</div></a>`;
}

/* ---------- страница заведения ---------- */
async function loadMenu(slug, preview) {
  if (menus[slug] && !preview) return menus[slug];
  const d = await api('/api/menu?restaurant=' + encodeURIComponent(slug) + (preview ? '&preview=1' : ''));
  menus[slug] = d; return d;
}
async function showRestaurant(slug, preview) {
  view = 'rest'; cat = 0; mq = '';
  $('#view').innerHTML = '<div class="sk" style="margin-top:20px;height:260px"></div>'; chrome();
  try { cur = await loadMenu(slug, preview); } catch (e) {
    $('#view').innerHTML = e.status === 404 ? `<div class="empty"><h2>${esc(t('e_restaurant'))}</h2><a class="btn" style="width:auto;display:inline-flex;padding:0 26px;margin-top:14px" href="/" data-link>${esc(t('backHome'))}</a></div>` : errBox();
    return;
  }
  renderRest();
}
function renderRest() {
  const r = cur.restaurant, cv = safeUrl(r.cover_url); document.title = r.name + ' — GardaGo';
  const desc = L(r, 'description');
  $('#view').innerHTML = `<div class="rp" style="--acc:${hex(r.accent)};--acc2:${hex(r.accent2)}">
    <div class="top">${cv ? `<img class="cv" src="${esc(cv)}" alt="">` : ''}<button class="ibtn" data-act="home" aria-label="${esc(t('back'))}">${IC.back}</button></div>
    <div class="rinfo">${logo(r)}<h1>${esc(r.name)}</h1>${desc ? `<p>${esc(desc)}</p>` : ''}
      <div class="badges"><span class="${r.is_open ? 'on' : 'off'}">${IC.clock}${esc(t(r.is_open ? 'open' : 'closed'))}</span><span>${IC.moto}${esc(t('fee'))}: ${esc(feeText(r))}</span>${r.min_order_cents ? `<span>${IC.bag}${esc(t('min'))}: ${esc(money(r.min_order_cents))}</span>` : ''}${r.hours_text ? `<span>${esc(r.hours_text)}</span>` : ''}</div></div>
    ${r.status !== 'active' ? `<div class="note">${esc(t('preview'))}</div>` : ''}${!r.is_open ? `<div class="note err">${esc(t('closedBanner'))}</div>` : ''}
    <div class="mtools"><label class="search">${IC.search}<input id="mq" type="search" placeholder="${esc(t('searchMenu'))}" aria-label="${esc(t('searchMenu'))}" autocomplete="off"></label>
      <div class="chips" id="cats"></div></div><div id="mlist"></div></div>`;
  renderCats(); renderItems();
}
function renderCats() {
  $('#cats').innerHTML = cur.categories.length > 1 ? [{ id: 0, name: t('kindAll') }, ...cur.categories.map((c) => ({ id: c.id, name: L(c, 'name') }))].map((c) => `<button class="chip ${c.id === cat ? 'on' : ''}" data-cat="${c.id}">${esc(c.name)}</button>`).join('') : '';
}
function ctrl(i, open) {
  const n = cart.slug === cur.restaurant.slug ? cart.lines[i.id] || 0 : 0;
  if (n) return `<div class="qty"><button data-dec="${i.id}" aria-label="${esc(t('less'))}">${IC.minus}</button><b>${n}</b><button data-inc="${i.id}" aria-label="${esc(t('more'))}">${IC.plus}</button></div>`;
  return `<button class="plus" data-inc="${i.id}" aria-label="${esc(t('add'))}" ${open ? '' : 'disabled'}>${IC.plus}</button>`;
}
function renderItems() {
  const s = mq.trim().toLowerCase(), open = !!cur.restaurant.is_open;
  const list = cur.items.filter((i) => (!cat || i.category_id === cat) && (!s || [i.name, i.name_az, i.name_ka, i.description].join(' ').toLowerCase().includes(s)));
  $('#mlist').innerHTML = !cur.items.length ? `<div class="empty">${IC.dish}<h2>${esc(t('noMenu'))}</h2></div>` : list.length ? list.map((i) => {
    const u = safeUrl(i.image_url), d = L(i, 'description');
    return `<article class="itm"><div class="itx"><h3>${esc(L(i, 'name'))}</h3>${d ? `<p>${esc(d)}</p>` : ''}<span class="pr">${money(i.price_cents)}</span></div>
      <div class="itv">${u ? `<img src="${esc(u)}" alt="${esc(L(i, 'name'))}" loading="lazy" decoding="async">` : `<div class="ph2">${IC.dish}</div>`}<div class="ctl">${ctrl(i, open)}</div></div></article>`;
  }).join('') : `<div class="empty"><h2>${esc(t('notFound'))}</h2></div>`;
}

/* ---------- корзина ---------- */
function add(id) {
  const slug = cur.restaurant.slug;
  if (!cur.restaurant.is_open) return;
  if (cart.slug && cart.slug !== slug && count() > 0) {
    openSheet(`<div class="sbody" style="padding-top:26px"><h2 style="margin-bottom:8px">${esc(t('newCartTitle'))}</h2><p style="color:var(--mut);margin-bottom:20px">${esc(t('newCartText'))}</p>
      <button class="btn" data-act="newcart" data-id="${id}">${esc(t('newCartYes'))}</button><button class="btn ghost" data-act="close">${esc(t('newCartNo'))}</button></div>`);
    return;
  }
  setQty(id, (cart.slug === slug ? cart.lines[id] || 0 : 0) + 1, slug);
}
function setQty(id, n, slugArg) {
  const slug = slugArg || cart.slug;
  if (cart.slug !== slug) cart = { slug, lines: {} };
  if (n <= 0) delete cart.lines[id]; else cart.lines[id] = Math.min(n, 50);
  if (!count()) cart = { slug: '', lines: {} };
  saveCart(); if (view === 'rest') renderItems(); chrome(); if ($('#sheet').classList.contains('on') && $('#sheet').dataset.k === 'cart') renderCartSheet();
}
function cartData() {
  const m = menus[cart.slug]; if (!m) return null;
  const lines = Object.entries(cart.lines).map(([id, qty]) => ({ i: m.items.find((x) => x.id === Number(id)), qty })).filter((l) => l.i);
  const sub = lines.reduce((s, l) => s + l.i.price_cents * l.qty, 0), r = m.restaurant;
  return { m, r, lines, sub, fee: r.delivery_fee_cents, total: sub + r.delivery_fee_cents };
}
async function openCart() {
  if (!count()) { openSheet(`<header><h2>${esc(t('cart'))}</h2><button class="x" data-act="close" aria-label="${esc(t('close'))}">${IC.close}</button></header><div class="sbody"><div class="empty">${IC.bag}<h2>${esc(t('emptyCart'))}</h2><p>${esc(t('emptyCartText'))}</p></div></div>`, 'cart0'); return; }
  openSheet('<div class="sbody"><div class="sk"></div></div>', 'cart');
  try { await loadMenu(cart.slug); } catch (e) { closeSheet(); toast(t('loadErr')); return; }
  renderCartSheet();
}
function renderCartSheet() {
  const c = cartData(); if (!c || !c.lines.length) { cart = { slug: '', lines: {} }; saveCart(); chrome(); closeSheet(); return; }
  const below = c.sub < c.r.min_order_cents, ok = c.r.is_open && !below;
  $('#sheet').innerHTML = `<header><div style="display:flex;gap:10px;align-items:center">${logo(c.r)}<h2>${esc(c.r.name)}</h2></div><button class="x" data-act="close" aria-label="${esc(t('close'))}">${IC.close}</button></header>
    <div class="sbody">${c.lines.map((l) => `<div class="ln"><div class="t">${esc(L(l.i, 'name'))}<small>${money(l.i.price_cents)}</small></div><div class="qty" style="--acc:${hex(c.r.accent)}"><button data-dec="${l.i.id}" aria-label="${esc(t('less'))}">${IC.minus}</button><b>${l.qty}</b><button data-inc="${l.i.id}" aria-label="${esc(t('more'))}">${IC.plus}</button></div></div>`).join('')}
      ${!c.r.is_open ? `<div class="note err">${esc(t('closedBanner'))}</div>` : ''}${below ? `<div class="note">${esc(t('minNote', { min: money(c.r.min_order_cents) }))}</div>` : ''}</div>
    <div class="sfoot"><div class="row"><span>${esc(t('sub'))}</span><span>${money(c.sub)}</span></div><div class="row"><span>${esc(t('fee'))}</span><span>${esc(feeText(c.r))}</span></div>
      <div class="row tot"><span>${esc(t('total'))}</span><span>${money(c.total)}</span></div><button class="btn" data-act="checkout" ${ok ? '' : 'disabled'}>${esc(t('checkout'))}</button></div>`;
}

/* ---------- оформление, геолокация ---------- */
function locHtml() {
  return `<div class="locrow"><button type="button" class="locbtn ${loc ? 'ok' : ''}" style="margin:0" data-act="loc">${IC.pin}<span>${esc(loc ? t('locOn') : t('shareLoc'))}</span></button>${loc ? `<a href="https://www.google.com/maps?q=${loc.lat},${loc.lng}" target="_blank" rel="noopener">${IC.nav}${esc(t('openMap'))}</a>` : ''}</div>`;
}
function shareLocation() {
  if (!navigator.geolocation) { toast(t('locErr')); return; }
  navigator.geolocation.getCurrentPosition((p) => {
    loc = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6) }; wr('gg_loc', loc);
    toast(t('locOn')); chrome();
    const lr = $('#locslot'); if (lr) lr.innerHTML = locHtml();
    const hb = $('.hero .locbtn'); if (hb) { hb.classList.add('ok'); hb.lastChild.textContent = t('locOn'); }
  }, (e) => toast(e && e.code === 1 ? t('locDenied') : t('locErr')), { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 });
}
function checkout() {
  const c = cartData(); if (!c) return;
  idem = (crypto.randomUUID ? crypto.randomUUID() : Date.now() + '-' + Math.random().toString(16).slice(2)) + '';
  const saved = rd('gg_form', {});
  $('#sheet').dataset.k = 'co';
  $('#sheet').innerHTML = `<header><h2>${esc(t('order'))}</h2><button class="x" data-act="close" aria-label="${esc(t('close'))}">${IC.close}</button></header>
    <form id="co" novalidate style="display:contents"><div class="sbody">
      <div class="fld"><label for="fN">${esc(t('name'))}</label><input id="fN" name="name" autocomplete="name" maxlength="60" value="${esc(saved.name || '')}" required></div>
      <div class="fld"><label for="fP">${esc(t('phone'))}</label><input id="fP" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="+995 5XX XXX XXX" maxlength="20" value="${esc(saved.phone || '')}" required></div>
      <div id="locslot">${locHtml()}</div>
      <div class="fld"><label for="fA">${esc(t('address'))}</label><input id="fA" name="address" autocomplete="street-address" maxlength="200" placeholder="${esc(t('addrPh'))}" value="${esc(saved.address || '')}" required></div>
      <div class="fld"><label for="fC">${esc(t('comment'))}</label><textarea id="fC" name="comment" rows="2" maxlength="300"></textarea></div>
      <div class="fld"><label>${esc(t('pay'))}</label><div class="pay" style="${c.r.accepts_card ? '' : 'grid-template-columns:1fr'}"><label><input type="radio" name="payment" value="cash" checked>${esc(t('cash'))}</label>${c.r.accepts_card ? `<label><input type="radio" name="payment" value="card">${esc(t('card'))}</label>` : ''}</div></div>
      <input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><p id="err" class="msg" role="alert"></p></div>
    <div class="sfoot"><div class="row tot"><span>${esc(t('total'))}</span><span>${money(c.total)}</span></div><button class="btn" id="cob" type="submit">${esc(t('confirm'))}</button></div></form>`;
}
document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'co') return; e.preventDefault();
  const el = e.target.elements, err = $('#err'), btn = $('#cob'); err.textContent = '';
  wr('gg_form', { name: el.name.value, phone: el.phone.value, address: el.address.value });
  const body = { restaurant: cart.slug, name: el.name.value, phone: el.phone.value, address: el.address.value, comment: el.comment.value, payment: el.payment.value, website: el.website.value, lang, idem,
    lat: loc ? loc.lat : null, lng: loc ? loc.lng : null, items: Object.entries(cart.lines).map(([id, qty]) => ({ id: Number(id), qty })) };
  btn.disabled = true; btn.textContent = t('sending');
  try {
    const d = await api('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    cart = { slug: '', lines: {} }; saveCart(); lastOk = { id: d.id, sum: d.total_cents, r: d.restaurant || '' }; closeSheet(); showOk(); chrome();
  } catch (x) {
    const dd = x.data || {}; let m = dd.code ? t('e_' + dd.code, { min: money(dd.min || 0) }) : t('e_network');
    if (m === 'e_' + dd.code) m = t('e_server');
    if (!x.status) m = t('e_network');
    err.textContent = m;
    if (dd.reload && cart.slug) { delete menus[cart.slug]; loadMenu(cart.slug).then((d2) => { if (cur && cur.restaurant.slug === cart.slug) { cur = d2; renderItems(); } }).catch(() => {}); }
  } finally { btn.disabled = false; btn.textContent = t('confirm'); }
});
function showOk() {
  view = 'ok'; history.pushState({}, '', '/');
  $('#view').innerHTML = `<section class="ok"><div class="tick">${IC.check}</div><h1>${esc(t('okTitle', { id: lastOk.id }))}</h1><p>${esc(t('okText', { r: lastOk.r, sum: money(lastOk.sum) }))}</p><a class="btn" href="/" data-link>${esc(t('backHome'))}</a></section>`;
  window.scrollTo(0, 0);
}

/* ---------- оболочка ---------- */
function openSheet(html, k) { const s = $('#sheet'); s.innerHTML = html; s.dataset.k = k || ''; s.classList.add('on'); s.setAttribute('aria-hidden', 'false'); $('#ov').classList.add('on'); }
function closeSheet() { $('#sheet').classList.remove('on'); $('#sheet').setAttribute('aria-hidden', 'true'); $('#ov').classList.remove('on'); }
function chrome() {
  const n = count(), c = cartData();
  $('#tHome').innerHTML = IC.home + `<span>${esc(t('tabHome'))}</span>`; $('#tHome').classList.toggle('on', view === 'home');
  $('#tLoc').innerHTML = IC.pin + `<span>${esc(t('tabLoc'))}</span>`; $('#tLoc').classList.toggle('on', !!loc);
  $('#tCart').innerHTML = IC.bag + `<span>${esc(t('cart'))}</span>` + (n ? `<i class="bdg">${n}</i>` : '');
  const bar = $('#cbar'); bar.hidden = !n || view === 'ok';
  if (n) bar.innerHTML = `<span>${esc(t('cart'))} · ${n}</span><span>${c ? money(c.sub) : ''}</span>`;
  document.documentElement.lang = lang; $('#lang').value = lang;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('a[data-link]');
  if (a && !e.metaKey && !e.ctrlKey) { e.preventDefault(); go(a.getAttribute('href')); return; }
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.inc) { if (view === 'rest' && !$('#sheet').classList.contains('on')) add(Number(d.inc)); else setQty(Number(d.inc), (cart.lines[d.inc] || 0) + 1); }
  else if (d.dec) setQty(Number(d.dec), (cart.lines[d.dec] || 0) - 1);
  else if (d.cat !== undefined) { cat = Number(d.cat); renderCats(); renderItems(); }
  else if (d.k) { kind = d.k; renderKinds(); renderList(); }
  else if (d.act === 'cart') openCart();
  else if (d.act === 'loc') shareLocation();
  else if (d.act === 'close') closeSheet();
  else if (d.act === 'home') go('/');
  else if (d.act === 'checkout') checkout();
  else if (d.act === 'retry') route();
  else if (d.act === 'newcart') { cart = { slug: cur.restaurant.slug, lines: {} }; closeSheet(); setQty(Number(d.id), 1, cart.slug); }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'q') { q = e.target.value; renderList(); } else if (e.target.id === 'mq') { mq = e.target.value; renderItems(); }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeSheet(); });
$('#lang').addEventListener('change', (e) => { lang = e.target.value; wr('gg_lang', lang); document.title = t('title'); if (view === 'ok') showOk(); else if (view === 'rest' && cur) renderRest(); else showHome(); chrome(); });
function net() { const o = $('#off'); o.hidden = navigator.onLine; o.textContent = t('offline'); }
addEventListener('online', net); addEventListener('offline', net);
net(); route();
if (cart.slug && count()) loadMenu(cart.slug).then(chrome).catch(() => {});
