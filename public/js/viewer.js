// One photo, big, as a print. It grows out of the frame you tapped and goes back into it;
// swipe sideways for the next one, down to close. The film look and date are drawn over the original, which never changes.
import { h, stampText } from './dom.js';
import { showFilm, filmUrl, filmVideo, filmBlob } from './film.js';
import { api, slug } from './api.js';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE = 'cubic-bezier(.2, .8, .2, 1)';
const RING = 'M61 11C31 6 7 30 6 64c-1 35 21 57 47 56 27-1 43-27 42-58C94 30 74 9 45 15';

/**
 * items: [{ id, src, small, caption, at, live, negative, mine, picked, circles }]
 * from: a function returning the element a photo came from, by index, for the opening and closing move.
 * src, small and live may be functions, for photos that need the couple's key. actions: more buttons, [{ label(item), run(item, button, close) }].
 * picks: true in the album (circles go to the server), or a function (item, on) that says whether the circle was allowed.
 */
export function viewer({ items, index = 0, event, from = () => null, picks = false, onPick, actions = [] }) {
  let i = index, seq = 0;
  const stage = h('div', { class: 'v-stage' });
  const count = h('span', { class: 'v-count' });
  const close = h('button', { type: 'button', class: 'v-do', onclick: () => shut() }, 'Close');
  const save = h('button', { type: 'button', class: 'v-do', onclick: () => keep() }, 'Save');
  const ring = h('button', { type: 'button', class: 'v-ring', 'aria-pressed': 'false', onclick: () => pick() });
  const val = v => Promise.resolve(typeof v === 'function' ? v() : v);
  const more = actions.map(a => { const b = h('button', { type: 'button', class: `v-do${a.danger ? ' danger' : ''}`, onclick: () => Promise.resolve(a.run(items[i], b, () => shut())).then(r => { if (r !== false) paintRing(); }) }); return b; });
  const box = h('div', { class: 'viewer', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Photo', tabindex: '-1' },
    h('div', { class: 'v-top' }, count, close), stage, h('div', { class: 'v-bottom' }, save, more, picks ? ring : null));

  function print(item) {
    const on = event.filmLook && !item.negative, look = item.negative ? 'negative' : '';
    const pic = h('div', { class: 'pic' });
    const still = h('img', { alt: item.caption, class: look, draggable: 'false' });
    const el = h('div', { class: 'print' }, pic, h('p', { class: 'v-cap' }, item.caption));
    // the small copy is already on screen somewhere, so it shows at once; the full one replaces it when it's ready
    showFilm(still, item.small || item.src, on, { lazy: false }).then(() => {
      if (still.naturalWidth > 1) el.style.setProperty('--ar', still.naturalWidth / still.naturalHeight);
      if (!item.live) val(item.src).then(s => filmUrl(s, on, 2048)).then(async u => { const full = new Image(); full.src = u; await full.decode(); still.src = u; }).catch(() => {});
    });
    pic.append(still);
    if (item.live) val(item.live).then(live => pic.append(...[filmVideo(h('video', { src: live, autoplay: true, muted: true, loop: true, playsinline: true, class: `clip ${look}`, 'aria-hidden': 'true' }), on)].flat()));
    if (event.dateStamp && item.at && !item.negative) pic.append(h('span', { class: 'stamp' }, stampText(item.at)));
    const ink = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    ink.setAttribute('viewBox', '0 0 100 126'); ink.setAttribute('preserveAspectRatio', 'none'); ink.setAttribute('class', `v-ink${item.picked ? ' drawn' : ''}`);
    ink.innerHTML = `<path pathLength="1" d="${RING}"/>`;
    pic.append(ink);
    return el;
  }

  let current;
  function show(dir = 0) {
    const item = items[i], old = current;
    current = print(item);
    stage.append(current);
    if (dir && old) {
      const move = { duration: calm() ? 0 : 320, easing: EASE, fill: 'both' };
      old.animate([{}, { transform: `translateX(${-dir * 115}vw) rotate(${-dir * 4}deg)` }], move).finished.then(() => old.remove(), () => old.remove());
      current.animate([{ transform: `translateX(${dir * 115}vw) rotate(${dir * 4}deg)` }, { transform: 'none' }], { ...move, fill: 'backwards' });
    } else old?.remove();
    count.textContent = items.length > 1 ? `${i + 1} of ${items.length}` : '';
    paintRing();
    for (const n of [items[i + 1], items[i - 1]]) if (n) val(n.small || n.src).then(s => filmUrl(s, event.filmLook && !n.negative)).catch(() => {});   // the neighbours, ready before the swipe
  }
  const go = d => { if (!items[i + d]) return settle(); i += d; show(d); };

  function paintRing() {
    const it = items[i];
    save.hidden = !!it.negative;
    more.forEach((b, k) => { b.textContent = actions[k].label(it); delete b.dataset.sure; });
    ring.hidden = picks === true && !!it.mine;
    ring.setAttribute('aria-pressed', String(!!it.picked));
    ring.textContent = it.picked ? `Circled${it.circles > 1 ? `, with ${it.circles - 1} other${it.circles > 2 ? 's' : ''}` : ''}` : it.circles ? `Circle it (${it.circles} so far)` : 'Circle it';
  }
  async function pick() {
    const it = items[i], on = !it.picked;
    if (typeof picks === 'function') {
      if (!picks(it, on)) { ring.textContent = 'Three is the limit'; setTimeout(paintRing, 1800); return; }
      it.picked = on;
      current.querySelector('.v-ink').classList.toggle('drawn', on);
      return paintRing();
    }
    it.picked = on; it.circles += on ? 1 : -1;
    current.querySelector('.v-ink').classList.toggle('drawn', on);
    navigator.vibrate?.(12);
    paintRing(); onPick?.(it);
    try { it.circles = (await api.pick(it.id, on)).circles; } catch { it.picked = !on; it.circles += on ? -1 : 1; current.querySelector('.v-ink').classList.toggle('drawn', !on); }
    paintRing(); onPick?.(it);
  }
  // iPhone's share sheet has "Save Image"; elsewhere it downloads
  async function keep() {
    const it = items[i];
    save.disabled = true; save.textContent = 'Saving';
    try {
      const blob = (event.filmLook && await filmBlob(await val(it.src), 2048)) || await (await fetch(await val(it.src), { credentials: 'same-origin' })).blob();
      const file = new File([blob], `${slug}-${i + 1}.jpg`, { type: 'image/jpeg' });
      if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else { const a = h('a', { href: URL.createObjectURL(blob), download: file.name }); document.body.append(a); a.click(); a.remove(); }
      save.textContent = 'Save';
    } catch (err) { save.textContent = err?.name === 'AbortError' ? 'Save' : 'Try again'; }
    save.disabled = false;
  }

  // the move between the grid and the big print
  function hop(el, open) {
    const src = el?.isConnected && el.getBoundingClientRect(), pic = current.querySelector('.pic').getBoundingClientRect();
    if (calm() || !src || !src.width || src.bottom < 0 || src.top > innerHeight) return current.animate(open ? [{ opacity: 0, transform: 'scale(.94)' }, {}] : [{}, { opacity: 0, transform: 'scale(.94)' }], { duration: calm() ? 1 : 200, easing: 'ease-out', fill: open ? 'none' : 'forwards' });
    const k = src.width / pic.width, dx = src.left + src.width / 2 - (pic.left + pic.width / 2), dy = src.top + src.height / 2 - (pic.top + pic.height / 2);
    const away = { transform: `translate(${dx}px, ${dy}px) scale(${k})` };
    return current.animate(open ? [away, { transform: 'none' }] : [{}, away], { duration: open ? 380 : 260, easing: EASE, fill: open ? 'none' : 'forwards' });
  }
  let closing = false;
  function shut() {
    if (closing) return;
    closing = true; seq++;
    removeEventListener('keydown', keys); removeEventListener('popstate', gone);
    box.classList.remove('on');
    hop(from(i), false).finished.finally(() => { box.remove(); back?.focus?.({ preventScroll: true }); });
  }
  const gone = () => { box.remove(); removeEventListener('keydown', keys); removeEventListener('popstate', gone); };
  const keys = e => { if (e.key === 'Escape') shut(); else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); };

  // fingers: sideways turns to the next photo, down puts it back
  let start = null;
  const settle = () => { current.style.transition = 'transform 260ms'; current.style.transform = ''; };
  stage.addEventListener('pointerdown', e => { if (e.button > 0) return; start = { x: e.clientX, y: e.clientY }; stage.setPointerCapture(e.pointerId); current.style.transition = 'none'; });
  stage.addEventListener('pointermove', e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.abs(dx) > Math.abs(dy)) current.style.transform = `translateX(${items[i + (dx < 0 ? 1 : -1)] ? dx : dx / 4}px) rotate(${dx / 60}deg)`;
    else if (dy > 0) current.style.transform = `translateY(${dy}px) scale(${1 - dy / 1600})`;
  });
  stage.addEventListener('pointerup', e => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y; start = null;
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) { if (!e.composedPath().includes(current)) { const hit = current.getBoundingClientRect(); if (e.clientX < hit.left || e.clientX > hit.right || e.clientY < hit.top || e.clientY > hit.bottom) return shut(); } return settle(); }
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 56) { current.style.transition = ''; return go(dx < 0 ? 1 : -1); }
    if (dy > 90 && dy > Math.abs(dx)) return shut();
    settle();
  });
  stage.addEventListener('pointercancel', () => { start = null; settle(); });

  const back = document.activeElement;
  document.body.append(box);
  show();
  addEventListener('keydown', keys); addEventListener('popstate', gone);
  requestAnimationFrame(() => { box.classList.add('on'); hop(from(i), true); });
  box.focus({ preventScroll: true });
}
