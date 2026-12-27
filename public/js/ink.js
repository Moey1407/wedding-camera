// Real handwriting: a sheet of paper you write on with a finger, and the same strokes drawn again wherever the note appears.
// A stroke is a flat list of whole numbers, [x, y, x, y, …], on a sheet 1000 wide and 560 high.
import { h } from './dom.js';

const W = 1000, H = 560, SVG = 'http://www.w3.org/2000/svg';

/** A pen line through the points: curved between them, a dot for a single tap. */
function line(p) {
  if (p.length < 4) return `M${p[0]} ${p[1]}h.01`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2} ${(p[i + 1] + p[i + 3]) / 2}`;
  return `${d}L${p.at(-2)} ${p.at(-1)}`;
}
function sheet(strokes, box) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', box || `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'handwriting');
  for (const s of strokes) svg.append(path(s));
  return svg;
}
function path(s) { const p = document.createElementNS(SVG, 'path'); p.setAttribute('d', line(s)); return p; }

/** A saved note for the newspaper: its outline as path data, trimmed to the writing. k is how much of the card it filled. */
export function inkShape(strokes) {
  const xs = strokes.flatMap(s => s.filter((_, i) => i % 2 === 0)), ys = strokes.flatMap(s => s.filter((_, i) => i % 2));
  const x = Math.min(...xs) - 6, y = Math.min(...ys) - 6, w = Math.max(...xs) - x + 6;
  return { x, y, w, h: Math.max(...ys) - y + 6, k: w / W, d: strokes.map(line) };
}

/** A saved note as a picture, trimmed to the writing. */
export function inkPicture(strokes, label) {
  const xs = strokes.flatMap(s => s.filter((_, i) => i % 2 === 0)), ys = strokes.flatMap(s => s.filter((_, i) => i % 2));
  const x = Math.min(...xs) - 14, y = Math.min(...ys) - 14, w = Math.max(...xs) - x + 14, t = Math.max(...ys) - y + 14;
  const svg = sheet(strokes, `${x} ${y} ${w} ${t}`);
  svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label);
  svg.style.setProperty('--w', w / W);   // small writing stays small
  return svg;
}

/** The paper itself. strokes() gives what was written. */
export function inkPad({ hint, onWrite }) {
  const all = [], svg = sheet([]);
  const pad = h('div', { class: 'ink-pad' }, h('span', { class: 'ink-hint', 'aria-hidden': 'true' }, hint), svg);
  let now = null, el = null;
  const at = e => { const b = pad.getBoundingClientRect(); return [Math.round((e.clientX - b.left) / b.width * W), Math.round((e.clientY - b.top) / b.height * H)].map((v, i) => Math.max(0, Math.min(i ? H : W, v))); };
  pad.addEventListener('pointerdown', e => {
    if (e.button > 0 || all.length >= 220) return;
    e.preventDefault(); pad.setPointerCapture(e.pointerId);
    now = at(e); el = path(now); svg.append(el); all.push(now);
    pad.classList.add('written'); onWrite?.();
  });
  pad.addEventListener('pointermove', e => {
    if (!now) return;
    for (const c of e.getCoalescedEvents?.() ?? [e]) { const [x, y] = at(c); if (Math.hypot(x - now.at(-2), y - now.at(-1)) > 5 && now.length < 800) now.push(x, y); }
    el.setAttribute('d', line(now));
  });
  for (const n of ['pointerup', 'pointercancel']) pad.addEventListener(n, () => { now = null; });
  return { el: pad, strokes: () => all, clear: () => { all.length = 0; svg.replaceChildren(); pad.classList.remove('written'); } };
}
