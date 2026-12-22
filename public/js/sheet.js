// The morning: your roll as a contact sheet on a lightbox.
// Draw round your best three with a grease pencil; each one lifts off as a print and settles at the top.
// Press and hold a frame for a loupe, like checking a real contact sheet. Tap one to see it big and circle it there.
// Circles save as you go.
import { h, mount, clock } from './dom.js';
import { api, slug } from './api.js';
import { viewer } from './viewer.js';
import { showFilm, filmUrl } from './film.js';
import { originalsZip, download } from './exports.js';

const MAX = 3, NS = 'http://www.w3.org/2000/svg', HOLD = 320;
const buzz = ms => navigator.vibrate?.(ms);   // Android buzzes; iPhone browsers don't allow it

const SEEN = `developed:${slug}`;
/** Has this phone already watched its roll develop? */
export const seenRoll = () => { try { return localStorage.getItem(SEEN) === '1'; } catch { return false; } };

export function sheetView({ event, frames, tabs }) {
  const circles = new Map(); // photo id -> { path, pts }, in the order they were circled
  const status = h('p', { class: 'sheet-status', role: 'status' });
  const ink = document.createElementNS(NS, 'svg');
  ink.setAttribute('class', 'ink');
  ink.innerHTML = '<defs><filter id="wax" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="3" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2"/></filter></defs>';

  const shown = new Map(); // photo id -> a promise that settles when its picture is up
  const cells = frames.map(f => {
    const img = h('img', { alt: `Frame ${f.frame}`, 'data-id': f.id, draggable: 'false', role: 'button', tabindex: '0', onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); look(f.id); } } });
    shown.set(f.id, showFilm(img, api.photoUrl(f.id, true), event.filmLook, { lazy: false }));
    return h('div', { class: 'cell' }, img, h('b', {}, String(f.frame)), f.live ? h('span', { class: 'live-mark' }, 'LIVE') : null);
  });
  const loupe = h('div', { class: 'loupe', 'aria-hidden': 'true' });
  // a short roll gets bigger frames, so the sheet always fills the screen
  const cols = frames.length <= 4 ? 2 : frames.length <= 12 ? 3 : 4;
  const sheet = h('div', { class: 'lightbox' }, h('div', { class: 'grid', style: `--cols:${cols}` }, cells), ink, loupe);

  // your three: prints that land here as you circle
  const prints = h('div', { class: 'prints' });
  const share = h('button', { class: 'share', type: 'button', hidden: true, onclick: () => shareThree() }, 'Share my three');
  const shelf = h('div', { class: 'shelf', hidden: true }, prints, share);

  const view = h('section', { class: 'view roll' },
    h('header', { class: 'roll-head' },
      h('h1', {}, 'Your roll'), status),
    shelf,
    frames.length ? sheet : h('p', { class: 'lede' }, 'Your roll is empty. Nothing was taken on this phone.'),
    frames.length ? h('button', { class: 'quiet', type: 'button', onclick: async e => {
      const b = e.currentTarget; b.disabled = true; say('Getting your photos…');
      try {
        const z = await originalsZip(frames.map(f => ({ ...f, by: 'me' })), async id => (await fetch(api.photoUrl(id), { credentials: 'same-origin' })).blob(), (i, n) => say(`Packing ${i} of ${n}…`));
        download(z, `${slug}-my-roll.zip`); say(count());
      } catch { say('Couldn’t download right now. Try again.'); }
      b.disabled = false;
    } }, 'Download my roll') : null,
    tabs);
  mount(view);
  // if one of this guest's frames made the paper's front page, say so first
  api.paper().then(p => {
    const mine = p.stories.slice(0, 4).find(s => s.mine);
    if (!mine) return;
    const link = h('a', { class: 'front-page', href: `/e/${slug}/paper`, onclick: e => { e.preventDefault(); history.pushState(null, '', `/e/${slug}/paper`); dispatchEvent(new PopStateEvent('popstate')); } },
      h('b', {}, `Your frame ${mine.frame} made the ${p.stories[0].id === mine.id ? 'front page' : 'paper'}`), h('span', {}, 'Read it'));
    view.querySelector('.roll-head').after(link);
  }).catch(() => {});

  const frameOf = id => frames.find(f => f.id === id);
  const say = text => { status.textContent = text; };
  const count = () => circles.size === MAX ? 'Your three. Saved.' : circles.size ? `${circles.size} of ${MAX} circled, saved.` : `${frames.length} frames. Draw round your best three.`;

  // saving: quietly, a moment after the last change
  let saving = null;
  const save = () => {
    clearTimeout(saving);
    saving = setTimeout(async () => {
      try { await api.circle([...circles.keys()]); say(count()); }
      catch { say('No signal. Your circles will save when you’re back online.'); setTimeout(save, 4000); }
    }, 350);
  };

  // pencil drawing: smoothed curves from the finger's points
  const at = e => { const r = sheet.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: e.timeStamp }; };
  const pathD = pts => {
    let s = `M${pts[0].x},${pts[0].y}`;
    for (let i = 1; i < pts.length - 1; i++) s += `Q${pts[i].x},${pts[i].y} ${(pts[i].x + pts[i + 1].x) / 2},${(pts[i].y + pts[i + 1].y) / 2}`;
    const l = pts[pts.length - 1]; return s + `L${l.x + 0.1},${l.y}`;
  };
  const fade = p => { p.classList.add('gone'); setTimeout(() => p.remove(), 450); };
  const inside = (p, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a.y > p.y) !== (b.y > p.y) && p.x < (b.x - a.x) * (p.y - a.y) / (b.y - a.y) + a.x) c = !c; } return c; };
  const boxes = () => { const r = sheet.getBoundingClientRect(); return [...sheet.querySelectorAll('img[data-id]')].map(el => { const b = el.getBoundingClientRect(); return { id: el.dataset.id, el, l: b.left - r.left, t: b.top - r.top, r: b.right - r.left, b: b.bottom - r.top }; }); };
  const centre = b => ({ x: (b.l + b.r) / 2, y: (b.t + b.b) / 2 });
  const hitAt = p => boxes().find(b => p.x >= b.l && p.x <= b.r && p.y >= b.t && p.y <= b.b);

  // a neat loop round a frame, for saved circles and tap-to-circle
  function loopRound(b) {
    const c = centre(b), rx = (b.r - b.l) * 0.66, ry = (b.b - b.t) * 0.6;
    const pts = Array.from({ length: 28 }, (_, i) => { const a = i / 27 * Math.PI * 2.08 - .3; return { x: c.x + rx * Math.cos(a) * (1 + 0.04 * Math.sin(a * 3)), y: c.y + ry * Math.sin(a) }; });
    const p = document.createElementNS(NS, 'path'); p.setAttribute('d', pathD(pts)); ink.append(p);
    return { path: p, pts };
  }

  function circle(id, mark, { quiet = false } = {}) {
    circles.set(id, mark);
    addPrint(id, !quiet);
    if (!quiet) { buzz(14); save(); }
    say(count());
  }
  function uncircle(id) {
    fade(circles.get(id).path);
    circles.delete(id);
    prints.querySelector(`[data-id="${id}"]`)?.remove();
    settle();
    save();
    say(`Frame ${frameOf(id).frame} uncircled.`);
  }

  // one frame, big: you can circle it there too, which is easier than drawing for some
  function look(id) {
    const items = frames.map(f => ({ id: f.id, src: api.photoUrl(f.id), small: api.photoUrl(f.id, true), caption: `Frame ${f.frame}, ${clock(f.takenAt)}`, at: f.takenAt, live: f.live ? api.liveUrl(f.id) : null, picked: circles.has(f.id) }));
    viewer({ items, index: frames.findIndex(f => f.id === id), event, from: n => sheet.querySelector(`img[data-id="${items[n].id}"]`), picks: (it, on) => {
      if (!on) { uncircle(it.id); return true; }
      if (circles.size >= MAX) { refuse(); return false; }
      circle(it.id, loopRound(boxes().find(b => b.id === it.id)));
      return true;
    } });
  }

  // the print lifts off the sheet and settles on the shelf
  function addPrint(id, fly) {
    const f = frameOf(id);
    const pic = h('img', { alt: '' });
    showFilm(pic, api.photoUrl(id, true), event.filmLook, { lazy: false });
    const print = h('button', { class: 'print-mini', type: 'button', 'data-id': id, 'aria-label': `Frame ${f.frame}, one of your three`, onclick: () => look(id) },
      pic, h('span', {}, String(f.frame)));
    prints.append(print);
    settle();
    if (!fly || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const from = sheet.querySelector(`img[data-id="${id}"]`).getBoundingClientRect(), to = print.getBoundingClientRect();
    const ghost = h('img', { src: sheet.querySelector(`img[data-id="${id}"]`).src, alt: '', class: 'flyer' });
    ghost.style.cssText = `left:${from.left}px;top:${from.top}px;width:${from.width}px;height:${from.height}px`;
    document.body.append(ghost);
    print.style.visibility = 'hidden';
    requestAnimationFrame(() => requestAnimationFrame(() => {
      ghost.style.cssText = `left:${to.left + 6}px;top:${to.top + 6}px;width:${to.width - 12}px;height:${to.width - 12}px;transform:rotate(${print.dataset.tilt}deg)`;
      ghost.classList.add('flying');
      setTimeout(() => { print.style.visibility = ''; ghost.remove(); }, 620);
    }));
  }
  // each print sits a little differently, like real prints dropped on a table
  function settle() {
    shelf.hidden = circles.size === 0;
    share.hidden = circles.size < MAX;
    [...prints.children].forEach((p, i) => { p.dataset.tilt = [-2.2, 1.4, -0.8][i]; p.style.transform = `rotate(${p.dataset.tilt}deg)`; });
  }

  // the loupe: press and hold a frame and a magnifier follows your finger
  function showLoupe(p) {
    const b = hitAt(p);
    if (!b) { loupe.classList.remove('on'); return; }
    const zoom = 2.6, size = 132;
    const fx = (p.x - b.l) / (b.r - b.l), fy = (p.y - b.t) / (b.b - b.t);
    loupe.style.cssText = `left:${p.x - size / 2}px;top:${p.y - size - 28}px;background-image:url("${b.el.src}");background-size:${(b.r - b.l) * zoom}px ${(b.b - b.t) * zoom}px;background-position:${-(fx * (b.r - b.l) * zoom - size / 2)}px ${-(fy * (b.b - b.t) * zoom - size / 2)}px`;
    loupe.classList.add('on');
  }

  // On a phone the sheet is taller than the screen, so up and down scrolls the page as usual. A stroke that sets off
  // sideways (how most people start a circle, at the top) draws, and so does anything while the loupe is up.
  let first = null;
  sheet.addEventListener('touchstart', e => { const t = e.touches[0]; first = { x: t.clientX, y: t.clientY, mine: null }; }, { passive: true });
  sheet.addEventListener('touchmove', e => {
    if (!first) return;
    const t = e.touches[0];
    if (first.mine === null) first.mine = holding || Math.abs(t.clientX - first.x) > Math.abs(t.clientY - first.y) * .8;
    if (first.mine && e.cancelable) e.preventDefault();
  }, { passive: false });

  let pts = null, live = null, holding = false, holdTimer = null;
  sheet.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    sheet.setPointerCapture(e.pointerId);
    pts = [at(e)]; holding = false;
    live = document.createElementNS(NS, 'path'); live.setAttribute('d', pathD(pts)); ink.append(live);
    clearTimeout(holdTimer);
    holdTimer = setTimeout(() => { if (pts && pts.length < 4) { holding = true; live?.remove(); live = null; buzz(8); showLoupe(pts[pts.length - 1]); } }, HOLD);
  });
  sheet.addEventListener('pointermove', e => {
    if (!pts) return;
    const p = at(e);
    if (holding) return showLoupe(p);
    const moved = Math.hypot(p.x - pts[0].x, p.y - pts[0].y) > 8;
    if (!moved && pts.length < 2) return;
    if (moved) clearTimeout(holdTimer);
    for (const ev of e.getCoalescedEvents?.() ?? [e]) pts.push(at(ev));
    live?.setAttribute('d', pathD(pts));
  });
  const end = () => { clearTimeout(holdTimer); loupe.classList.remove('on'); };
  sheet.addEventListener('pointercancel', () => { end(); live?.remove(); pts = live = null; holding = false; });
  sheet.addEventListener('pointerup', e => {
    end();
    if (!pts) return;
    const p = pts, stroke = live; pts = live = null;
    if (holding) { holding = false; return; }
    const xs = p.map(q => q.x), ys = p.map(q => q.y);
    const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));

    if (size < 12 && e.timeStamp - p[0].t < HOLD) {   // a tap
      stroke?.remove();
      const hit = hitAt(p[0]);
      if (!hit) return;
      return look(hit.id);
    }
    const gap = Math.hypot(p[0].x - p[p.length - 1].x, p[0].y - p[p.length - 1].y);
    if (size < 28 || gap > size * 0.45) { fade(stroke); return say('Only circles count. Go all the way round a frame.'); }
    const cx = xs.reduce((a, b) => a + b) / xs.length, cy = ys.reduce((a, b) => a + b) / ys.length;
    const hits = boxes().filter(b => inside(centre(b), p)).sort((a, b) => Math.hypot(centre(a).x - cx, centre(a).y - cy) - Math.hypot(centre(b).x - cx, centre(b).y - cy));
    if (!hits.length) { fade(stroke); return say('That circle missed. Go round the middle of a frame.'); }
    const id = hits[0].id;
    if (circles.has(id)) { fade(stroke); return; }
    if (circles.size >= MAX) { fade(stroke); return refuse(); }
    circle(id, { path: stroke, pts: p });
  });
  const refuse = () => { status.classList.remove('no'); void status.offsetWidth; status.classList.add('no'); buzz([10, 60, 10]); say('Three is the limit. Tap a circled frame to take its circle back.'); };

  // "my three", as a picture sized for WhatsApp Status
  async function shareThree() {
    share.disabled = true;
    try {
      const W = 1080, H = 1920, c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
      g.fillStyle = '#F4F2EC'; g.fillRect(0, 0, W, H);
      await document.fonts.load('10px Gloock'); await document.fonts.load('italic 10px Newsreader');
      g.fillStyle = '#1F2A20'; g.textAlign = 'center';
      g.font = '96px Gloock, Georgia, serif'; g.fillText(event.nameA, W / 2, 230);
      g.fillStyle = '#5E7558'; g.font = 'italic 100px Newsreader, Georgia, serif'; g.fillText(`& ${event.nameB}`, W / 2, 340);
      const imgs = await Promise.all([...circles.keys()].map(id => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; filmUrl(api.photoUrl(id), event.filmLook, 1400).then(u => { im.src = u; }, no); })));
      const spots = [[110, 470, 520, -3], [470, 760, 500, 2.5], [150, 1150, 480, -1.5]];
      imgs.forEach((im, i) => {
        const [x, y, w, a] = spots[i], hgt = w * 4 / 3;
        g.save(); g.translate(x + w / 2, y + hgt / 2); g.rotate(a * Math.PI / 180);
        g.shadowColor = 'rgba(31,42,32,.22)'; g.shadowBlur = 30; g.shadowOffsetY = 12;
        g.fillStyle = '#fff'; g.fillRect(-w / 2 - 22, -hgt / 2 - 22, w + 44, hgt + 92);
        g.shadowColor = 'transparent';
        const s = Math.max(w / im.width, hgt / im.height), sw = w / s, sh = hgt / s;
        g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, -w / 2, -hgt / 2, w, hgt);
        g.restore();
      });
      g.fillStyle = '#6d7669'; g.font = '34px Newsreader, Georgia, serif'; g.fillText('my three, from their wedding camera', W / 2, H - 120);
      g.font = '28px system-ui, sans-serif'; g.fillStyle = '#9aa196'; g.fillText(`taken on ${location.host}`, W / 2, H - 70);   // a quiet credit, for the next couple
      const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
      const file = new File([blob], `${slug}-my-three.jpg`, { type: 'image/jpeg' });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = h('a', { href: URL.createObjectURL(blob), download: file.name }); document.body.append(a); a.click(); a.remove(); }
    } catch (err) { if (err?.name !== 'AbortError') say('Couldn’t make the picture. Try again.'); }
    share.disabled = false;
  }

  // the morning reveal: the first time you open your developed roll, frames come up one after another,
  // like prints in a developing tray, with the ones you circled last
  const seen = seenRoll();
  try { localStorage.setItem(SEEN, '1'); } catch { /* private mode: reveal every time */ }
  const saved = frames.filter(f => f.circled).map(f => f.id);
  if (!seen && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const imgs = [...sheet.querySelectorAll('img[data-id]')];
    const order = [...imgs.filter(i => !saved.includes(i.dataset.id)), ...imgs.filter(i => saved.includes(i.dataset.id))];
    imgs.forEach(i => i.classList.add('undeveloped'));
    // each frame waits for its own picture, then takes its turn in the tray
    order.forEach((img, k) => Promise.all([shown.get(img.dataset.id), new Promise(r => setTimeout(r, 700 + k * 150))]).then(() => img.classList.remove('undeveloped')));
  }

  // place saved circles once the images have their size
  const ready = () => { saved.forEach(id => { const b = boxes().find(x => x.id === id); if (b) circle(id, loopRound(b), { quiet: true }); }); say(count()); };
  requestAnimationFrame(() => requestAnimationFrame(ready));   // frames have a fixed shape, so circles can be placed before the pictures arrive
  let width = innerWidth;   // iPhone's toolbars change the height all the time; only a new width moves the frames
  addEventListener('resize', function redraw() {
    if (!view.isConnected) return removeEventListener('resize', redraw);
    if (innerWidth === width) return;
    width = innerWidth;
    const ids = [...circles.keys()];
    circles.forEach(c => c.path.remove()); circles.clear(); prints.replaceChildren();
    ids.forEach(id => { const b = boxes().find(x => x.id === id); if (b) circle(id, loopRound(b), { quiet: true }); });
  });
}
