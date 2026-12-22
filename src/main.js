import '@fontsource/bagel-fat-one/latin.css';
import '@fontsource-variable/gabarito/wght.css';
import './style.css';
import { SETS, COLORS, word, present, plate, plus as plusSign, plinths, heap, stageAt } from './models.js';
import { $, $$, calm, load, save, plonk } from './util.js';
import { initShop, clubFull } from './shop.js';

const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

// ---------- scenes, in page order
const model = { rx: 0.2, ry: -0.45, ox: 0.04, oy: 0, fw: 0.5, fh: 0.6 };
const small = { ox: 0, oy: 0.03, fw: 0.72, fh: 0.4 };
const cells = Object.fromEntries(SETS.map((s) => [s.id, s.cells]));
const stages = [
  { bg: '#c9b6ff', ink: '#24104a', buddy: 'tangerine', cells: word(['PLONK']), narrowCells: word(['PLO', 'NK']), pose: { rx: 0.16, ry: -0.12, ox: 0, oy: 0.08, fw: 0.84, fh: 0.5 }, narrowPose: { fw: 0.84, oy: 0.12 } },
  { bg: '#93d9ff', ink: '#24104a', buddy: 'pink', cells: cells.whale, pose: { ...model, ry: 0.5 }, narrowPose: small },
  { bg: '#c8ee62', ink: '#24104a', buddy: 'tangerine', cells: cells.snail, pose: { ...model, ry: 0.35 }, narrowPose: small },
  { bg: '#35167c', ink: '#fff1cf', buddy: 'butter', cells: cells.toadstool, pose: { ...model, rx: 0.12 }, narrowPose: small },
  { bg: '#ff8748', ink: '#24104a', buddy: 'grape', cells: cells.toaster, pose: model, narrowPose: small },
  { bg: '#ffc2e0', ink: '#24104a', buddy: 'mint', crew: true, cells: plinths, pose: { rx: 0.14, ry: 0, ox: 0, oy: -0.2, fw: 0.76, fh: 0.22 }, narrowPose: { fw: 0.9, oy: -0.06 } },
  { bg: '#8fe8cb', ink: '#24104a', buddy: 'pink', play: true, cells: plate, pose: { rx: 0.55, ry: 0.7, ox: 0.14, oy: -0.16, fw: 0.4, fh: 9 }, narrowPose: { ox: 0, oy: -0.06, fw: 0.66 } },
  { bg: '#f4efff', ink: '#24104a', buddy: 'tangerine', hide: true, cells: plate, pose: { rx: 0.5, ry: 2, ox: 0, oy: 0, fw: 0.4, fh: 9 } },
  { bg: '#ffa3cf', ink: '#24104a', buddy: 'mint', cells: present, pose: { rx: 0.3, ry: -0.6, ox: 0.22, oy: 0, fw: 0.34, fh: 0.62 }, narrowPose: { ox: 0, oy: 0.18, fw: 0.6, fh: 0.3 } },
  { bg: '#b7c6ff', ink: '#24104a', buddy: 'tangerine', cells: plusSign, pose: { rx: 0.12, ry: -0.55, ox: 0.25, oy: 0, fw: 0.3, fh: 0.52 }, narrowPose: { ox: 0, oy: 0.25, fw: 0.42, fh: 0.24 } },
  { bg: '#24104a', ink: '#fff1cf', buddy: 'lime', cells: heap, pose: { rx: 0.15, ry: 0, ox: 0, oy: -0.3, fw: 1.15, fh: 0.6 }, narrowPose: { fw: 1.7 } },
];
const sections = $$('[data-scene]');
const PLAY = stages.findIndex((s) => s.play);

// ---------- layout and scroll
let layout = [];
const measure = () => { layout = sections.map((el) => ({ top: el.offsetTop, height: el.offsetHeight })); };
measure();
new ResizeObserver(measure).observe(document.body);

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, t) => `rgb(${rgb(a).map((v, i) => Math.round(v + (rgb(b)[i] - v) * t))})`;
const names = $$('.name');
let shown = -1;
function paint(stage) {
  const i = Math.min(Math.floor(stage), stages.length - 1), t = stage - i, next = stages[Math.min(i + 1, stages.length - 1)];
  document.body.style.backgroundColor = mix(stages[i].bg, next.bg, Math.min(1, Math.max(0, (t - 0.3) / 0.4)));
  const near = t > 0.5 ? i + 1 : i;
  if (near !== shown) { shown = near; document.body.classList.toggle('in-shop', !!stages[near].hide); document.body.style.setProperty('--ink', stages[near].ink); document.body.style.setProperty('--paper', stages[near].bg); }
  // giant names slide in from opposite sides, behind the blocks
  for (const el of names) {
    const d = stage - el.dataset.at;
    el.style.visibility = Math.abs(d) < 0.95 ? 'visible' : 'hidden';
    const slide = calm ? 0 : Math.sign(d) * Math.max(0, Math.abs(d) - 0.05) * 125;
    if (calm) el.style.opacity = Math.abs(d) < 0.5 ? 1 : 0;
    el.children[0].style.transform = `translateX(${-slide}vw)`;
    el.children[1].style.transform = `translateX(${slide}vw)`;
  }
}

// ---------- 3D
let world, scene3d;
try {
  scene3d = await import('./scene.js');
  world = scene3d.createWorld($('#world'), stages, { calm, finePointer });
} catch (err) {
  console.error('3D is unavailable, showing the flat page', err);
  document.body.classList.add('flat');
}

let stage = stageAt(scrollY, innerHeight, layout), last = performance.now();
function frame(now) {
  const dt = Math.min(0.04, (now - last) / 1000); last = now;
  const goal = stageAt(scrollY, innerHeight, layout);
  stage = calm || Math.abs(goal - stage) < 0.0005 ? goal : stage + (goal - stage) * (1 - Math.exp(-dt * 7));
  paint(stage);
  if (!shop.covering()) world?.update(stage, dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
addEventListener('resize', () => { measure(); world?.resize(); });

// ---------- pointer
const plus = $('#plus');
if (finePointer) document.documentElement.classList.add('has-plus');
addEventListener('pointermove', (e) => {
  if (world) {
    const x = (e.clientX / innerWidth) * 2 - 1, y = 1 - (e.clientY / innerHeight) * 2, pt = world.pointer;
    if (pt.inside) pt.speed += Math.hypot(x - pt.x, y - pt.y) * 4;
    pt.x = x; pt.y = y; pt.inside = e.pointerType === 'mouse';
    pt.busy = !!e.target.closest?.('a, button, label, input, dialog');
  }
  const over = e.target.closest?.('a, button, label');
  plus.style.translate = `${e.clientX}px ${e.clientY}px`;
  plus.classList.toggle('over', !!over);
  plus.classList.add('on');
});
document.documentElement.addEventListener('pointerleave', () => { plus.classList.remove('on'); if (world) world.pointer.inside = false; });

// knock a model over: click anywhere on a scene that isn't a control
for (const el of $$('[data-knock]')) el.addEventListener('click', (e) => {
  if (!world || e.target.closest('a, button, label')) return;
  world.burst(); world.hop(); plonk(0.7);
});
$('#tidy').onclick = () => { scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' }); plonk(); };

// ---------- shop
const shop = initShop(world ? scene3d : null);

const LINES = [
  'Pip waters the plastic plants every single day.',
  'Odette has read the instructions. All of them. Twice.',
  'Gus runs cold, builds slowly and finishes everything.',
  'Mr Lark lost one block in 1998 and still brings it up.',
  'Bean is in charge of snacks and knocking things over.',
];
$$('[data-crew]').forEach((b, i) => {
  const say = () => { $('#crew-line').textContent = LINES[i]; };
  b.onpointerenter = say;
  b.onclick = () => { say(); world?.hop(i); plonk(0.8 + i * 0.12); };
});

// ---------- build your own
if (world) {
  const { play } = world, area = $('#plate'), count = $('#block-count');
  const starter = [[4, 0, 4], [5, 0, 4], [4, 0, 5], [5, 0, 5], [4, 1, 4], [5, 1, 4], [4, 2, 4]].map((b, i) => [...b, ['grape', 'pink', 'tangerine'][b[1]] ?? 'grape']);
  const valid = (v) => Array.isArray(v) && v.length <= world.maxBlocks && v.every((b) => Array.isArray(b) && b.slice(0, 3).every(Number.isInteger) && world.fits(b) && Object.hasOwn(COLORS, b[3]));
  play.blocks = load('plonk-build', valid, starter);
  const past = [];
  const refresh = () => {
    world.showPlaced(); save('plonk-build', play.blocks);
    count.textContent = `${play.blocks.length} ${play.blocks.length === 1 ? 'block' : 'blocks'} on the plate`;
    $('#undo').disabled = !past.length; $('#clear').disabled = !play.blocks.length;
  };
  const change = (next) => { past.push(play.blocks); if (past.length > 200) past.shift(); play.blocks = next; refresh(); };
  const act = () => {
    const t = play.target;
    if (!t) return;
    if (play.removing) {
      if (t.hit) { change(play.blocks.filter((b) => b !== t.hit)); plonk(0.6); }
    } else if (world.fits(t.next) && !world.taken(t.next) && play.blocks.length < world.maxBlocks) {
      play.pop = 1;
      change([...play.blocks, [...t.next, play.color]]);
      plonk(0.8 + t.next[1] * 0.12);
    }
  };
  const swatches = $('#swatches');
  swatches.innerHTML += ['tangerine', 'pink', 'grape', 'sky', 'mint', 'lime', 'butter', 'white'].map((c, i) =>
    `<label style="--c:${COLORS[c]}"><input type="radio" name="colour" value="${c}" ${i ? '' : 'checked'}><span class="sr">${c}</span></label>`).join('');
  // the gold block belongs to people with a full club card
  const showGold = () => {
    if (!clubFull() || $('[value=gold]', swatches)) return;
    swatches.insertAdjacentHTML('beforeend', `<label style="--c:${COLORS.gold}"><input type="radio" name="colour" value="gold"><span class="sr">gold</span></label>`);
  };
  document.addEventListener('stamp', showGold); showGold();
  swatches.onchange = (e) => { play.color = e.target.value; setRemoving(false); plonk(1.2); };
  const setRemoving = (on) => { play.removing = on; $('#remove').setAttribute('aria-pressed', on); };
  setRemoving(false);
  $('#remove').onclick = () => setRemoving(!play.removing);
  $('#undo').onclick = () => { if (past.length) { play.blocks = past.pop(); refresh(); plonk(0.6); } };
  $('#clear').onclick = () => { change([]); plonk(0.5); };

  let down = null;
  const point = (e) => { world.pointer.x = (e.clientX / innerWidth) * 2 - 1; world.pointer.y = 1 - (e.clientY / innerHeight) * 2; };
  area.addEventListener('pointerdown', (e) => { if (e.button === 0) { down = { x: e.clientX, orbit: play.orbit, moved: false }; area.setPointerCapture(e.pointerId); } });
  area.addEventListener('pointermove', (e) => {
    if (down && Math.abs(e.clientX - down.x) > 7) down.moved = true;
    if (down?.moved) { play.orbit = down.orbit + (e.clientX - down.x) * 0.008; play.active = false; play.target = null; } else { play.active = true; }
  });
  area.addEventListener('pointerup', (e) => {
    if (!down) return;
    const tapped = !down.moved; down = null;
    play.active = e.pointerType === 'mouse'; point(e);
    // aim right away: a lifted finger counts as leaving before the next frame
    if (tapped) { world.aimNow(); act(); }
    if (!play.active) play.target = null;
  });
  area.addEventListener('pointercancel', () => { down = null; play.active = false; play.target = null; });
  area.addEventListener('pointerleave', () => { play.active = false; play.target = null; });

  // keyboard: arrows choose a column, Enter drops a block on top of it
  const at = [2, 2];
  const aimKeys = () => {
    play.active = false;
    const column = play.blocks.filter((b) => b[0] === at[0] && b[2] === at[1]).sort((a, b) => b[1] - a[1])[0];
    play.target = { hit: column ?? null, next: [at[0], column ? column[1] + 1 : 0, at[1]] };
  };
  area.addEventListener('keydown', (e) => {
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (step) { at[0] = Math.min(9, Math.max(0, at[0] + step[0])); at[1] = Math.min(9, Math.max(0, at[1] + step[1])); aimKeys(); }
    else if (e.key === 'Enter' || e.key === ' ') { aimKeys(); act(); aimKeys(); }
    else return;
    e.preventDefault();
  });
  area.addEventListener('blur', () => { play.target = null; });
  refresh();
}

if (import.meta.env.DEV) window.plonk = { world, get stage() { return stage; }, PLAY };
