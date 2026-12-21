// Decides which screen a guest sees: join, camera, sealed, their roll, or the album.
import { h, mount, day } from './dom.js';
import { api, slug } from './api.js';
import * as queue from './queue.js';
import { cameraView } from './camera.js';
import { sheetView } from './sheet.js';
import { albumView } from './album.js';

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

function joinView(event) {
  const name = h('input', { class: 'field', id: 'name', name: 'given-name', autocomplete: 'given-name', maxlength: 40, placeholder: 'Your first name (optional)', 'aria-label': 'Your first name, optional' });
  const go = h('button', { class: 'btn', type: 'submit' }, 'Take your camera');
  const form = h('form', { class: 'view join', onsubmit: async e => {
    e.preventDefault(); go.disabled = true;
    try { await api.join(name.value); route(); } catch (err) { go.disabled = false; msg.textContent = `Couldn’t join: ${err.message}`; }
  } },
    h('div', { class: 'names' }, h('h1', { class: 'display' }, event.nameA, h('span', { class: 'and' }, `& ${event.nameB}`))),
    h('p', { class: 'lede' }, `A camera for tonight. ${event.frames} frames, developed ${event.developMode === 'instant' ? 'as you go' : day(event.developAt)}.`),
    h('div', { class: 'push stack' }, h('label', {}, name, h('span', { class: 'small' }, 'So you can find your photos later.')), go,
      h('p', { class: 'small', id: 'msg' }, `Your photos go to ${event.nameA} and ${event.nameB}. Ask them to delete any of yours.`)));
  const msg = form.querySelector('#msg');
  mount(form);
}

function sealedView(state) {
  const e = state.event;
  mount(h('section', { class: 'view sealed' },
    h('span', { class: 'mono' }, e.monogram),
    h('h1', { class: 'display' }, state.me?.left === 0 ? 'Your roll is sealed' : 'Waiting to develop'),
    h('p', { class: 'lede', style: 'margin-inline:auto' }, `It opens ${day(e.developAt)}. ${e.nameA} and ${e.nameB} see theirs first.`),
    tabsFor(state, '')), { dark: true });
}

function errorView(text) {
  mount(h('section', { class: 'view sealed' }, h('h1', { class: 'display' }, 'Hmm.'), h('p', { class: 'lede', style: 'margin-inline:auto' }, text),
    h('button', { class: 'btn ghost', type: 'button', onclick: route, style: 'max-width:240px;margin:24px auto 0' }, 'Try again')));
}

export async function route() {
  let state;
  try { state = await api.state(); } catch (err) {
    return errorView(err.status === 404 ? 'This wedding camera doesn’t exist. Check the link on your table card.' : 'No signal right now. Your photos are safe on this phone.');
  }
  const { event, me } = state;
  document.title = `${event.nameA} & ${event.nameB}`;
  const want = location.pathname.split('/')[3] || sub;

  if (!me) return state.album && want === 'album' ? albumView({ event, tabs: null }) : joinView(event);
  if (want === 'album' && state.album) return albumView({ event, tabs: tabsFor(state, 'album') });

  const left = Math.max(0, me.left - await queue.pendingCount());
  state.canShoot = left > 0 && (event.developMode === 'instant' || !state.developed);
  const showRoll = async () => {
    const roll = await api.roll();
    if (roll.sealed) return false;
    sheetView({ event, frames: roll.frames, tabs: tabsFor(state, 'roll') });
    return true;
  };
  if (want === 'roll' && state.ownRoll) return (await showRoll()) || sealedView(state);
  if (state.canShoot) return cameraView({ event, left, onDone: route, tabs: tabsFor(state, 'camera') });
  if (state.ownRoll) return (await showRoll()) || sealedView(state);
  return sealedView(state);
}

addEventListener('popstate', route);
queue.flush();
route();
