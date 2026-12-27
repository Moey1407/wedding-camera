// The morning newspaper. On the web the live photos move, like a newspaper in a film;
// the same page prints as a two-page tabloid (front page, then letters) or saves as a PDF.
// Headlines are the guests' own words, taken from the backs of their rolls.
import { h, mount, clock, plural } from './dom.js';
import { api } from './api.js';
import { inkPicture } from './ink.js';
import { halftone } from './halftone.js';
import { showFilm, filmVideo } from './film.js';

const longDate = iso => new Date(iso).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const by = s => s.by || 'a guest';
/** The first sentence of a guest's note, if it's short enough to be a headline. */
const headline = note => { const m = (note || '').trim().match(/^.{4,80}?[.!?](?=\s|$)|^.{4,80}$/); return m ? `“${m[0].replace(/\.$/, '')}”` : null; };

/** admin: the couple's key, when opened from their page (photos then come with the key, not a cookie). */
export async function paperView({ tabs, admin = null }) {
  const { event, stories, letters, numbers } = admin ? await admin.paper() : await api.paper();
  const src = (id, small) => admin ? admin.photo(id, small) : api.photoUrl(id, small);
  const liveSrc = async id => admin ? URL.createObjectURL(await (await fetch(api.liveUrl(id), { headers: { 'x-admin-key': admin.key } })).blob()) : api.liveUrl(id);

  // a photo slot: a moving clip on screen when there is one, always a still for print
  const picture = (s, cls, caption) => {
    const img = h('img', { alt: `Photo by ${by(s)}`, class: 'still' }), frame = h('div', { class: 'slot' }, img);
    showFilm(img, () => src(s.id, cls === 'mini'), event.filmLook, { edge: cls === 'lead-pic' ? 1600 : cls === 'mini' ? undefined : 1000, lazy: false }).then(() => halftone(frame, img));
    if (s.live) liveSrc(s.id).then(u => frame.append(...[filmVideo(h('video', { src: u, autoplay: true, muted: true, loop: true, playsinline: true, class: 'moving', 'aria-hidden': 'true' }), event.filmLook)].flat()));
    return h('figure', { class: cls }, frame, h('figcaption', {}, caption));
  };
  const circled = s => s.circles > 1 ? ` Circled by ${s.circles} guests.` : '';

  const [lead, ...rest] = stories;
  const three = rest.slice(0, 3), strip = rest.slice(3, 3 + Math.floor((rest.length - 3) / 3) * 3);   // whole rows only
  const used = new Set();
  const head = (s, other) => { const t = !used.has(s.by) && headline(s.note); if (t) used.add(s.by); return t || other; };
  const paper = h('article', { class: 'paper' },
    h('header', { class: 'masthead' },
      h('p', { class: 'ears' }, h('span', {}, longDate(event.developAt)), h('span', {}, 'The wedding edition')),
      h('h1', {}, h('span', { class: 'line' }, event.nameA), h('span', { class: 'and2' }, h('span', { class: 'amp' }, '& '), event.nameB)),
      h('p', { class: 'deck' }, `${plural(numbers.guests, 'guest')}, ${plural(numbers.frames, 'frame')}, ${plural(numbers.circles, 'circle')} in grease pencil`)),
    lead ? h('section', { class: 'lead' },
      h('h2', {}, head(lead, lead.circles > 1 ? `Circled by ${lead.circles} guests` : 'The night, as you saw it')),
      picture(lead, 'lead-pic', `Frame ${lead.frame}, taken at ${clock(lead.takenAt)} by ${by(lead)}.${circled(lead)}`)) : h('p', { class: 'standfirst' }, 'No photos yet.'),
    three.length ? h('section', { class: 'three' }, three.map(s => h('div', { class: 'story' },
      picture(s, 'story-pic', `${s.by || 'A guest'}, ${clock(s.takenAt)}.${circled(s)}`), h('h3', {}, head(s, `Frame ${s.frame}, by ${by(s)}`))))) : null,
    strip.length ? h('section', { class: 'from-rolls' }, h('h3', {}, 'From the rolls'), h('div', { class: 'strip-row' }, strip.map(s => picture(s, 'mini', s.by || 'A guest')))) : null,
    h('section', { class: 'letters' },
      h('h2', {}, 'Letters to the couple'),
      letters.length ? h('div', { class: 'letter-cols' }, letters.map(l => h('blockquote', {}, l.ink ? inkPicture(l.ink, `A handwritten letter from ${l.name || 'a guest'}`) : h('p', {}, l.note), h('cite', {}, l.name || 'A guest'))))
        : h('p', { class: 'standfirst' }, 'Guests write these on the back of their rolls.')));

  mount(h('div', { class: 'view paper-view' }, paper, h('div', { class: 'paper-do' }, h('button', { class: 'btn', type: 'button', onclick: () => print() }, 'Print it, or save as a PDF')), tabs));
  document.body.classList.add('paper-page');
}
