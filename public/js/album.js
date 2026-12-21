// The album everyone chose: most circled first, searchable by who took it.
import { h, mount, clock, plural } from './dom.js';
import { api } from './api.js';
import { viewer } from './viewer.js';
import { showFilm } from './film.js';

export function albumView({ event, tabs }) {
  const input = h('input', { type: 'search', placeholder: 'Photos by…', 'aria-label': 'Search photos by who took them', autocomplete: 'off', enterkeyhint: 'search' });
  const grid = h('div', { class: 'album-grid' });
  const status = h('p', { class: 'small', role: 'status' });
  const view = h('section', { class: 'view' },
    h('div', { class: 'sheet-head' }, h('h1', {}, 'The album')),
    h('label', { class: 'search' }, input), status, grid, h('div', { class: 'push' }, tabs));
  mount(view);

  let seq = 0, timer;
  async function load() {
    const mine = ++seq, q = input.value.trim();
    status.textContent = 'Loading…';
    try {
      const { photos } = await api.album(q);
      if (mine !== seq) return;
      status.textContent = photos.length ? `${plural(photos.length, 'photo')}${q ? ` by ${q}` : ''}, most circled first` : q ? `No photos by “${q}” yet.` : 'No photos yet.';
      grid.replaceChildren(...photos.map(p => {
        const caption = `${p.by ? `by ${p.by}, ` : ''}${clock(p.takenAt)}`;
        return h('button', { type: 'button', 'aria-label': `Photo ${caption}`, onclick: () => viewer({ src: api.photoUrl(p.id), caption, event, at: p.takenAt, live: p.live ? api.liveUrl(p.id) : null }) },
          filmed(api.photoUrl(p.id), event.filmLook, 600),
          p.circles ? h('span', {}, `◯ ${p.circles}`) : null);
      }));
    } catch (err) {
      if (mine === seq) status.textContent = `Couldn’t load the album: ${err.message}`;
    }
  }
  input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 250); });
  load();
}

function filmed(src, on, edge) { const img = h('img', { alt: '', decoding: 'async' }); showFilm(img, src, on, edge); return img; }
