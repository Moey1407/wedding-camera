// What the couple keeps: the newspaper with their own front page, the film, the prints, the originals and the letters.
import { h } from './dom.js';
import { slug } from './api.js';
import { inkPicture } from './ink.js';
import { frontPage } from './paper.js';
import { originalsZip, printsZip, shortFilm, download } from './exports.js';
import { admin, key, smallOf, status, save } from './couple-kit.js';

export function keepPage(event, notes) {
  return [h('h2', {}, 'Keepsakes'), newspaper(event), h('h3', {}, 'To download'), keepList(event), h('h3', {}, 'Letters from your guests'),
    notes.length ? guestBook(notes) : h('p', { class: 'hint' }, 'When guests finish their roll they can write on the back of it. Their letters land here and in the newspaper.')];
}

// The front page as it will be, changing as they type.
function newspaper(event) {
  const head = h('input', { class: 'field', maxlength: 90, value: event.paperHeadline || '', placeholder: 'Leave empty to use a guest’s words', 'aria-label': 'Headline' });
  const msg = h('textarea', { class: 'field words-field', rows: 5, maxlength: 600, placeholder: 'A few lines to everyone who came', 'aria-label': 'Your message' });
  msg.value = event.paperMessage || '';
  const sheet = h('a', { class: 'mini-paper', href: `/e/${slug}/paper#${encodeURIComponent(key)}`, target: '_blank', rel: 'noopener', 'aria-label': 'Open the newspaper' });
  let data = null, turn = 0, wait;
  const paint = async () => {
    const mine = ++turn; data ||= await admin.paper();
    const page = await frontPage({ ...data, event: { ...data.event, paperHeadline: head.value.trim(), paperMessage: msg.value.trim() } }, smallOf);
    if (mine === turn) sheet.replaceChildren(page);
  };
  paint().catch(() => { sheet.hidden = true; });
  const typed = () => { clearTimeout(wait); wait = setTimeout(async () => { paint().catch(() => {}); await save(event, { paperHeadline: head.value, paperMessage: msg.value }, 'Saved the front page.'); }, 700); };
  head.addEventListener('input', typed); msg.addEventListener('input', typed);
  return h('div', { class: 'front' }, sheet, h('div', { class: 'front-words' },
    h('b', {}, 'Your front page'), h('label', {}, 'Headline', head), h('label', {}, 'Your message', msg),
    h('a', { class: 'btn', href: sheet.href, target: '_blank', rel: 'noopener' }, 'Read it, or save the PDF')));
}

// Exports: made here in the browser from the photos you keep (hidden ones are left out).
function keepList(event) {
  const bar = h('progress', { class: 'export-bar', max: 1, value: 0, hidden: true });
  const item = (title, text, action) => h('div', { class: 'keep' }, h('div', {}, h('b', {}, title), h('i', {}, text)), action);
  const job = (title, text, make) => item(title, text, h('button', { class: 'btn ghost', type: 'button', 'aria-label': `Download ${title.toLowerCase()}`, onclick: async e => {
    const b = e.currentTarget; b.disabled = true; bar.hidden = false; bar.value = 0; status.textContent = `${title}: getting the photos.`;
    try {
      const { photos } = await admin.album();
      const kept = photos.filter(p => !p.hidden);
      if (!kept.length) throw new Error('no photos yet');
      await make(kept, (i, n) => { bar.value = n ? i / n : i; b.textContent = n ? `${i} of ${n}` : `${Math.round(i * 100)}%`; });
      status.textContent = `${title}: downloaded.`;
    } catch (err) { status.textContent = `${title}: ${err.message}`; }
    b.disabled = false; b.textContent = 'Download'; bar.hidden = true;
  } }, 'Download'));
  return h('div', { class: 'exports' }, bar,
    job('Short film', 'About 30 seconds. It records as it plays, so keep this page open.', async (kept, p) => { const f = await shortFilm(kept, admin.blob, admin.live, event, v => p(v, 0)); download(f, `${slug}-film.${f.type.includes('mp4') ? 'mp4' : 'webm'}`); }),
    job('Prints', 'Every photo with the film look, a white border and who took it.', async (kept, p) => download(await printsZip(kept, admin.blob, event, p), `${slug}-prints.zip`)),
    job('Originals', 'Every photo exactly as it was taken.', async (kept, p) => download(await originalsZip(kept, admin.blob, p), `${slug}-originals.zip`)));
}

// The guest book: the lines guests wrote on the back of their rolls.
function guestBook(notes = []) {
  return h('div', { class: 'book' }, notes.map(n => h('blockquote', {}, n.ink ? inkPicture(n.ink, `A handwritten note from ${n.name || 'a guest'}`) : h('p', {}, n.note), h('cite', {}, `${n.name || 'A guest'}`))));
}
