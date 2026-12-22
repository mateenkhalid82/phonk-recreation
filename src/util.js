export const $ = (sel, el = document) => el.querySelector(sel);
export const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
export const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const load = (key, ok, fallback) => {
  try { const v = JSON.parse(localStorage.getItem(key)); return ok(v) ? v : fallback; } catch { return fallback; }
};
export const save = (key, v) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* private mode: keep going without saving */ } };

// every "plonk" is synthesised, so there is nothing to download
let audio, sound = load('plonk-sound', (v) => typeof v === 'boolean', true);
export function plonk(pitch = 1) {
  if (!sound) return;
  audio ??= new AudioContext();
  const t = audio.currentTime, osc = audio.createOscillator(), gain = audio.createGain();
  osc.frequency.setValueAtTime(520 * pitch, t);
  osc.frequency.exponentialRampToValueAtTime(150 * pitch, t + 0.09);
  gain.gain.setValueAtTime(0.22, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
  osc.connect(gain).connect(audio.destination);
  osc.start(t); osc.stop(t + 0.17);
}
const button = $('#sound');
const show = () => { button.textContent = sound ? 'Sound on' : 'Sound off'; button.setAttribute('aria-pressed', sound); };
button.onclick = () => { sound = !sound; save('plonk-sound', sound); show(); plonk(); };
show();
