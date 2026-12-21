// The couple's page: switches, the table card link, and every photo with a delete button.
// The secret key lives in the link's #fragment, which browsers never send to the server or in referrers.
import { h, mount, clock, day, plural } from './dom.js';
import { api, slug } from './api.js';
import { qrSvg, qrPng, DOTS, SHAPES, FILLS, INKS } from './qr.js';

const key = decodeURIComponent(location.hash.slice(1));
const admin = api.admin(key);

const SWITCHES = [
  { k: 'developMode', title: 'When photos develop', help: 'Waiting makes the morning better.', opts: [['later', 'At the develop time'], ['instant', 'Instantly']] },
  { k: 'filmLook', title: 'Film look', help: 'Grain and colour like a disposable. Originals are always kept.', opts: [[true, 'On'], [false, 'Off']] },
  { k: 'dateStamp', title: 'Date stamp', help: 'The orange date in the corner of each print.', opts: [[true, 'On'], [false, 'Off']] },
  { k: 'album', title: 'Who sees the album', help: 'You always see everything, and first.', opts: [['couple', 'Only us'], ['guests', 'Guests'], ['link', 'Anyone with the link']] },
  { k: 'ownRoll', title: 'Guests see their own roll', help: 'During the night, or only once it develops.', opts: [['during', 'During'], ['after', 'After']] }
];

async function load() {
  let data;
  try { data = await admin.get(); } catch (err) {
    return mount(h('section', { class: 'view sealed' }, h('h1', { class: 'display' }, 'Couple only'),
      h('p', { class: 'lede', style: 'margin-inline:auto' }, err.status === 403 ? 'This link is missing its secret part. Use the full link you were given.' : err.message)));
  }
  const { event, stats } = data;
  const status = h('p', { class: 'small', role: 'status' });
  const rows = SWITCHES.map(s => {
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': s.title }, s.opts.map(([value, label]) =>
      h('button', { type: 'button', 'aria-pressed': String(event[s.k] === value), onclick: async () => {
        try {
          await admin.save({ [s.k]: value });
          event[s.k] = value;
          seg.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(s.opts[i][0] === value)));
          status.textContent = `Saved: ${s.title.toLowerCase()} — ${label.toLowerCase()}.`;
        } catch (err) { status.textContent = `Couldn’t save: ${err.message}`; }
      } }, label)));
    return h('div', { class: 'row' }, h('div', {}, h('b', {}, s.title), h('i', {}, s.help)), seg);
  });
  const guestLink = `${location.origin}/e/${slug}`;
  const photos = h('div', { class: 'photos' });

  mount(h('div', { class: 'view couple' },
    h('section', {},
      h('h1', {}, `${event.nameA} & ${event.nameB}`),
      h('p', { class: 'small' }, `${plural(stats.guests, 'guest')} joined · ${plural(stats.photos, 'photo')} · ${event.developMode === 'instant' ? 'photos develop instantly' : `photos develop ${day(event.developAt)}`}`),
      h('h2', {}, 'Settings'), rows, status,
      h('h2', {}, 'Every photo'), h('p', { class: 'small' }, 'You see everything, before anyone else. Delete anything that shouldn’t be shared.'), photos),
    tableCard(event, guestLink)));

  const { photos: list } = await admin.album();
  photos.replaceChildren(...list.map(p => {
    const img = h('img', { alt: `Photo by ${p.by || 'a guest'}`, loading: 'lazy' });
    admin.photo(p.id).then(url => { img.src = url; });
    const del = h('button', { type: 'button', onclick: async () => {
      if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Sure? Tap again'; return; }
      try { await admin.remove(p.id); fig.remove(); } catch (err) { del.textContent = 'Failed'; status.textContent = err.message; }
    } }, 'Delete');
    const fig = h('figure', {}, img, h('figcaption', {}, h('span', {}, `${p.by || 'Guest'} · ${clock(p.takenAt)}${p.circles ? ` · ◯ ${p.circles}` : ''}`), del));
    return fig;
  }));
}

load();

// The table card: the couple styles the QR code, sees it live, and downloads or prints it.
function tableCard(event, link) {
  const saved = (() => { try { return JSON.parse(localStorage.getItem(`qr:${slug}`)) || {}; } catch { return {}; } })();
  const style = { dots: 'round', shape: 'circle', fill: 'full', initials: event.monogram, ink: INKS[0][0], ...saved, names: [event.nameA, `& ${event.nameB}`] };
  const code = h('div', { class: 'qr' });
  const draw = () => {
    code.replaceChildren(qrSvg(link, style));
    try { localStorage.setItem(`qr:${slug}`, JSON.stringify(style)); } catch { /* private mode: the choice just isn't remembered */ }
  };
  const choice = (title, key, opts) => {
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': title }, opts.map(([value, label]) =>
      h('button', { type: 'button', 'aria-pressed': String(style[key] === value), onclick: () => {
        style[key] = value;
        seg.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(opts[i][0] === value)));
        draw();
        sync();
      } }, label)));
    return h('div', { class: 'pick' }, h('b', {}, title), seg);
  };
  const save = async (blob, ext) => {
    const a = h('a', { href: URL.createObjectURL(blob), download: `${slug}-table-card.${ext}` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const middle = choice('Middle', 'initials', [[event.monogram, event.monogram], ['', 'Nothing']]);
  const filler = choice('Around the code', 'fill', FILLS);
  const sync = () => { middle.hidden = style.dots === 'names'; filler.hidden = style.shape === 'square' || style.dots === 'names'; };
  sync();
  Promise.all([document.fonts.load('10px Gloock'), document.fonts.load('italic 10px Newsreader')]).then(draw, draw);
  return h('aside', { class: 'designer' },
    h('div', { class: 'card' },
      h('span', { class: 'display' }, h('span', { class: 'line' }, event.nameA), h('span', { class: 'and' }, h('span', { class: 'amp' }, '&'), ` ${event.nameB}`)),
      code,
      h('span', {}, `Scan for your camera. ${event.frames} frames.`)),
    h('div', { class: 'picks' },
      choice('Dots', 'dots', DOTS),
      choice('Shape', 'shape', SHAPES),
      filler,
      middle,
      choice('Ink', 'ink', INKS)),
    h('div', { class: 'saves' },
      h('button', { class: 'btn', type: 'button', onclick: () => window.print() }, 'Print table cards'),
      h('button', { class: 'btn ghost', type: 'button', onclick: async () => save(await qrPng(link, style), 'png') }, 'Download PNG'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => save(new Blob([new XMLSerializer().serializeToString(qrSvg(link, style))], { type: 'image/svg+xml' }), 'svg') }, 'Download SVG')),
    h('p', { class: 'small' }, 'Every style is tested to scan. Print the card at least 6 cm wide, 8 cm for the heart.'));
}
