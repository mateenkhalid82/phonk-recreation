import { SETS, COLORS, CATEGORIES, findSets, stepsOf } from './models.js';
import { $, $$, calm, load, save, plonk } from './util.js';

const money = (n) => `$${n}`;
const GIFTS = [25, 50, 100].map((n) => ({ id: `gift-${n}`, name: `${money(n)} gift card`, price: n }));
const sets = new Map(SETS.map((s) => [s.id, s]));
const catalogue = new Map([...SETS, ...GIFTS].map((p) => [p.id, p]));
const facts = (s) => `${s.cells.length} blocks, ages ${s.from} and up`;
const price = (s) => (s.was ? `${money(s.price)} <s aria-label="was ${money(s.was)}">${money(s.was)}</s>` : money(s.price));
const ids = (key) => new Set(load(key, Array.isArray, []).filter((id) => sets.has(id)));

function toast(text) {
  const el = $('#toast');
  el.hidePopover(); el.showPopover(); // reopening keeps it above any open dialog
  el.textContent = text;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.hidePopover(), 2400);
}

// ---------- club card
const FULL = 5, stamps = ids('plonk-stamps');
export const clubFull = () => stamps.size >= FULL;
function showCard() {
  const got = [...stamps].slice(0, FULL), left = FULL - got.length;
  $('#card').innerHTML = Array.from({ length: FULL }, (_, i) => `<li class="${got[i] ? 'got' : ''}"><span>${got[i] ? sets.get(got[i]).name : 'Empty'}</span></li>`).join('');
  $('#card-note').textContent = left ? `${left} ${left === 1 ? 'stamp' : 'stamps'} to go. Your card is kept in this browser.` : 'Card full. The gold block is waiting on your building plate.';
}
function stamp(set) {
  if (stamps.has(set.id)) return;
  stamps.add(set.id); save('plonk-stamps', [...stamps]); showCard();
  document.dispatchEvent(new Event('stamp'));
  return stamps.size === FULL ? 'Card full. You unlocked the gold block.' : `${set.name} finished. That's a new stamp on your card.`;
}

// ---------- bag
const bag = new Map(load('plonk-bag', Array.isArray, []).filter((e) => Array.isArray(e) && catalogue.has(e[0]) && Number.isInteger(e[1]) && e[1] > 0));
function showBag() {
  const items = [...bag], count = items.reduce((n, [, q]) => n + q, 0);
  $('#bag-count').textContent = count;
  $('#open-bag').setAttribute('aria-label', `Bag, ${count} ${count === 1 ? 'item' : 'items'}`);
  $('#bag-list').innerHTML = items.map(([id, q]) => {
    const p = catalogue.get(id);
    return `<li><span>${p.name}<small>${q} × ${money(p.price)}</small></span><button data-remove="${id}" aria-label="Remove one ${p.name}">Remove</button></li>`;
  }).join('');
  $('#bag-empty').hidden = count > 0;
  $('#bag-total').hidden = count === 0;
  $('#bag-total').textContent = `Total ${money(items.reduce((n, [id, q]) => n + q * catalogue.get(id).price, 0))}`;
  save('plonk-bag', items);
}
function add(id) {
  bag.set(id, (bag.get(id) ?? 0) + 1);
  showBag(); plonk(1.3); toast(`${catalogue.get(id).name} added to your bag`);
}

// ---------- saved sets
const saved = ids('plonk-saved');
const row = (s) => `<li><a href="#set/${s.id}">${s.name}<small>${facts(s)}, ${money(s.price)}</small></a></li>`;
function showSaved() {
  $('#saved-count').textContent = saved.size;
  $('#saved-list').innerHTML = [...saved].map((id) => row(sets.get(id))).join('');
  $('#saved-empty').hidden = saved.size > 0;
  for (const b of $$('[data-save]')) {
    const on = saved.has(b.dataset.save);
    b.textContent = on ? 'Saved' : 'Save'; b.setAttribute('aria-pressed', on);
    b.setAttribute('aria-label', `Save ${sets.get(b.dataset.save).name}`);
  }
  save('plonk-saved', [...saved]);
}

export function initShop(scene3d) {
  // ---------- grid and finder
  $('#sets').innerHTML = SETS.map((s) => `
    <li data-id="${s.id}"><a class="look" href="#set/${s.id}" tabindex="-1" aria-hidden="true"><canvas width="300" height="300" data-turn="${s.id}"></canvas></a>
    <h3><a href="#set/${s.id}">${s.name}</a></h3>
    <p>${facts(s)}</p><p class="price">${price(s)}${s.tag ? ` <b>${s.tag}</b>` : ''}</p>
    <div class="row"><button class="buy" data-add="${s.id}" aria-label="Add ${s.name} to bag">Add to bag</button><button class="quiet" data-save="${s.id}"></button></div></li>`).join('');
  $('#cats').innerHTML = CATEGORIES.map((c) => `<li><button data-cat="${c.id}"><canvas width="300" height="300" data-face="${c.face}" aria-hidden="true"></canvas>${c.name}</button></li>`).join('');
  $('#menu-cats').innerHTML = CATEGORIES.map((c) => `<li><a href="#shop" data-cat="${c.id}">${c.name}<small>${findSets({ cat: c.id }).length}</small></a></li>`).join('');

  const finder = $('#finder'), cards = new Map($$('#sets > li').map((li) => [li.dataset.id, li]));
  let cat = 'all';
  function filter() {
    const f = new FormData(finder);
    const found = findSets({ cat, age: +f.get('age'), under: +f.get('under'), sort: f.get('sort') });
    for (const li of cards.values()) li.hidden = true;
    for (const s of found) { const li = cards.get(s.id); li.hidden = false; $('#sets').append(li); }
    $('#found').textContent = `${found.length} ${found.length === 1 ? 'set' : 'sets'}`;
    $('#none').hidden = found.length > 0;
    for (const b of $$('#cats [data-cat]')) b.setAttribute('aria-pressed', b.dataset.cat === cat);
  }
  finder.onchange = filter;
  finder.onsubmit = (e) => e.preventDefault();
  $('#reset').onclick = () => { finder.reset(); cat = 'all'; filter(); };
  filter();

  // ---------- one listener for every repeated control
  const drawers = { '#open-bag': '#bag', '#open-saved': '#saved', '#open-saved-menu': '#saved', '#open-find': '#find' };
  for (const [button, dialog] of Object.entries(drawers)) $(button).onclick = () => { $('#menu').hidePopover(); $(dialog).showModal(); };
  for (const d of $$('.drawer')) d.addEventListener('click', (e) => { if (e.target === d || e.target.closest('a')) d.close(); });
  $('#menu').addEventListener('click', (e) => { if (e.target.closest('a')) $('#menu').hidePopover(); });
  document.addEventListener('click', (e) => {
    const { add: buy, save: keep, cat: pick, remove } = e.target.closest('[data-add], [data-save], [data-cat], [data-remove]')?.dataset ?? {};
    if (buy) add(buy);
    if (keep) { if (!saved.delete(keep)) saved.add(keep); showSaved(); plonk(saved.has(keep) ? 1.5 : 0.8); }
    if (pick) { cat = pick; if (e.target.closest('#menu')) finder.reset(); filter(); plonk(1.1); }
    if (remove) {
      if (bag.get(remove) > 1) bag.set(remove, bag.get(remove) - 1); else bag.delete(remove);
      showBag(); $('#bag-close').focus();
    }
  });
  $('#gift-form').onsubmit = (e) => { e.preventDefault(); add(`gift-${new FormData(e.target).get('amount')}`); };

  // ---------- search
  $('#query').oninput = (e) => {
    const query = e.target.value.trim(), found = query ? findSets({ query }) : [];
    $('#find-list').innerHTML = found.map(row).join('');
    $('#find-note').textContent = !query ? '' : found.length ? `${found.length} ${found.length === 1 ? 'set' : 'sets'}` : `No sets match “${query}”. Try an animal or a place.`;
  };

  // ---------- pictures, taken once from the real models
  if (scene3d) new IntersectionObserver((entries, watcher) => {
    if (!entries.some((e) => e.isIntersecting)) return;
    watcher.disconnect();
    scene3d.photograph(SETS, (id, strip) => {
      const draw = (canvas, f) => { const px = canvas.width; const ctx = canvas.getContext('2d'); ctx.clearRect(0, 0, px, px); ctx.drawImage(strip, f * px, 0, px, px, 0, 0, px, px); };
      for (const face of $$(`[data-face="${id}"]`)) draw(face, 0);
      const canvas = $(`[data-turn="${id}"]`);
      draw(canvas, 0);
      canvas.addEventListener('pointermove', (e) => {
        const box = canvas.getBoundingClientRect(), u = (e.clientX - box.left) / box.width;
        draw(canvas, Math.min(scene3d.FRAMES - 1, Math.max(0, Math.floor(u * scene3d.FRAMES))));
      });
      canvas.addEventListener('pointerleave', () => draw(canvas, 0));
    }).catch((err) => console.error('Could not draw the shop pictures', err));
  }, { rootMargin: '150% 0px' }).observe($('#shop'));

  // ---------- product page, at #set/<id>
  const page = $('#product'), range = $('#step'), playButton = $('#play'), apartButton = $('#apart');
  let viewer, set, parts, timer, fromStart = false;
  const stopBuilding = () => { clearInterval(timer); timer = 0; playButton.textContent = 'Build it'; };
  function goTo(n) {
    const total = parts.length;
    range.value = n; if (viewer) viewer.view.step = n;
    if (n <= 1) fromStart = true;
    const now = n ? parts[n - 1] : {}, count = Object.values(now).reduce((a, b) => a + b, 0);
    let note = n ? `Step ${n} of ${total}: ${count} ${count === 1 ? 'block' : 'blocks'}` : `Ready to start. ${total} steps to go.`;
    range.setAttribute('aria-valuetext', note);
    if (n === total && fromStart) { fromStart = false; note = stamp(set) ?? `${set.name} finished.`; plonk(1.6); }
    $('#step-note').textContent = note;
    $('#parts').innerHTML = Object.entries(now).map(([c, k]) => `<li style="--c:${COLORS[c]}"><span class="sr">${c}</span>${k}</li>`).join('');
  }
  const setApart = (on) => { if (viewer) viewer.view.apart = on; apartButton.setAttribute('aria-pressed', on); };
  range.oninput = () => { stopBuilding(); setApart(false); goTo(+range.value); plonk(0.7 + range.value / parts.length); };
  apartButton.onclick = () => { stopBuilding(); goTo(parts.length); setApart(!viewer.view.apart); plonk(0.7); };
  playButton.onclick = () => {
    if (timer) return stopBuilding();
    setApart(false);
    if (+range.value === parts.length) goTo(0);
    playButton.textContent = 'Pause';
    timer = setInterval(() => {
      const n = +range.value + 1;
      goTo(n); if (n < parts.length) plonk(0.7 + n / parts.length); else stopBuilding();
    }, 480);
  };

  function route() {
    const next = sets.get(location.hash.match(/^#set\/([a-z]+)$/)?.[1]);
    if (!next) { if (page.open) page.close(); return; }
    stopBuilding();
    set = next; ({ parts } = stepsOf(set.cells)); fromStart = false;
    $('#product-name').textContent = set.name;
    $('#product-text').textContent = set.text;
    $('#product-facts').innerHTML = `${facts(set)}, ${price(set)}`;
    $('#product-buy').textContent = `Add to bag, ${money(set.price)}`;
    $('#product-buy').dataset.add = $('#product-save').dataset.save = set.id;
    showSaved();
    if (!page.open) page.showModal();
    page.scrollTop = 0;
    range.max = parts.length;
    if (scene3d) { viewer ??= scene3d.createViewer($('#viewer'), { calm }); viewer.show(set); } else page.classList.add('no-3d');
    setApart(false); goTo(parts.length);
  }
  page.addEventListener('close', () => {
    stopBuilding(); viewer?.stop();
    if (location.hash.startsWith('#set/')) history.replaceState(null, '', location.pathname + location.search);
  });
  addEventListener('hashchange', route);

  const canvas = $('#viewer');
  const turn = (x, y) => { viewer.view.yaw += x; viewer.view.pitch = Math.min(1.3, Math.max(-0.15, viewer.view.pitch + y)); };
  let held = null;
  canvas.onpointerdown = (e) => { held = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = (e) => { if (held) { turn((e.clientX - held[0]) * 0.01, (e.clientY - held[1]) * 0.007); held = [e.clientX, e.clientY]; } };
  canvas.onpointerup = canvas.onpointercancel = () => { held = null; };
  canvas.onkeydown = (e) => {
    const d = { ArrowLeft: [-0.3, 0], ArrowRight: [0.3, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2] }[e.key];
    if (d) { turn(...d); e.preventDefault(); }
  };

  // ---------- the four scroll worlds sell sets too
  for (const el of $$('[data-set]')) {
    const s = sets.get(el.dataset.set);
    $('.facts', el).textContent = facts(s);
    $('.buy', el).textContent = `Add to bag, ${money(s.price)}`;
    $('.buy', el).dataset.add = s.id;
    $('.buy', el).insertAdjacentHTML('afterend', `<a class="quiet" href="#set/${s.id}">Take a closer look</a>`);
  }
  showBag(); showSaved(); showCard(); route();
  return { covering: () => page.open };
}
