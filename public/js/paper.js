// The morning newspaper. On the web the live photos move, like a newspaper in a film;
// the same page prints as a two-page tabloid (front page, then letters) or saves as a PDF.
import { h, mount, clock, plural } from './dom.js';
import { api } from './api.js';
import { showFilm, filmVideo } from './film.js';

const longDate = iso => new Date(iso).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

/** admin: the couple's key, when opened from their page (photos then come with the key, not a cookie). */
export async function paperView({ tabs, admin = null }) {
  const data = admin ? await admin.paper() : await api.paper();
  const { event, stories, letters, numbers } = data;
  const src = async id => admin ? admin.photo(id) : api.photoUrl(id);
  const liveSrc = async id => admin ? URL.createObjectURL(await (await fetch(api.liveUrl(id), { headers: { 'x-admin-key': admin.key } })).blob()) : api.liveUrl(id);

  // a photo slot: a moving clip on screen when there is one, always a still for print
  const picture = (s, cls) => {
    const img = h('img', { alt: s.by ? `Photo by ${s.by}` : 'A guest’s photo', class: 'still' });
    src(s.id).then(u => showFilm(img, u, event.filmLook, cls === 'lead-pic' ? 1600 : 800));
    const fig = h('figure', { class: cls }, img);
    if (s.live) liveSrc(s.id).then(u => fig.prepend(...[filmVideo(h('video', { src: u, autoplay: true, muted: true, loop: true, playsinline: true, class: 'moving', 'aria-hidden': 'true' }), event.filmLook)].flat()));
    fig.append(h('figcaption', {}, `Photo: ${s.by || 'a guest'}${s.circles ? ` · circled ${plural(s.circles, 'time')}` : ''}`));
    return fig;
  };

  const [lead, ...rest] = stories;
  const three = rest.slice(0, 3), strip = rest.slice(3);
  const dated = longDate(event.developAt);
  const paper = h('article', { class: 'paper' },
    h('header', { class: 'masthead' },
      h('p', { class: 'ears' }, h('span', {}, 'The wedding edition'), h('span', {}, dated), h('span', {}, `${event.frames} exposures`)),
      h('h1', {}, h('span', { class: 'line' }, event.nameA), h('span', { class: 'and2' }, h('span', { class: 'amp' }, '& '), event.nameB)),
      h('p', { class: 'deck' }, `${plural(numbers.guests, 'guest')} · ${plural(numbers.frames, 'frame')} · ${plural(numbers.circles, 'circle')} in grease pencil`)),
    lead ? h('section', { class: 'lead' },
      h('h2', {}, lead.circles > 1 ? `Circled by ${lead.circles} guests` : lead.circles ? 'The most circled frame' : 'Front page'),
      picture(lead, 'lead-pic'),
      h('p', { class: 'standfirst' }, `Frame ${lead.frame}, taken at ${clock(lead.takenAt)} by ${lead.by || 'a guest'}.`)) : h('p', { class: 'standfirst' }, 'No photos yet.'),
    three.length ? h('section', { class: 'three' }, three.map(s => h('div', { class: 'story' },
      h('h3', {}, s.circles ? `Circled ${plural(s.circles, 'time')}` : `Frame ${s.frame}`), picture(s, ''), h('p', {}, `${clock(s.takenAt)}, by ${s.by || 'a guest'}.`)))) : null,
    strip.length ? h('section', { class: 'from-rolls' }, h('h3', {}, 'From the rolls'), h('div', { class: 'strip-row' }, strip.map(s => picture(s, 'mini')))) : null,
    h('section', { class: 'letters' },
      h('h2', {}, 'Letters to the couple'),
      letters.length ? h('div', { class: 'letter-cols' }, letters.map(l => h('blockquote', {}, h('p', {}, l.note), h('cite', {}, l.name || 'A guest'))))
        : h('p', { class: 'standfirst' }, 'Guests write these on the back of their rolls.')));

  const printBtn = h('button', { class: 'btn', type: 'button', onclick: () => print() }, 'Print the paper or save it as a PDF');
  mount(h('div', { class: 'view paper-view' }, paper, h('div', { class: 'paper-do' }, printBtn), tabs));
  document.body.classList.add('paper-page');
}
