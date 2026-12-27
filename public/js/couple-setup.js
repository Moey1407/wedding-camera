// Getting the wedding ready: when the camera opens, the table cards, the look, the shot list, and who sees what.
import { h, day } from './dom.js';
import { slug } from './api.js';
import { qrSvg, qrPng, DOTS, SHAPES, FILLS, INKS } from './qr.js';
import { applyLook, PALETTES, TYPES, STAMPS } from './look.js';
import { admin, status, save, seg, guestLink, sendLink, coupleLink, done } from './couple-kit.js';

const ALBUM = [['couple', 'Only us'], ['guests', 'Our guests'], ['link', 'Anyone with the link']];
const label = (opts, v) => opts.find(o => o[0] === v)?.[1] || '';
const cap = s => s[0].toUpperCase() + s.slice(1);

/** Each part of the set-up: its name, what it's set to now, whether it's ready, and its page. */
export const SETUP = {
  times: { title: 'Times', now: e => e.opensAt ? `Opens ${day(e.opensAt)}` : 'Open now, no opening time', ready: e => !!e.opensAt, todo: 'Choose when the camera opens', page: timesPage },
  cards: { title: 'Table cards', now: e => e.cardStyle ? 'Your design is saved' : 'Not designed yet', ready: e => !!e.cardStyle, todo: 'Design and print the table cards', page: e => [tableCard(e, guestLink, status)] },
  look: { title: 'The look', now: e => [PALETTES[e.look?.palette]?.label || 'Sage', TYPES[e.look?.type]?.label].filter(Boolean).join(', '), ready: e => !!e.look?.palette, todo: 'Pick your colours and type', page: lookPage },
  shots: { title: 'Shot list', now: e => e.shotList?.length ? `${e.shotList.length} ideas for your guests` : 'Empty', ready: e => !!e.shotList?.length, todo: 'Write a few photos you’d love to have', page: e => [h('p', { class: 'hint' }, 'Guests see one of these above their shutter, a different one each frame.'), shotList(e, status)] },
  privacy: { title: 'Who sees the photos', now: e => label(ALBUM, e.album), page: privacyPage }
};

export function setupPage(event, go) {
  return [h('h2', {}, 'Set up'),
    h('div', { class: 'list' }, Object.entries(SETUP).map(([k, s]) => h('button', { type: 'button', class: 'item', onclick: () => go(`setup/${k}`) }, h('b', {}, s.title), h('span', {}, s.now(event))))),
    h('h3', {}, 'Share'),
    h('div', { class: 'list' },
      h('a', { class: 'item', href: guestLink, target: '_blank', rel: 'noopener', onclick: () => done.add('try') }, h('b', {}, 'See it as a guest'), h('span', {}, 'Opens in a new tab')),
      h('button', { type: 'button', class: 'item', onclick: () => sendLink(guestLink, `${event.nameA} and ${event.nameB}`, 'Your camera for the wedding') }, h('b', {}, 'Send guests the link'), h('span', {}, 'For anyone who can’t scan the card')),
      h('button', { type: 'button', class: 'item', onclick: () => sendCouple(event) }, h('b', {}, `Send this page to each other`), h('span', {}, 'Private. Whoever has it can change everything')))];
}
export const sendCouple = async event => { if (await sendLink(coupleLink, `${event.nameA} and ${event.nameB}: your page`, 'Our wedding camera. Keep this link between us.')) done.add('send'); };

const pad = n => String(n).padStart(2, '0');
const local = iso => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };

// The night in order: it opens, it closes, the photos develop.
function timesPage(event) {
  const moment = (k, title, help, { clear, before } = {}) => {
    const box = h('input', { type: 'datetime-local', class: 'field when', value: local(event[k]), 'aria-label': title });
    const line = h('p', { class: 'small' }), off = clear && h('button', { type: 'button', class: 'quiet', onclick: () => put(null) }, clear);
    const say = () => { line.textContent = event[k] ? cap(day(event[k])).replace(/^On /, '') + '.' : help; if (off) off.hidden = !event[k]; };
    async function put(v) { if (await save(event, { [k]: v }, v ? `Saved. ${title} ${day(v)}.` : 'Saved.')) say(); box.value = local(event[k]); }
    box.addEventListener('change', () => { if (box.value) put(new Date(box.value).toISOString()); });
    say();
    return h('div', { class: 'moment' }, before, h('b', {}, title), line, h('div', { class: 'moment-do' }, box, off));
  };
  const develop = moment('developAt', 'Photos develop', '');
  const now = h('button', { type: 'button', class: 'btn ghost', onclick: async () => {
    if (now.dataset.sure !== '1') { now.dataset.sure = '1'; now.textContent = 'Every roll opens for everyone. Tap again'; return; }
    if (await save(event, { developNow: true }, 'Developed. Every roll is open.')) { now.textContent = 'Developed'; now.disabled = true; }
  } }, 'Develop them now');
  const how = seg('How photos develop', [['later', 'All together, later'], ['instant', 'Straight away']], event.developMode, async v => { const ok = await save(event, { developMode: v }, 'Saved.'); if (ok) wait.hidden = v === 'instant'; return ok; });
  const wait = h('div', { class: 'moment-wait', hidden: event.developMode === 'instant' }, develop, now);
  return [h('p', { class: 'hint' }, 'Every phone follows these at the same moment, whatever its own clock says.'),
    moment('opensAt', 'Camera opens', 'No opening time: anyone with the card can start now. Until it opens, guests see a countdown.', { clear: 'No opening time' }),
    moment('closesAt', 'Camera closes', 'No closing time: guests can shoot until their roll is full.', { clear: 'No closing time' }),
    h('div', { class: 'moment' }, h('b', {}, 'After a photo is taken'), h('p', { class: 'small' }, 'Waiting makes the morning better.'), how), wait];
}

function privacyPage(event) {
  const row = (k, title, help, opts, said) => h('div', { class: 'moment' }, h('b', {}, title), h('p', { class: 'small' }, help), seg(title, opts, event[k], v => save(event, { [k]: v }, `Saved. ${said || title}: ${label(opts, v).toLowerCase()}.`)));
  return [row('album', 'The album, once photos develop', 'You always see everything, and first.', ALBUM, 'Album'),
    row('ownRoll', 'A guest’s own roll', 'They can look back at their own photos on the night, or wait like everyone else.', [['during', 'On the night'], ['after', 'Once it develops']])];
}

function lookPage(event) {
  const row = (k, title, help) => h('div', { class: 'moment' }, h('b', {}, title), h('p', { class: 'small' }, help), seg(title, [[true, 'On'], [false, 'Off']], event[k], v => save(event, { [k]: v }, `Saved. ${title}: ${v ? 'on' : 'off'}.`)));
  return [h('p', { class: 'hint' }, 'Changes every screen, card and print.'), lookBuilder(event, status),
    row('filmLook', 'Film look', 'Grain and colour like a disposable. The originals are always kept.'), row('dateStamp', 'Date stamp', 'The date in the corner of each print.')];
}

// The look: colours, type and date stamp, for every screen, card and print.
function lookBuilder(event, status) {
  const look = { ...event.look };
  const save = async () => { applyLook(look); try { await admin.save({ look }); event.look = { ...look }; status.textContent = 'Saved the look.'; } catch (err) { status.textContent = `Couldn’t save: ${err.message}`; } };
  const group = (title, key, opts, render) => {
    const wrap = h('div', { class: 'look-opts', role: 'group', 'aria-label': title }, Object.entries(opts).map(([k, o]) =>
      h('button', { type: 'button', class: 'look-opt', 'aria-pressed': String(look[key] === k), onclick: () => {
        look[key] = k; wrap.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k))); save();
      }, 'data-k': k }, render(o), h('span', {}, o.label))));
    return h('div', { class: 'look-group' }, h('b', {}, title), wrap);
  };
  return h('div', { class: 'look' },
    group('Colours', 'palette', PALETTES, p => h('span', { class: 'swatch' }, [p.bg, p.night, p.accent, p.paper].map(c => h('i', { style: `background:${c}` })))),
    group('Type', 'type', TYPES, t => h('span', { class: 'specimen', style: `font-family:${t.display}` }, event.nameA)),
    group('Date stamp', 'stamp', STAMPS, s => h('span', { class: 'stamp-chip', style: `color:${s.c}` }, '’27 3 14')));
}

// The shot list: prompts guests see on their camera, one per frame.
function shotList(event, status) {
  const box = h('textarea', { class: 'shots-field', rows: 5, placeholder: 'One per line, e.g.\nthe first dance\nsomeone crying happy tears\nthe cake before it’s cut' });
  box.value = (event.shotList || []).join('\n');
  const save = h('button', { class: 'btn ghost', type: 'button', onclick: async () => {
    try { const list = box.value.split('\n').map(s => s.trim()).filter(Boolean); await admin.save({ shotList: list }); event.shotList = list; status.textContent = 'Saved the shot list.'; } catch (err) { status.textContent = `Couldn’t save: ${err.message}`; }
  } }, 'Save shot list');
  return h('div', { class: 'shots' }, box, save);
}

// The table card: the couple styles the QR code, sees it live, and downloads or prints it.
function tableCard(event, link, status) {
  // the design lives with the wedding, so both of you (and any device) print the same card
  const style = { dots: 'round', shape: 'circle', fill: 'full', initials: event.monogram, ink: INKS[0][0], ...(event.cardStyle || {}), names: [event.nameA, `& ${event.nameB}`] };
  let saving = null;
  const persist = () => {
    clearTimeout(saving);
    saving = setTimeout(() => admin.save({ cardStyle: style }).then(() => { event.cardStyle = { ...style }; }).catch(err => { status.textContent = `Couldn’t save the card: ${err.message}`; }), 400);
  };
  const code = h('div', { class: 'qr' });
  const card = h('div', { class: 'card' },
    h('span', { class: 'display' }, h('span', { class: 'line' }, event.nameA), h('span', { class: 'and' }, h('span', { class: 'amp' }, '&'), ` ${event.nameB}`)),
    code,
    h('span', { class: 'card-line' }, `Scan for your camera. ${event.frames} frames.`));
  const draw = () => {
    code.replaceChildren(qrSvg(link, style));
  };
  const choice = (title, key, opts) => {
    const seg = h('div', { class: 'seg', role: 'group', 'aria-label': title }, opts.map(([value, label]) =>
      h('button', { type: 'button', 'aria-pressed': String(style[key] === value), onclick: () => {
        style[key] = value;
        seg.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(opts[i][0] === value)));
        draw();
        sync();
        persist();
      } }, label)));
    return h('div', { class: 'pick' }, h('b', {}, title), seg);
  };
  const save = async (blob, ext) => {
    const a = h('a', { href: URL.createObjectURL(blob), download: `${slug}-table-card.${ext}` });
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  };
  const middle = choice('Middle', 'initials', [[event.monogram, event.monogram], ['', 'Nothing']]);
  const filler = choice('Fill', 'fill', FILLS);
  const sync = () => { middle.hidden = style.dots === 'names'; filler.hidden = style.shape === 'square' || style.dots === 'names'; };
  sync();
  Promise.all([document.fonts.load('10px Gloock'), document.fonts.load('italic 10px Newsreader')]).then(draw, draw);
  return h('div', { class: 'designer' },
    card,
    h('div', { class: 'designer-side stack' }, h('div', { class: 'picks' },
      choice('Dots', 'dots', DOTS),
      choice('Shape', 'shape', SHAPES),
      filler,
      middle,
      choice('Ink', 'ink', INKS)),
    h('div', { class: 'saves' },
      h('button', { class: 'btn', type: 'button', onclick: () => { persist(); print(); } }, 'Print table cards'),
      h('button', { class: 'btn ghost', type: 'button', onclick: async e => {
        // read the exact card you designed, big and small, the way a phone camera would
        const b = e.currentTarget; b.disabled = true; status.textContent = 'Checking your card scans…';
        try {
          const { scans } = await import('./scan.js');
          // print size on a card, then the same card seen small, from further away
          const read = async px => scans(await qrPng(link, style, px), link);
          const big = await read(900), small = await read(360);
          status.textContent = big && small ? 'Scan check: this card scans, close up and from further away.' : big ? 'Scan check: it scans close up. Print it bigger (8 cm or more) to be safe.' : 'Scan check: this design didn’t scan. Try Round or Square dots.';
        } catch (err) { status.textContent = `Couldn’t check: ${err.message}`; }
        b.disabled = false;
      } }, 'Check it scans'),
      h('button', { class: 'btn ghost', type: 'button', onclick: async () => save(await qrPng(link, style), 'png') }, 'Download PNG'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => save(new Blob([new XMLSerializer().serializeToString(qrSvg(link, style))], { type: 'image/svg+xml' }), 'svg') }, 'Download SVG'))));
}
