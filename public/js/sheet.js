// The morning: your roll as a contact sheet. Circle your best three with a grease pencil.
import { pressedArt } from './flowers.js';
import { h, mount, clock } from './dom.js';
import { api } from './api.js';
import { viewer } from './viewer.js';

const MAX = 3, NS = 'http://www.w3.org/2000/svg';

export function sheetView({ event, frames, tabs }) {
  const circles = new Map(); // photo id -> { path, pts }
  const tally = h('span', { class: 'tally', role: 'status' });
  const note = h('p', { class: 'note' });
  const send = h('button', { class: 'btn', type: 'button', disabled: true }, 'Send my circles');
  const ink = document.createElementNS(NS, 'svg');
  ink.setAttribute('class', 'ink');
  ink.innerHTML = '<defs><filter id="wax" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2"/></filter></defs>';

  const slots = Math.ceil(Math.max(frames.length, 1) / 4) * 4;
  const cells = Array.from({ length: slots }, (_, i) => {
    const f = frames[i];
    if (!f) return h('div', { class: 'cell' }, h('b', {}, '\u00a0'), h('div', { class: 'blank' }));
    return h('div', { class: 'cell' }, h('b', {}, `${f.frame} ▸ ${f.frame}A`),
      h('img', { src: api.photoUrl(f.id), alt: `Frame ${f.frame}`, 'data-id': f.id, loading: 'lazy', decoding: 'async', class: event.filmLook ? 'film-look' : '', draggable: 'false' }));
  });
  const sheet = h('div', { class: 'sheet' }, h('div', { class: 'grid' }, cells), ink,
    h('div', { class: 'sheet-blooms', 'aria-hidden': 'true' }, pressedArt(160, 160, [{ x: 154, y: 154, angle: -135, seed: 5, scale: .62 }])));

  const view = h('section', { class: 'view' },
    h('div', { class: 'sheet-head' }, h('h1', {}, 'Your roll'), tally),
    frames.length ? sheet : h('p', { class: 'lede' }, 'Your roll is empty. Nothing was taken on this phone.'),
    note, h('div', { class: 'push stack' }, frames.length ? send : null, tabs));
  mount(view);

  const say = msg => { tally.textContent = `${circles.size} of ${MAX} circled`; send.disabled = false; if (msg) note.textContent = msg; };
  const refuse = msg => { tally.classList.remove('no'); void tally.offsetWidth; tally.classList.add('no'); say(msg); };

  // pencil drawing: smoothed curves from the finger's points
  const at = e => { const r = sheet.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp }; };
  const pathD = pts => {
    let s = `M${pts[0].x},${pts[0].y}`;
    for (let i = 1; i < pts.length - 1; i++) s += `Q${pts[i].x},${pts[i].y} ${(pts[i].x + pts[i + 1].x) / 2},${(pts[i].y + pts[i + 1].y) / 2}`;
    const l = pts[pts.length - 1]; return s + `L${l.x + 0.1},${l.y}`;
  };
  const fade = p => { p.classList.add('gone'); setTimeout(() => p.remove(), 450); };
  const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
  const boxes = () => { const r = sheet.getBoundingClientRect(); return [...sheet.querySelectorAll('img[data-id]')].map(el => { const b = el.getBoundingClientRect(); return { id: el.dataset.id, l: b.left - r.left, t: b.top - r.top, r: b.right - r.left, b: b.bottom - r.top }; }); };
  const centre = b => ({ x: (b.l + b.r) / 2, y: (b.t + b.b) / 2 });
  const frameNo = id => frames.find(f => f.id === id)?.frame;

  // circles already saved draw as a neat loop round their frame
  function drawSaved(id) {
    const b = boxes().find(x => x.id === id); if (!b) return;
    const c = centre(b), rx = (b.r - b.l) * 0.66, ry = (b.b - b.t) * 0.78;
    const pts = Array.from({ length: 28 }, (_, i) => { const a = i / 27 * Math.PI * 2.08; return { x: c.x + rx * Math.cos(a) * (1 + 0.04 * Math.sin(a * 3)), y: c.y + ry * Math.sin(a) }; });
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', pathD(pts)); ink.append(p);
    circles.set(id, { path: p, pts });
  }

  let pts = null, live = null;
  sheet.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    sheet.setPointerCapture(e.pointerId);
    pts = [at(e)];
    live = document.createElementNS(NS, 'path'); live.setAttribute('d', pathD(pts)); ink.append(live);
  });
  sheet.addEventListener('pointermove', e => {
    if (!pts) return;
    for (const ev of e.getCoalescedEvents?.() ?? [e]) pts.push(at(ev));
    live.setAttribute('d', pathD(pts));
  });
  sheet.addEventListener('pointercancel', () => { live?.remove(); pts = live = null; });
  sheet.addEventListener('pointerup', e => {
    if (!pts) return;
    const p = pts, stroke = live; pts = live = null;
    const xs = p.map(q => q.x), ys = p.map(q => q.y);
    const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
    if (size < 12 && e.timeStamp - p[0].t < 400) {
      stroke.remove();
      for (const [id, c] of circles) if (inside(p[0], c.pts)) { fade(c.path); circles.delete(id); return say(`Frame ${frameNo(id)} uncircled.`); }
      const hit = boxes().find(b => p[0].x >= b.l && p[0].x <= b.r && p[0].y >= b.t && p[0].y <= b.b);
      if (hit) { const f = frames.find(x => x.id === hit.id); viewer({ src: api.photoUrl(f.id), caption: `Frame ${f.frame} · ${clock(f.takenAt)}`, event }); }
      return;
    }
    const gap = Math.hypot(p[0].x - p[p.length - 1].x, p[0].y - p[p.length - 1].y);
    if (size < 28 || gap > size * 0.45) { fade(stroke); return say('Only circles count. Go all the way round a frame.'); }
    const cx = xs.reduce((a, b) => a + b) / xs.length, cy = ys.reduce((a, b) => a + b) / ys.length;
    const hits = boxes().filter(b => inside(centre(b), p)).sort((a, b) => Math.hypot(centre(a).x - cx, centre(a).y - cy) - Math.hypot(centre(b).x - cx, centre(b).y - cy));
    if (!hits.length) { fade(stroke); return say('That circle missed. Go round the middle of a frame.'); }
    const id = hits[0].id;
    if (circles.has(id)) fade(circles.get(id).path);
    else if (circles.size >= MAX) { fade(stroke); return refuse('Three is the limit. Tap inside a circle to free one up.'); }
    circles.set(id, { path: stroke, pts: p });
    say(circles.size === MAX ? 'Your three. Send them when you’re happy.' : `Frame ${frameNo(id)} circled.`);
  });

  send.addEventListener('click', async () => {
    send.disabled = true;
    try {
      await api.circle([...circles.keys()]);
      note.textContent = circles.size ? `Sent. Your circles help choose ${event.nameA} and ${event.nameB}’s album.` : 'Circles cleared.';
    } catch (err) {
      note.textContent = `Couldn’t send: ${err.message}. Try again in a moment.`;
      send.disabled = false;
    }
  });

  // place saved circles once the images have their size
  const saved = frames.filter(f => f.circled).map(f => f.id);
  const ready = () => { saved.forEach(drawSaved); tally.textContent = `${circles.size} of ${MAX} circled`; note.textContent = frames.length ? 'Draw a circle round your best three. Tap a frame to see it big.' : ''; };
  requestAnimationFrame(() => requestAnimationFrame(ready));
  addEventListener('resize', () => { if (!view.isConnected) return; const ids = [...circles.keys()]; circles.forEach(c => c.path.remove()); circles.clear(); ids.forEach(drawSaved); });
}
