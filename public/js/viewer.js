// One frame, big, as a print. The film look and date stamp are drawn over the original; the original is never changed.
import { h } from './dom.js';

export function viewer({ src, caption, event, date, negative = false }) {
  const close = h('button', { class: 'btn ghost', type: 'button', style: 'max-width:260px' }, 'Back');
  const pic = h('div', { class: 'pic' }, h('img', { src, alt: caption, class: negative ? 'negative' : event.filmLook ? 'film-look' : '' }), event.dateStamp && date ? h('span', { class: 'stamp' }, date) : null);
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
