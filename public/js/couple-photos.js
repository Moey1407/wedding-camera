// The couple's photos: filter them, open one, choose several at once, and the private hour.
import { h, clock, day, plural } from './dom.js';
import { showFilm, filmUrl } from './film.js';
import { viewer } from './viewer.js';
import { admin, smallOf, status } from './couple-kit.js';

const memo = fn => { let v; return () => v ||= fn(); };
const times = n => n === 1 ? 'once' : `${n} times`;

export function photosPage(event) {
  const grid = h('div', { class: 'photos' }), count = h('p', { class: 'hint', role: 'status' }), bar = h('div', { class: 'pickbar', hidden: true });
  const filters = h('div', { class: 'filters', role: 'group', 'aria-label': 'Show' });
  const who = h('select', { class: 'who', 'aria-label': 'Photos by', onchange: () => { by = who.value; paint(); } });
  const choose = h('button', { class: 'quiet', type: 'button', onclick: () => choosing(!on) }, 'Select');
  let list = [], show = 'all', by = '', on = false;
  const picked = new Set(), cells = new Map();
  const SHOW = { all: ['All', () => true], circled: ['Circled', p => p.circles > 0], hidden: ['Hidden', p => p.hidden] };

  const visible = () => { const out = list.filter(p => SHOW[show][1](p) && (!by || (p.by || 'A guest') === by)); return show === 'circled' ? out.sort((a, b) => b.circles - a.circles) : out; };
  function cell(p) {
    if (cells.has(p.id)) return cells.get(p.id);
    const img = h('img', { alt: `Photo by ${p.by || 'a guest'}, ${clock(p.takenAt)}` });
    showFilm(img, () => smallOf(p.id), event.filmLook);
    const el = h('button', { type: 'button', class: 'shot', onclick: () => on ? toggle(p) : big(p) }, img, h('span', { class: 'shot-by' }, h('span', {}, p.by || 'A guest'), h('span', { class: 'shot-c' })));
    cells.set(p.id, el);
    return el;
  }
  function paint() {
    const now = visible();
    filters.replaceChildren(...Object.entries(SHOW).map(([k, [label, test]]) => h('button', { type: 'button', 'aria-pressed': String(k === show), onclick: () => { show = k; paint(); } }, `${label} ${list.filter(test).length}`)));
    count.textContent = now.length ? '' : list.length ? 'Nothing here yet.' : 'Photos land here as guests take them.';
    grid.replaceChildren(...now.map(cell));
    for (const p of now) {
      const el = cell(p); el.classList.toggle('is-hidden', !!p.hidden); el.classList.toggle('is-picked', picked.has(p.id));
      if (on) el.setAttribute('aria-pressed', String(picked.has(p.id))); else el.removeAttribute('aria-pressed');
      el.querySelector('.shot-c').textContent = p.hidden ? 'hidden' : p.circles ? `circled ${times(p.circles)}` : '';
    }
    const n = picked.size, any = [...picked].map(id => list.find(p => p.id === id));
    bar.hidden = !on;
    bar.replaceChildren(h('span', {}, n ? plural(n, 'photo') : 'Tap photos to choose them'),
      h('button', { type: 'button', disabled: !n, onclick: () => hide(any, !any.every(p => p.hidden)) }, n && any.every(p => p.hidden) ? 'Show' : 'Hide'),
      h('button', { type: 'button', disabled: !n, onclick: () => keep(any) }, 'Save'),
      h('button', { type: 'button', disabled: !n, class: 'danger', onclick: e => remove(any, e.currentTarget) }, 'Delete'));
  }
  const choosing = v => { on = v; picked.clear(); choose.textContent = v ? 'Done' : 'Select'; grid.classList.toggle('choosing', v); paint(); };
  const toggle = p => { picked.has(p.id) ? picked.delete(p.id) : picked.add(p.id); paint(); };

  async function hide(some, hidden) {
    try { for (const p of some) if (!!p.hidden !== hidden) { await admin.hide(p.id, hidden); p.hidden = hidden; } status.textContent = `${plural(some.length, 'photo')} ${hidden ? 'hidden from guests' : 'back in the album'}.`; }
    catch (err) { status.textContent = err.message; }
    if (on) choosing(false); else paint();
  }
  async function keep(some) {
    status.textContent = `Getting ${plural(some.length, 'photo')}.`;
    try {
      const { givePhotos } = await import('./exports.js');
      await givePhotos(some, admin.blob, event); status.textContent = 'Done.'; choosing(false);
    } catch (err) { status.textContent = `Couldn’t save: ${err.message}`; }
  }
  // deleting can't be undone, so it takes a second tap that says so
  async function remove(some, b) {
    if (b.dataset.sure !== '1') { b.dataset.sure = '1'; b.textContent = `Delete ${some.length} for good?`; return false; }
    try { for (const p of some) { await admin.remove(p.id); list = list.filter(x => x !== p); } status.textContent = `${plural(some.length, 'photo')} deleted.`; }
    catch (err) { status.textContent = err.message; }
    if (on) choosing(false); else paint();
    return true;
  }
  function big(p) {
    const now = visible();
    history.pushState(history.state, '');   // the phone's back button closes the photo
    viewer({ event, index: now.indexOf(p), from: i => cells.get(now[i]?.id),
      items: now.map(x => ({ p: x, id: x.id, small: () => smallOf(x.id), src: memo(() => admin.photo(x.id)), live: x.live ? memo(async () => URL.createObjectURL(await admin.live(x.id))) : null, at: x.takenAt.replace(' ', 'T') + 'Z',
        caption: `${x.by || 'A guest'}, ${clock(x.takenAt)}${x.circles ? `. Circled ${times(x.circles)}` : ''}` })),
      actions: [{ label: it => it.p.hidden ? 'Show to guests' : 'Hide', run: it => hide([it.p], !it.p.hidden) },
        { label: () => 'Delete', danger: true, run: (it, b, shut) => remove([it.p], b).then(gone => gone && shut()) }] });
  }

  admin.album().then(({ photos }) => {
    list = photos;
    const names = [...new Set(photos.map(p => p.by || 'A guest'))].sort((a, b) => a.localeCompare(b));
    who.replaceChildren(h('option', { value: '' }, 'Everyone'), ...names.map(n => h('option', {}, n)));
    paint();
  }, err => { count.textContent = err.message; });
  return [h('div', { class: 'title-row' }, h('h2', {}, 'Photos'), choose),
    h('div', { class: 'callout' }, h('div', {}, h('b', {}, 'Your private hour'), h('p', {}, 'Go through them one by one before guests do. Swipe right to keep, left to hide.')), privateHour(event, () => admin.album().then(r => { for (const p of r.photos) { const mine = list.find(x => x.id === p.id); if (mine) mine.hidden = p.hidden; } paint(); }))),
    h('div', { class: 'filter-row' }, filters, who), count, grid, bar];
}

// The private hour: before guests see the album, swipe through every photo. Right keeps it, left hides it.
function privateHour(event, changed) {
  const start = h('button', { class: 'btn', type: 'button' }, 'Start');
  start.addEventListener('click', async () => {
    const { photos } = await admin.album();
    if (!photos.length) { status.textContent = 'No photos yet.'; return; }
    let i = 0;
    const history = [];
    const pic = h('img', { class: 'deck-pic', alt: '', draggable: 'false' });
    const meta = h('p', { class: 'deck-meta' });
    const count = h('p', { class: 'deck-count' });
    const card = h('div', { class: 'deck-card' }, pic);
    const close = () => { veil.remove(); removeEventListener('keydown', keys); changed(); };
    const hideBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => decide(true) }, 'Hide');
    const keepBtn = h('button', { class: 'btn', type: 'button', onclick: () => decide(false) }, 'Keep');
    const undo = h('button', { class: 'deck-undo', type: 'button', onclick: () => { const last = history.pop(); if (!last) return; i = last.i; admin.hide(last.id, last.was).catch(() => {}); photos[i].hidden = last.was; show(); } }, 'Undo');
    const veil = h('div', { class: 'deck', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Your private hour' },
      h('div', { class: 'deck-top' }, count, h('button', { class: 'deck-undo', type: 'button', onclick: close }, 'Done')), card, meta,
      h('div', { class: 'deck-do' }, hideBtn, undo, keepBtn));
    document.body.append(veil);
    function show() {
      if (i >= photos.length) {
        const hidden = photos.filter(p => p.hidden).length;
        card.replaceChildren(h('div', { class: 'deck-end' }, h('h3', {}, 'All done'), h('p', {}, `You kept ${photos.length - hidden} and hid ${hidden}. ${event.developMode === 'instant' ? 'Guests see the kept ones in the album.' : `Guests see the kept ones ${day(event.developAt)}.`}`)));
        meta.textContent = ''; count.textContent = `${photos.length} of ${photos.length}`; hideBtn.hidden = keepBtn.hidden = true;
        return;
      }
      if (!card.contains(pic)) card.replaceChildren(pic);
      hideBtn.hidden = keepBtn.hidden = false;
      const p = photos[i];
      const url = smallOf(p.id);
      if (photos[i + 1]) smallOf(photos[i + 1].id);
      showFilm(pic, () => url, event.filmLook, { lazy: false, edge: 1200 });
      admin.photo(p.id).then(u => { if (photos[i] === p) return filmUrl(u, event.filmLook, 1600).then(f => { if (photos[i] === p) pic.src = f; }); }).catch(() => {});
      meta.textContent = `${p.by || 'A guest'}, ${clock(p.takenAt)}${p.hidden ? ', hidden' : ''}`;
      count.textContent = `${i + 1} of ${photos.length}`;
      card.style.transform = '';
    }
    async function decide(hide) {
      const p = photos[i];
      history.push({ i, id: p.id, was: !!p.hidden });
      card.style.transform = `translateX(${hide ? -120 : 120}%) rotate(${hide ? -8 : 8}deg)`;
      if (!!p.hidden !== hide) { p.hidden = hide; admin.hide(p.id, hide).catch(err => { status.textContent = err.message; }); }
      setTimeout(() => { i += 1; card.classList.add('still'); show(); requestAnimationFrame(() => card.classList.remove('still')); }, 260);
    }
    // swipe: drag the photo left to hide, right to keep
    let x0 = null;
    card.addEventListener('pointerdown', e => { x0 = e.clientX; card.setPointerCapture(e.pointerId); card.classList.add('still'); });
    card.addEventListener('pointermove', e => { if (x0 === null) return; const dx = e.clientX - x0; card.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`; });
    card.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; card.classList.remove('still'); if (Math.abs(dx) > 90 && i < photos.length) decide(dx < 0); else card.style.transform = ''; });
    const keys = e => { if (e.key === 'ArrowLeft') decide(true); else if (e.key === 'ArrowRight') decide(false); else if (e.key === 'Escape') close(); };
    addEventListener('keydown', keys);
    show();
  });
  return start;
}
