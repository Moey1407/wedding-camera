// Decides which screen a guest sees: join, camera, sealed, their roll, or the album.
import { h, mount, day } from './dom.js';
import { api, slug } from './api.js';
import * as queue from './queue.js';
import { cameraView } from './camera.js';
import { sheetView } from './sheet.js';
import { albumView } from './album.js';
import { applyLook } from './look.js';
import { testPanel } from './testpanel.js';

const sub = location.pathname.split('/')[3] || '';

function tabsFor(state, current) {
  const links = [];
  if (state.canShoot) links.push(['camera', 'Camera']);
  if (state.ownRoll && state.me) links.push(['roll', 'Your roll']);
  if (state.album) links.push(['album', 'Album']);
  if (links.length < 2) return null;
  return h('nav', { class: 'tabs', 'aria-label': 'Sections' }, links.map(([to, label]) =>
    h('a', { href: `/e/${slug}/${to}`, 'aria-current': to === current ? 'page' : false, onclick: e => { e.preventDefault(); history.pushState(null, '', `/e/${slug}/${to}`); route(); } }, label)));
}

// The welcome: their names set letter by letter over a roll of film that's already turning.
// Taking the camera winds the roll on and slides the page away into the camera.
function joinView(event) {
  const name = h('input', { class: 'field', id: 'name', name: 'given-name', autocomplete: 'given-name', maxlength: 40, placeholder: 'Your first name (optional)', 'aria-label': 'Your first name, optional' });
  const go = h('button', { class: 'btn', type: 'submit' }, 'Take your camera');
  const letters = (text, from) => [...text].map((ch, i) => h('span', { class: 'ch', style: `--i:${from + i}` }, ch === ' ' ? '\u00a0' : ch));
  const reel = h('div', { class: 'reel', 'aria-hidden': 'true' }, h('div', { class: 'reel-run' },
    [0, 1].flatMap(() => Array.from({ length: event.frames }, (_, i) =>
      h('div', { class: 'reel-frame' }, h('b', {}, `${i + 1} ▸ ${i + 1}A`), h('i', {}, `${event.monogram} 400`))))));
  const form = h('form', { class: 'view join', onsubmit: async e => {
    e.preventDefault(); go.disabled = true;
    try {
      await api.join(name.value);
      form.classList.add('leave');
      await new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 520));
      route();
    } catch (err) { go.disabled = false; form.classList.remove('leave'); msg.textContent = `Couldn’t join: ${err.message}`; }
  } },
    h('div', { class: 'names' }, h('h1', { class: 'display', 'aria-label': `${event.nameA} and ${event.nameB}` },
      h('span', { class: 'line', 'aria-hidden': 'true' }, letters(event.nameA, 0)),
      h('span', { class: 'and', 'aria-hidden': 'true' }, h('span', { class: 'amp' }, letters('&', event.nameA.length)), ' ', letters(event.nameB, event.nameA.length + 1)))),
    h('p', { class: 'lede rise', style: '--d:900ms' }, `A camera for tonight. ${event.frames} frames, developed ${event.developMode === 'instant' ? 'as you go' : day(event.developAt)}.`),
    h('div', { class: 'reel-wrap' }, reel),
    h('div', { class: 'push stack rise', style: '--d:1100ms' }, h('label', {}, name, h('span', { class: 'small' }, 'So you can find your photos later.')), go,
      h('p', { class: 'small', id: 'msg' }, `Your photos go to ${event.nameA} and ${event.nameB}. Ask them to delete any of yours.`)));
  const msg = form.querySelector('#msg');
  mount(form, { tone: 'sage' });
}

// Before the develop time: a countdown, so waiting for the morning is part of it.
function sealedView(state) {
  const e = state.event, at = Date.parse(e.developAt);
  const clockEl = h('p', { class: 'countdown', 'aria-live': 'off' });
  const tick = () => {
    const ms = at - Date.now();
    if (ms <= 0) return route();
    const s = Math.floor(ms / 1000), hh = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60;
    clockEl.textContent = hh >= 48 ? `${Math.round(hh / 24)} days` : `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
    setTimeout(() => clockEl.isConnected && tick(), 1000 - (Date.now() % 1000));
  };
  mount(h('section', { class: 'view sealed' },
    h('span', { class: 'mono' }, e.monogram),
    h('h1', { class: 'display' }, state.me?.left === 0 ? 'Your roll is sealed' : 'Waiting to develop'),
    clockEl,
    h('p', { class: 'lede', style: 'margin-inline:auto' }, `Your roll develops ${day(e.developAt)}. ${e.nameA} and ${e.nameB} see theirs first.`),
    tabsFor(state, '')), { tone: 'dark' });
  tick();
}

function errorView(text) {
  mount(h('section', { class: 'view sealed' }, h('h1', { class: 'display' }, 'Hmm.'), h('p', { class: 'lede', style: 'margin-inline:auto' }, text),
    h('button', { class: 'btn ghost', type: 'button', onclick: route, style: 'max-width:240px;margin:24px auto 0' }, 'Try again')));
}

export async function route() {
  let state;
  try { state = await api.state(); } catch (err) {
    return errorView(err.status === 404 ? 'This wedding camera doesn’t exist. Check the link on your card.' : 'No signal right now. Your photos are safe on this phone.');
  }
  const { event, me } = state;
  applyLook(event.look);
  testPanel(state, route);
  document.title = `${event.nameA} & ${event.nameB}`;
  const want = location.pathname.split('/')[3] || sub;

  if (!me) return state.album && want === 'album' ? albumView({ event, tabs: null }) : joinView(event);
  if (want === 'album' && state.album) return albumView({ event, tabs: tabsFor(state, 'album') });

  const left = Math.max(0, me.left - await queue.pendingCount(me.sent));
  state.canShoot = left > 0 && (event.developMode === 'instant' || !state.developed);
  const showRoll = async () => {
    const roll = await api.roll();
    if (roll.sealed) return false;
    sheetView({ event, frames: roll.frames, tabs: tabsFor(state, 'roll') });
    return true;
  };
  if (want === 'roll' && state.ownRoll) return (await showRoll()) || sealedView(state);
  if (state.canShoot) return cameraView({ event, left, negative: !state.ownRoll, onDone: route, tabs: tabsFor(state, 'camera') });
  if (state.ownRoll) return (await showRoll()) || sealedView(state);
  return sealedView(state);
}

addEventListener('popstate', route);
queue.flush();
route();
