// The morning newspaper, shown as its real pages. Photos arrive as printed dots and open into colour, live
// photos move, a tap brings a page closer, and the button makes the same pages into a PDF to keep or print.
import { h, mount, plural } from './dom.js';
import { api } from './api.js';
import { pages, face, W, H } from './paper-pages.js';
import { halftone } from './halftone.js';
import { showFilm, filmVideo } from './film.js';

/** A pressed flower in one ink, as a picture the page and the PDF both use. */
let sprig = null;
export const flowerInk = () => sprig ||= (async () => {
  const im = new Image(); im.src = '/flowers/lace.webp'; await im.decode();
  const c = Object.assign(document.createElement('canvas'), { width: 900, height: 900 }), g = c.getContext('2d'), k = Math.min(900 / im.width, 900 / im.height);
  g.drawImage(im, (900 - im.width * k) / 2, 900 - im.height * k, im.width * k, im.height * k);
  g.globalCompositeOperation = 'source-in'; g.fillStyle = '#6f8468'; g.fillRect(0, 0, 900, 900);
  return c;
})();

async function draw(canvas, page) {
  const px = Math.min(3, (canvas.clientWidth || 390) * Math.min(devicePixelRatio || 1, 3) / W);
  canvas.width = W * px; canvas.height = H * px;
  const g = canvas.getContext('2d'); g.scale(px, px); g.textBaseline = 'alphabetic';
  for (const o of page.ops) {
    g.fillStyle = o.color;
    if (o.t === 'text') { g.font = face(o.f, o.s); g.fillText(o.text, o.x, o.y); }
    else if (o.t === 'rule') g.fillRect(o.x, o.y, o.w, o.h);
    else if (o.t === 'ink') { const k = o.w / o.shape.w; g.save(); g.translate(o.x, o.y); g.scale(k, k); g.translate(-o.shape.x, -o.shape.y); g.strokeStyle = '#1F2A20'; g.lineWidth = 1.5 / k; g.lineCap = g.lineJoin = 'round'; for (const d of o.shape.d) g.stroke(new Path2D(d)); g.restore(); }
    else if (o.t === 'flower') g.drawImage(await flowerInk(), o.x, o.y, o.w, o.h);
  }
}

const edge = w => w > 260 ? 1600 : w > 170 ? 1000 : undefined;
/** A photo in its place on the page. Still and small when it's only a preview. */
function place({ s, x, y, w, h: hgt }, event, src, liveSrc) {
  const img = h('img', { alt: `Photo by ${s.by || 'a guest'}`, class: 'still' }), big = liveSrc && edge(w);
  const el = h('div', { class: 'slot', style: `left:${x / W * 100}%;top:${y / H * 100}%;width:${w / W * 100}%;height:${hgt / H * 100}%` }, img);
  el.up = showFilm(img, () => src(s.id, !big), event.filmLook, { edge: big, lazy: false });
  if (!liveSrc) return el;
  el.up.then(() => halftone(el, img));
  if (s.live) liveSrc(s.id).then(u => el.append(...[filmVideo(h('video', { src: u, autoplay: true, muted: true, loop: true, playsinline: true, class: 'moving', 'aria-hidden': 'true' }), event.filmLook)].flat()));
  return el;
}
const fontsUp = () => Promise.all(['20px Gloock', '20px Newsreader', 'italic 20px Newsreader'].map(f => document.fonts.load(f)));

/** The front page on its own, small, for the couple to see while they write it. */
export async function frontPage(data, src) {
  await fontsUp();
  const [page] = pages(data), canvas = h('canvas'), photos = page.photos.map(p => place(p, data.event, src));
  await Promise.all([draw(canvas, page), ...photos.map(p => p.up)]);
  return h('div', { class: 'page', 'aria-hidden': 'true' }, canvas, photos);
}

/** admin: the couple's key, when opened from their page (photos then come with the key, not a cookie). */
export async function paperView({ tabs, admin = null }) {
  const [data] = await Promise.all([admin ? admin.paper() : api.paper(), fontsUp()]);
  const { event } = data, sheets = pages(data);
  const src = (id, small) => admin ? admin.photo(id, small) : api.photoUrl(id, small);
  const liveSrc = async id => admin ? URL.createObjectURL(await (await fetch(api.liveUrl(id), { headers: { 'x-admin-key': admin.key } })).blob()) : api.liveUrl(id);
  const slot = p => place(p, event, src, liveSrc);
  const leaf = page => {
    const canvas = h('canvas', { 'aria-hidden': 'true' });
    const el = h('section', { class: 'page', 'aria-label': page.title }, canvas, page.photos.map(slot),
      h('div', { class: 'words' }, page.ops.filter(o => o.t === 'text').map(o => o.s > 20 ? h('h2', {}, o.text) : h('p', {}, o.text))));   // real words for screen readers and find-in-page
    let last = 0;
    new ResizeObserver(() => { if (canvas.clientWidth && Math.abs(canvas.clientWidth - last) > 2) { last = canvas.clientWidth; draw(canvas, page); } }).observe(el);
    el.addEventListener('click', ev => closer(el, ev));
    return el;
  };

  // a page held close: the same sheet, larger, opened at the spot that was tapped
  function closer(el, ev) {
    if (el.closest('.reader')) return el.closest('.reader').close();
    const b = el.getBoundingClientRect(), fx = (ev.clientX - b.left) / b.width, fy = (ev.clientY - b.top) / b.height, spot = h('div', { class: 'page', 'aria-hidden': 'true' });
    const box = h('dialog', { class: 'reader', 'aria-label': 'Page, larger' }, h('button', { class: 'btn reader-close', type: 'button', onclick: () => box.close() }, 'Close'));
    el.replaceWith(spot); box.append(el); document.body.append(box); box.showModal();
    box.scrollTo(fx * el.clientWidth - innerWidth / 2, fy * el.clientHeight - innerHeight / 2);
    box.addEventListener('close', () => { spot.replaceWith(el); box.remove(); });
  }

  const save = h('button', { class: 'btn', type: 'button', onclick: async () => {
    save.disabled = true; document.body.classList.add('busy');
    try {
      const { paperFile } = await import('./paper-pdf.js'), { give } = await import('./exports.js');
      ready ||= await paperFile({ event, sheets, src, edge, progress: (i, n) => { save.textContent = `Making the PDF, photo ${i} of ${n}`; } });
      const more = await give(ready, `${event.nameA} and ${event.nameB}, the wedding edition.pdf`);
      save.textContent = more === 'again' ? 'It’s ready. Save the PDF' : 'Save as a PDF';
    } catch (err) { console.error(err); save.textContent = 'It didn’t work. Try again'; }
    save.disabled = false; document.body.classList.remove('busy');
  } }, 'Save as a PDF');
  let ready = null;

  mount(h('div', { class: 'view paper-view' }, h('div', { class: 'paper-do' }, h('span', {}, `${plural(sheets.length, 'page')}. Tap one to read it closer.`), save), h('article', { class: 'pages', 'aria-label': `${event.nameA} and ${event.nameB}, the wedding edition` }, sheets.map(leaf)), tabs));
  document.body.classList.add('paper-page');
}
