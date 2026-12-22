// The album: everyone's photos, uncropped, most circled first. Tap one to hold it and circle it.
import { h, mount, clock, plural } from './dom.js';
import { api } from './api.js';
import { viewer } from './viewer.js';
import { showFilm } from './film.js';

export function albumView({ event, tabs, member = true }) {
  const input = h('input', { type: 'search', placeholder: 'Find photos by name', 'aria-label': 'Find photos by who took them', autocomplete: 'off', enterkeyhint: 'search' });
  const grid = h('div', { class: 'album-grid' });
  const status = h('p', { class: 'album-status', role: 'status' });
  mount(h('section', { class: 'view album' },
    h('header', { class: 'album-head' }, h('h1', {}, 'The album'), status),
    h('label', { class: 'search' }, input), grid, tabs));

  let seq = 0, timer;
  async function load() {
    const mine = ++seq, q = input.value.trim();
    try {
      const { photos } = await api.album(q);
      if (mine !== seq) return;
      status.textContent = photos.length ? `${plural(photos.length, 'photo')}${q ? ` by ${q}` : ', most circled first'}` : q ? `Nothing by “${q}”.` : 'No photos yet.';
      const items = photos.map(p => ({ ...p, src: api.photoUrl(p.id), small: api.photoUrl(p.id, true), caption: `${p.by || 'A guest'}, ${clock(p.takenAt)}`, at: p.takenAt, live: p.live ? api.liveUrl(p.id) : null }));
      const cells = items.map((p, i) => {
        const badge = h('span', { class: 'rings' });
        const paint = () => { badge.textContent = p.circles || ''; badge.hidden = !p.circles; };
        paint(); p.paint = paint;
        const img = h('img', { alt: '' });
        showFilm(img, p.small, event.filmLook);
        return h('button', { type: 'button', 'aria-label': `Photo by ${p.caption}`, onclick: () => viewer({ items, index: i, event, from: n => cells[n].querySelector('img'), picks: member, onPick: it => it.paint() }) }, img, badge, p.live ? h('span', { class: 'live-mark' }, 'LIVE') : null);
      });
      grid.replaceChildren(...cells);
    } catch (err) {
      if (mine === seq) status.textContent = `Couldn’t load the album: ${err.message}`;
    }
  }
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 250); });
  load();
}
