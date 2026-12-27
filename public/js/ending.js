// Frame 27: the roll is lowered into its tin (real 3D), then you can write a line on the back of it.
import { h, mount } from './dom.js';
import { api } from './api.js';
import { tin } from './tin.js';
import { filmUrl } from './film.js';
import * as queue from './queue.js';

export async function rollEnd({ event, onDone }) {
  const stage = h('div', { class: 'canister', 'aria-hidden': 'true' });
  const note = h('textarea', { class: 'note-field', id: 'note', maxlength: 280, rows: 2, placeholder: `A line for ${event.nameA} and ${event.nameB}` });
  const status = h('p', { class: 'small', role: 'status' });
  const seal = h('button', { class: 'btn', type: 'button' }, 'Seal the roll');
  const skip = h('button', { class: 'quiet', type: 'button', onclick: () => onDone() }, 'Leave it blank');
  const view = h('section', { class: 'view ending' }, stage,
    h('div', { class: 'roll-back' },
      h('h1', { class: 'display' }, 'That’s your roll'),
      h('label', { for: 'note' }, 'Write something on the back of it.'), note, status, seal, skip, queue.sendingLine()));
  mount(view, { tone: 'dark' });

  seal.addEventListener('click', async () => {
    seal.disabled = true;
    try { await api.note(note.value); onDone(); }
    catch { status.textContent = 'No signal. Try again in a moment, or leave it blank.'; seal.disabled = false; }
  });

  // the last frames of this roll hang from the film as it winds in
  let frames = (await queue.pendingShots()).map(s => URL.createObjectURL(s.blob));
  if (frames.length < 4) { try { const r = await api.reel(); frames = [...r.frames.map(f => api.photoUrl(f.id, true)), ...frames]; } catch { /* offline: blank film */ } }
  (await tin(stage, { event, frames, mode: 'close' }))?.idle();
  view.classList.add('settled');
}

/** The morning, once: the tin opens and the roll rises out of it, then the page moves on to the roll. Tap to skip. */
export async function openTin({ event, frames }) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const stage = h('div', { class: 'canister', 'aria-hidden': 'true' });
  const view = h('section', { class: 'view opening' }, stage, h('h1', { class: 'display' }, 'Good morning'));
  mount(view, { tone: 'dark' });
  frames.forEach(f => filmUrl(api.photoUrl(f.id, true), event.filmLook));   // the roll gets ready while the tin opens
  const skipped = new Promise(r => view.addEventListener('click', r, { once: true }));
  await Promise.race([skipped, tin(stage, { event, frames: frames.slice(-4).map(f => api.photoUrl(f.id, true)), mode: 'open' }), new Promise(r => setTimeout(r, 9000))]);
  view.classList.add('leave');
  await new Promise(r => setTimeout(r, 420));
}
