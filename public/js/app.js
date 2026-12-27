// Decides which screen a guest sees: join, camera, sealed, their roll, or the album.
import { h, mount, day } from './dom.js';
import { api, slug, clockNow } from './api.js';
import * as queue from './queue.js';
import { cameraView, warmCamera, coolCamera } from './camera.js';
import { sheetView, seenRoll } from './sheet.js';
import { openTin } from './ending.js';
import { tin } from './tin.js';
import { albumView } from './album.js';
import { applyLook } from './look.js';
import { testPanel } from './testpanel.js';
import { paperView } from './paper.js';

const sub = location.pathname.split('/')[3] || '';

function tabsFor(state, current) {
  const links = [];
  if (state.canShoot) links.push(['camera', 'Camera']);
  if (state.ownRoll && state.me) links.push(['roll', 'Your roll']);
  if (state.album) links.push(['album', 'Album']);
  if (state.album && state.developed) links.push(['paper', 'Paper']);
  if (links.length < 2) return null;
  return h('nav', { class: current === 'camera' || !current ? 'tabs' : 'tabs dock', 'aria-label': 'Sections' }, links.map(([to, label]) =>
    h('a', { href: `/e/${slug}/${to}`, 'aria-current': to === current ? 'page' : false, onclick: e => { e.preventDefault(); history.pushState(null, '', `/e/${slug}/${to}`); route(); } }, label)));
}

// Real pressed flowers (Smithsonian herbarium sheets) laid on the page like a sun print.
const garden = (...plants) => h('div', { class: 'garden', 'aria-hidden': 'true' }, plants.map(f => h('img', { src: `/flowers/${f}.webp`, class: `g-${f}`, alt: '' })));

// The welcome: their names set letter by letter over a roll of film that's already turning.
// Taking the camera winds the roll on and slides the page away into the camera.
// Before the opening time the same page counts down, and every phone turns into a camera at the same moment.
function joinView(event, waiting = false) {
  const name = h('input', { class: 'field', id: 'name', name: 'given-name', autocomplete: 'given-name', maxlength: 40, placeholder: 'Your first name (optional)', 'aria-label': 'Your first name, optional' });
  name.value = queue.guestName.read();
  const go = h('button', { class: 'btn', type: 'submit' }, 'Take your camera');
  const letters = (text, from) => [...text].map((ch, i) => h('span', { class: 'ch', style: `--i:${from + i}` }, ch === ' ' ? '\u00a0' : ch));
  const reel = h('div', { class: 'reel', 'aria-hidden': 'true' }, h('div', { class: 'reel-run' },
    [0, 1].flatMap(() => Array.from({ length: event.frames }, (_, i) =>
      h('div', { class: 'reel-frame' }, h('b', {}, `${i + 1}  ${event.monogram} 400`))))));
  const form = h('form', { class: 'view join', onsubmit: async e => {
    e.preventDefault(); go.disabled = true;
    const camera = event.developMode === 'instant' || Date.now() < Date.parse(event.developAt) ? warmCamera() : null;   // inside the tap, while the phone trusts it
    try {
      await Promise.all([api.join(name.value), camera]);
      queue.guestName.write(name.value.trim());
      form.classList.add('leave');
      await new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520));
      route();
    } catch (err) { coolCamera(); go.disabled = false; form.classList.remove('leave'); msg.textContent = `Couldn’t join: ${err.message}`; }
  } },
    garden('fern', 'mock-orange'), h('div', { class: 'names' }, h('h1', { class: 'display', 'aria-label': `${event.nameA} and ${event.nameB}` },
      h('span', { class: 'line', 'aria-hidden': 'true' }, letters(event.nameA, 0)),
      h('span', { class: 'and', 'aria-hidden': 'true' }, h('span', { class: 'amp' }, letters('&', event.nameA.length)), ' ', h('span', { class: 'his' }, letters(event.nameB, event.nameA.length + 1))))),
    h('p', { class: 'lede rise', style: '--d:900ms' }, waiting ? [h('span', { class: 'line' }, `${event.frames}\u00a0frames, waiting for you.`), `Your camera opens ${day(event.opensAt)}.`]
      : [h('span', { class: 'line' }, 'A camera for tonight.'), `${event.frames}\u00a0frames, developed ${event.developMode === 'instant' ? 'as you go' : day(event.developAt)}.`]),
    h('div', { class: 'reel-wrap' }, reel),
    waiting ? h('div', { class: 'push stack rise', style: '--d:1100ms' }, countdown(event.opensAt),
      h('a', { class: 'btn remind-open', href: api.openingUrl }, 'Remind me'),
      h('p', { class: 'small', id: 'msg' }, 'Keep this page, or scan the card again on the day.'))
    : h('div', { class: 'push stack rise', style: '--d:1100ms' }, h('label', {}, name, h('span', { class: 'small' }, 'So you can find your photos later.')), go,
      h('p', { class: 'small', id: 'msg' }, `Your photos go to ${event.nameA} and ${event.nameB}. `, h('a', { href: `/e/${slug}/privacy`, onclick: e => { e.preventDefault(); history.pushState(null, '', `/e/${slug}/privacy`); route(); } }, 'How your photos are kept'), '.')));
  const msg = form.querySelector('#msg');
  mount(form, { tone: 'sage' });
  offlineReady();
}

// How photos are used, in plain words, and a way to delete everything you took.
function privacyView(state) {
  const e = state.event, couple = `${e.nameA} and ${e.nameB}`;
  const del = h('button', { class: 'btn ghost', type: 'button' }, 'Delete every photo I took');
  const said = h('p', { class: 'small', role: 'status' });
  del.addEventListener('click', async () => {
    if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'This can’t be undone. Tap again to delete'; return; }
    del.disabled = true;
    try { const r = await api.deleteMine(); said.textContent = `Deleted ${r.deleted} ${r.deleted === 1 ? 'photo' : 'photos'}. The frames stay used, so your roll doesn’t refill.`; }
    catch (err) { said.textContent = `Couldn’t delete: ${err.message}`; del.disabled = false; }
  });
  const p = text => h('p', {}, text);
  mount(h('section', { class: 'view privacy' },
    h('h1', { class: 'display' }, 'Your photos'),
    p(`This camera belongs to ${couple}’s wedding. The photos you take go to them; they decide who else sees them, and they can delete any photo.`),
    p('What is kept: the photos you take (and short clips if you hold the shutter), the first name you typed if you typed one, the frames you circle, the note on the back of your roll, and a random code in a cookie so this phone keeps its own roll. If you add the reminder to your calendar, it holds a private link to your roll. Nothing else: no email, no phone number, no location.'),
    p(`Who sees them: ${couple} first. After the photos develop, other guests see them only if the couple open the album, and never the ones the couple hide.`),
    p(`How long: until ${couple} delete them. You can delete every photo you took with the button below.`),
    p(`Questions or a photo you want gone: ask ${couple}.`),
    state.me ? del : null, said,
    h('p', { class: 'small' }, 'Kept under South Africa’s Protection of Personal Information Act (POPIA). This is a plain-words summary, not legal advice.'),
    h('a', { href: `/e/${slug}`, class: 'small', onclick: ev => { ev.preventDefault(); history.pushState(null, '', `/e/${slug}`); route(); } }, 'Back to the camera')), { tone: 'paper' });
}

// Before the develop time: your tin, closed and waiting, over a countdown to the morning. Drag the tin to turn it.
// Time left, by the server's clock, so it reaches zero on every phone together. Then the page moves on by itself.
function countdown(iso) {
  const at = Date.parse(iso), el = h('p', { class: 'countdown', 'aria-live': 'off' });
  const tick = () => {
    const ms = at - clockNow();
    if (ms <= 0) return el.isConnected ? route() : setTimeout(tick, 300);
    const s = Math.ceil(ms / 1000), two = n => String(n).padStart(2, '0'), hh = Math.floor(s / 3600);
    el.textContent = hh >= 48 ? `${Math.floor(hh / 24)} days` : `${two(hh)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
    setTimeout(() => (el.isConnected || !el.dataset.seen) && tick(), 1000 - (clockNow() % 1000));
    if (el.isConnected) el.dataset.seen = '1';
  };
  tick();
  return el;
}

// Keep a copy of the pages and pictures on the phone, so the camera opens in a room with no signal.
function offlineReady() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(reg => setTimeout(() => {
    const used = performance.getEntriesByType('resource').map(r => new URL(r.name)).filter(u => u.origin === location.origin && !u.pathname.startsWith('/api/')).map(u => u.pathname);
    reg.active?.postMessage([...new Set(['/', '/css/tokens.css', '/css/app.css', '/js/canister.js', '/js/ending.js', '/js/ink.js', '/vendor/fflate.mjs', '/film/film-top.webp', '/film/film-bottom.webp', '/film/dust.webp', ...used])]);
  }, 2500)).catch(() => {});
}

function sealedView(state) {
  const e = state.event, clockEl = countdown(e.developAt);
  const stage = h('div', { class: 'canister', 'aria-hidden': 'true' });
  const sending = queue.sendingLine();
  mount(h('section', { class: 'view sealed waiting' }, garden('mock-orange', 'lace'), stage,
    h('h1', { class: 'display' }, state.me?.left === 0 ? 'Your roll is sealed' : 'Waiting to develop'),
    clockEl,
    h('p', { class: 'lede' }, `It develops ${day(e.developAt)}.`),
    h('a', { class: 'btn ghost remind', href: api.reminderUrl }, 'Put it in my calendar'),
    sending, queue.stuckLine(),
    tabsFor(state, '')), { tone: 'dark' });
  tin(stage, { event: e, mode: 'rest' }).then(t => { stage.classList.add('up'); t?.idle(); });
}

function errorView(text) {
  mount(h('section', { class: 'view sealed' }, h('h1', { class: 'display' }, 'Hmm.'), h('p', { class: 'lede', style: 'margin-inline:auto' }, text),
    h('button', { class: 'btn ghost', type: 'button', onclick: route, style: 'max-width:240px;margin:24px auto 0' }, 'Try again')));
}

// The server may be starting: ask again quietly for up to half a minute before saying anything is wrong.
async function stateWhenReady() {
  for (let tries = 0; ; tries++) {
    try { return await api.state(); } catch (err) {
      // no signal at all: carry on with what this phone last knew, and the photos wait here until there is
      if (!err.status) { const s = api.offlineState(); if (s?.me) return s; }
      if (err.status !== 503 && !(err.status === 404 && tries < 2) || tries >= 10) throw err;
      await new Promise(r => setTimeout(r, Math.min(3500, 700 + tries * 500)));
    }
  }
}

export async function route() {
  if (sub === 'paper' && location.hash.length > 8) return paperView({ tabs: null, admin: api.admin(decodeURIComponent(location.hash.slice(1))) }).catch(() => errorView('Couldn’t open the paper.'));
  let state;
  try { state = await stateWhenReady(); } catch (err) {
    return errorView(err.status === 404 ? 'This wedding camera doesn’t exist. Check the link on your card.' : 'No signal right now. Your photos are safe on this phone.');
  }
  const { event, me } = state;
  applyLook(event.look);
  testPanel(state, route);
  document.title = `${event.nameA} & ${event.nameB}`;
  const want = location.pathname.split('/')[3] || sub;

  if (want === 'privacy') return privacyView(state);
  if (state.camera === 'before') return joinView(event, true);
  if (!me) {
    if (state.album && want === 'paper') return paperView({ tabs: null });
    return state.album && want === 'album' ? albumView({ event, tabs: null, member: false }) : joinView(event);
  }
  if (want === 'album' && state.album) return albumView({ event, tabs: tabsFor(state, 'album') });
  if (want === 'paper' && state.album) return paperView({ tabs: tabsFor(state, 'paper') }).catch(() => errorView('The paper isn’t out yet.'));

  const left = Math.max(0, me.left - await queue.pendingCount(me.sent));
  state.canShoot = left > 0 && state.camera !== 'closed' && (event.developMode === 'instant' || !state.developed);
  const showRoll = async () => {
    const roll = await api.roll();
    if (roll.sealed) return false;
    if (state.developed && !state.canShoot && roll.frames.length && !seenRoll()) await openTin({ event, frames: roll.frames });
    sheetView({ event, frames: roll.frames, tabs: tabsFor(state, 'roll') });
    return true;
  };
  if (want === 'roll' && state.ownRoll) return (await showRoll()) || sealedView(state);
  if (state.canShoot) return cameraView({ event, left, liveLeft: Math.max(0, 5 - (me.liveUsed || 0)), negative: !state.ownRoll, onDone: route, tabs: tabsFor(state, 'camera') });
  if (state.ownRoll) return (await showRoll()) || sealedView(state);
  return sealedView(state);
}

addEventListener('popstate', route);
// a private link from the calendar reminder: this browser becomes the one that took the roll
async function claimRoll() {
  const ticket = /^#t=([\w-]+)$/.exec(location.hash)?.[1];
  if (!ticket) return route();
  history.replaceState(null, '', location.pathname);   // the link is used once, not left in the address bar
  try { await api.claim(ticket); } catch (err) { if (err.status !== 409) return errorView('That link doesn’t open a roll. Scan the card from the wedding instead.'); }
  return route();
}
queue.flush();
claimRoll();
