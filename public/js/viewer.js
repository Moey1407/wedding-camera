// One frame, big, as a print. The film look and date stamp are drawn over the original; the original is never changed.
import { h, stampText } from './dom.js';
import { showFilm, filmVideo } from './film.js';

export function viewer({ src, caption, event, date, at = null, negative = false, live = null }) {
  if (!date && at) date = stampText(at);
  const close = h('button', { class: 'btn ghost', type: 'button', style: 'max-width:260px' }, 'Back');
  const look = negative ? 'negative' : '';
  // a live photo plays as a short loop through the film; a still goes through the film once
  let media;
  if (live) media = filmVideo(h('video', { src: live, poster: src, autoplay: true, muted: true, loop: true, playsinline: true, class: look, 'aria-label': caption }), event.filmLook && !negative);
  else { media = h('img', { alt: caption, class: look }); showFilm(media, src, event.filmLook && !negative, 2048); }
  const pic = h('div', { class: 'pic' }, ...[media].flat(), event.dateStamp && date ? h('span', { class: 'stamp' }, date) : null);
  const box = h('div', { class: 'viewer on', role: 'dialog', 'aria-modal': 'true', 'aria-label': caption },
    h('div', { class: 'print' }, pic, h('span', { class: 'cap' }, caption)), close);
  const done = () => { box.remove(); removeEventListener('keydown', esc); };
  const esc = e => { if (e.key === 'Escape') done(); };
  close.addEventListener('click', done);
  box.addEventListener('click', e => { if (e.target === box) done(); });
  addEventListener('keydown', esc);
  document.body.append(box);
  close.focus();
}
