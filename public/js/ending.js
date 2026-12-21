// Frame 27: the roll winds into its canister (real 3D), then you can write a line on the back of your roll.
import { h, mount } from './dom.js';
import { api } from './api.js';
import * as queue from './queue.js';

export async function rollEnd({ event, onDone }) {
  const stage = h('div', { class: 'canister', 'aria-hidden': 'true' });
  const title = h('h1', { class: 'display end-title' }, 'That’s your roll');
  const note = h('textarea', { class: 'note-field', maxlength: 280, rows: 3, placeholder: `A line for ${event.nameA} and ${event.nameB}…`, 'aria-label': `Write on the back of your roll, for ${event.nameA} and ${event.nameB}` });
  const status = h('p', { class: 'small', role: 'status' });
  const seal = h('button', { class: 'btn', type: 'button' }, 'Seal the roll');
  const skip = h('button', { class: 'btn ghost', type: 'button', onclick: onDone }, 'Leave it blank');
  const back = h('div', { class: 'roll-back' },
    h('label', { class: 'kicker', for: 'note' }, 'On the back of your roll'), note, status, h('div', { class: 'stack' }, seal, skip));
  note.id = 'note';
  const view = h('section', { class: 'view ending' }, stage, title, back);
  mount(view, { tone: 'dark' });

  seal.addEventListener('click', async () => {
    seal.disabled = true;
    try { await api.note(note.value); onDone(); }
    catch { status.textContent = 'No signal. Try again in a moment, or leave it blank.'; seal.disabled = false; }
  });

  // the last frames of this roll ride on the leader as it winds in
  const shots = (await queue.pendingShots()).map(s => URL.createObjectURL(s.blob));
  let frames = shots;
  if (frames.length < 5) { try { const r = await api.reel(); frames = [...r.frames.map(f => api.photoUrl(f.id)), ...shots]; } catch { /* offline: blank leader */ } }
  try {
    const css = getComputedStyle(document.documentElement);
    const { playCanister } = await import('./canister.js');
    await Promise.all([document.fonts.load('10px Gloock'), document.fonts.load('italic 10px Newsreader')]);
    const done = await playCanister(stage, { nameA: event.nameA, nameB: event.nameB, monogram: event.monogram, frames, deep: css.getPropertyValue('--night').trim(), wax: css.getPropertyValue('--sage-deep').trim() });
    done.idle();
    view.classList.add('settled');
    const leave = () => { done.stop(); removeEventListener('popstate', leave); };
    addEventListener('popstate', leave);
    seal.addEventListener('click', leave); skip.addEventListener('click', leave);
  } catch (err) {
    api.diag({ what: 'canister', error: err?.name || 'unknown', message: String(err?.message || '').slice(0, 120) });
    view.classList.add('settled');   // no WebGL on this phone: just the note
  }
}
