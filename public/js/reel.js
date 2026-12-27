// Your roll, as a strip of film you swipe through. Before the couple let guests see their roll,
// the frames are negatives: you can tell what you shot, but it isn't developed yet.
import { h, day, clock } from './dom.js';
import { api } from './api.js';
import * as queue from './queue.js';
import { viewer } from './viewer.js';
import { showFilm } from './film.js';

export async function openReel({ event, onClose }) {
  const track = h('div', { class: 'reel-strip', tabindex: '0', 'aria-label': 'Your frames' });
  const title = h('h2', {}, 'Your roll');
  const note = h('p', { class: 'reel-note' });
  const close = h('button', { type: 'button', class: 'reel-close' }, 'Close');
  const sheet = h('div', { class: 'reel-sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Your roll' },
    h('div', { class: 'reel-head' }, title, close), track, note);
  const veil = h('div', { class: 'reel-veil' }, sheet);
  document.body.append(veil);
  requestAnimationFrame(() => veil.classList.add('on'));

  const urls = [];
  const done = () => {
    veil.classList.remove('on');
    removeEventListener('keydown', esc);
    setTimeout(() => { veil.remove(); urls.forEach(u => URL.revokeObjectURL(u)); onClose?.(); }, 320);
  };
  const esc = e => { if (e.key === 'Escape' && !document.querySelector('.viewer')) done(); };
  addEventListener('keydown', esc);
  close.addEventListener('click', done);
  veil.addEventListener('click', e => { if (e.target === veil) done(); });
  close.focus();

  let data = { negative: true, frames: [] };
  try { data = await api.reel(); } catch { note.textContent = 'No signal: showing only the frames still on this phone.'; }
  const waiting = await queue.pendingShots();
  const sent = new Set(data.frames.map(f => f.clientId));
  const frames = [
    ...data.frames.map(f => ({ src: api.photoUrl(f.id), small: api.photoUrl(f.id, true), at: f.takenAt, frame: f.frame, live: f.live ? api.liveUrl(f.id) : null })),
    ...waiting.filter(w => !sent.has(w.cid)).map((w, i) => {
      const src = URL.createObjectURL(w.blob); urls.push(src);
      return { src, at: new Date(w.at).toISOString(), frame: data.frames.length + i + 1, waiting: true };
    })
  ];

  const neg = data.negative;
  title.textContent = `Your roll, ${frames.length} of ${event.frames}`;
  if (!note.textContent) note.textContent = neg
    ? `Negatives for now. They develop ${day(data.developAt || event.developAt)}.`
    : 'Tap a frame to see it big.';
  sheet.classList.toggle('neg', neg);

  if (!frames.length) {
    track.append(h('p', { class: 'reel-empty' }, 'Nothing on this roll yet.'));
    return;
  }
  const items = frames.map(f => ({ ...f, caption: neg ? `Frame ${f.frame}, negative` : `Frame ${f.frame}, ${clock(f.at)}`, negative: neg }));
  track.append(...frames.map((f, i) => {
    const img = h('img', { alt: '' });
    showFilm(img, f.small || f.src, event.filmLook && !neg);
    return h('button', { type: 'button', class: 'reel-frame-btn', 'aria-label': `Frame ${f.frame}, ${clock(f.at)}${f.waiting ? ', still sending' : ''}`, onclick: () =>
      viewer({ items, index: i, event, from: n => track.children[n]?.querySelector('img') }) },
      img, h('span', { class: 'reel-edge' }, `${f.frame}  ${event.monogram} 400`), f.waiting ? h('span', { class: 'reel-wait' }, 'sending') : null);
  }));
  // open on the newest frame
  requestAnimationFrame(() => { track.scrollLeft = track.scrollWidth; });
}
