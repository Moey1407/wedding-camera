// The couple's page. Four places: Home (which changes as the day does), Photos, Keepsakes and Set up.
import { h, mount, clock, day, plural } from './dom.js';
import { showFilm } from './film.js';
import { applyLook } from './look.js';
import { admin, smallOf, status, done, guestLink } from './couple-kit.js';
import { photosPage } from './couple-photos.js';
import { keepPage } from './couple-keep.js';
import { setupPage, sendCouple, SETUP } from './couple-setup.js';

const WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
const word = n => WORDS[n] || String(n);

async function load() {
  let data;
  for (let tries = 0; !data; tries++) {
    try { data = await admin.get(); } catch (err) {
      if (err.status !== 403 && err.status !== 404 && tries < 12) { mount(h('section', { class: 'view sealed' }, h('p', { class: 'lede' }, 'Opening your page.'))); await new Promise(r => setTimeout(r, 2500)); continue; }
      return mount(h('section', { class: 'view sealed' }, h('h1', { class: 'display' }, 'Couple only'),
        h('p', { class: 'lede', style: 'margin-inline:auto' }, err.status === 403 ? 'This link is missing its secret part. Use the full link you were given.' : err.message)));
    }
  }
  const { event } = data;
  applyLook(event.look);

  const PAGES = { home: ['Home', () => home()], photos: ['Photos', () => photosPage(event)], keep: ['Keepsakes', () => keepPage(event, data.notes)], setup: ['Set up', () => setupPage(event, go)] };
  const page = h('div', { class: 'panel' }), tabs = {};
  addEventListener('hashchange', () => location.reload());   // a different link was pasted
  let at = '';
  function show(name) {
    if (name === at) return;
    at = name;
    const [top, sub] = name.split('/');
    for (const [k, b] of Object.entries(tabs)) k === top ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    page.replaceChildren(...(sub ? [h('button', { type: 'button', class: 'back', onclick: () => history.back() }, 'Set up'), h('h2', {}, SETUP[sub].title), ...SETUP[sub].page(event)] : PAGES[top][1]()));
    page.style.animation = 'none'; void page.offsetWidth; page.style.animation = '';
    scrollTo(0, 0);
  }
  const go = name => { if (name === at) return scrollTo(0, 0); history.pushState({ page: name }, ''); show(name); };
  addEventListener('popstate', e => show(e.state?.page || 'home'));

  // before the day, on the night, and the morning after: the page says what matters now
  const phase = () => {
    const t = Date.now() + (data.now - data.got);
    if (event.developMode === 'later' && Date.parse(event.developAt) <= t && data.stats.photos) return 'after';
    return event.opensAt ? Date.parse(event.opensAt) > t ? 'before' : 'night' : data.stats.guests ? 'night' : 'before';
  };
  data.got = Date.now();
  let painted = '';
  function home() {
    painted = JSON.stringify([data.stats, data.recent, data.guests, phase()]);
    return [h('header', { class: 'names' }, h('h1', { class: 'display' }, h('span', { class: 'line' }, event.nameA), h('span', { class: 'and' }, h('span', { class: 'amp' }, '&'), ` ${event.nameB}`))),
      ...{ before, night, after }[phase()]()];
  }

  function before() {
    const steps = [...Object.entries(SETUP).filter(([, s]) => s.todo).map(([k, s]) => ({ ok: s.ready(event), title: s.todo, now: s.ready(event) && s.now(event), run: () => go(`setup/${k}`) })),
      { ok: done.has('try'), title: 'Try the camera as a guest', run: () => { done.add('try'); open(guestLink, '_blank', 'noopener'); repaint(); } },
      { ok: done.has('send'), title: 'Send this page to each other', run: () => sendCouple(event).then(repaint) }];
    const left = steps.filter(s => !s.ok).length;
    return [h('p', { class: 'now' }, event.opensAt ? `Your guests’ cameras open ${day(event.opensAt)}.` : 'No cameras out yet.'),
      h('div', { class: 'block' }, h('h3', {}, left ? `${word(left)} ${left === 1 ? 'thing' : 'things'} to get ready` : 'Everything is ready'),
        h('div', { class: 'list ticks' }, steps.map(s => h('button', { type: 'button', class: `item${s.ok ? ' ok' : ''}`, onclick: s.run }, h('i', { class: 'tick', role: 'img', 'aria-label': s.ok ? 'Done' : 'To do' }), h('b', {}, s.title), s.now ? h('span', {}, s.now) : null))))];
  }

  function night() {
    const { stats } = data, left = stats.guests * event.frames - stats.photos;
    const line = !stats.guests ? 'The camera is open. No guests yet.'
      : !stats.photos ? `${word(stats.guests)} ${stats.guests === 1 ? 'guest has' : 'guests have'} a camera. No photos yet.`
      : `${word(stats.guests)} ${stats.guests === 1 ? 'guest has' : 'guests have'} taken ${plural(stats.photos, 'photo')}. ${stats.finished ? `${word(stats.finished)} ${stats.finished === 1 ? 'roll is' : 'rolls are'} finished, and ` : ''}${plural(left, 'frame')} ${left === 1 ? 'is' : 'are'} still in the room.`;
    return [h('p', { class: 'now' }, line), recent(),
      h('div', { class: 'list' }, h('button', { type: 'button', class: 'item', onclick: () => go('setup/times') }, h('b', {}, event.developMode === 'instant' ? 'Photos develop straight away' : `Photos develop ${day(event.developAt)}`), h('span', {}, event.closesAt ? `Camera closes ${day(event.closesAt)}` : 'Change the times'))),
      rolls()];
  }

  function after() {
    const { stats } = data;
    return [h('p', { class: 'now' }, `${plural(stats.photos, 'photo')} from ${plural(stats.guests, 'guest')}. They’re yours now.`), recent(),
      h('div', { class: 'list' },
        h('button', { type: 'button', class: 'item', onclick: () => go('photos') }, h('b', {}, 'Go through the photos'), h('span', {}, 'Keep the good ones, hide the rest')),
        h('button', { type: 'button', class: 'item', onclick: () => go('keep') }, h('b', {}, 'Read the newspaper'), h('span', {}, data.notes.length ? `With ${plural(data.notes.length, 'letter')} from your guests` : 'With your own front page')),
        h('button', { type: 'button', class: 'item', onclick: () => go('keep') }, h('b', {}, 'Download everything'), h('span', {}, 'Prints, originals and a short film'))),
      rolls()];
  }

  const recent = () => data.recent.length ? h('div', { class: 'recent' }, h('div', { class: 'recent-row' }, data.recent.map(r => {
    const img = h('img', { alt: `By ${r.by || 'a guest'}` });
    showFilm(img, () => smallOf(r.id), event.filmLook, { lazy: false });
    return h('button', { type: 'button', onclick: () => go('photos') }, img, h('span', {}, `${r.by || 'A guest'}, ${clock(r.takenAt)}`));
  }))) : null;
  // every guest's roll and how much of it they've used
  const rolls = () => data.guests.length ? h('div', { class: 'block' }, h('h3', {}, 'The rolls'), h('ul', { class: 'rolls' }, data.guests.map(g => h('li', {}, h('b', {}, g.name || 'A guest'),
    h('i', { class: 'used', 'aria-hidden': 'true' }, h('i', { style: `width:${Math.min(100, g.used / event.frames * 100)}%` })), h('span', {}, g.used >= event.frames ? 'finished' : `${g.used} of ${event.frames}`))))) : null;

  const repaint = () => { if (at === 'home') page.replaceChildren(...home()); };
  setInterval(async () => {
    if (document.hidden) return;
    try { const d = await admin.get(); Object.assign(data, { stats: d.stats, recent: d.recent, guests: d.guests, notes: d.notes, now: d.now, got: Date.now() }); } catch { return; /* keep the last numbers */ }
    if (JSON.stringify([data.stats, data.recent, data.guests, phase()]) !== painted) repaint();
  }, 15000);

  for (const [k, [label]] of Object.entries(PAGES)) tabs[k] = h('button', { type: 'button', onclick: () => go(k) }, label);
  mount(h('div', { class: 'view couple' }, h('nav', { class: 'portal-nav', 'aria-label': 'Your page' }, Object.values(tabs)), page, status));
  show(history.state?.page && (PAGES[history.state.page] || SETUP[history.state.page.split('/')[1]]) ? history.state.page : 'home');
}

load();
