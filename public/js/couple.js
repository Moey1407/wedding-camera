// The couple's page: switches, the table card link, and every photo with a delete button.
// The secret key lives in the link's #fragment, which browsers never send to the server or in referrers.
import { h, mount, clock, day, plural } from './dom.js';
import { api, slug } from './api.js';
import { qrSvg, qrPng, DOTS, SHAPES, FILLS, INKS } from './qr.js';
import { applyLook, PALETTES, TYPES, STAMPS } from './look.js';
import { originalsZip, printsZip, shortFilm, download } from './exports.js';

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
  applyLook(event.look);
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

  // tonight, live: refreshes itself every 20 seconds
  const live = h('div', { class: 'live' });
  const paintLive = d => live.replaceChildren(dashboard(d, event));
  paintLive(data);
  setInterval(async () => { if (document.hidden) return; try { paintLive(await admin.get()); } catch { /* keep the last numbers */ } }, 20000);

  // the morning reveal: when, or right now
  const pad = n => String(n).padStart(2, '0');
  const local = iso => { const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const when = h('input', { type: 'datetime-local', class: 'field when', value: local(event.developAt), 'aria-label': 'Develop date and time' });
  const whenLine = h('p', { class: 'small' });
  const showWhen = () => { whenLine.textContent = event.developMode === 'instant' ? 'Photos are developing as guests take them.' : Date.parse(event.developAt) <= Date.now() ? 'Developed. Guests can see their rolls.' : `Develops ${day(event.developAt)}.`; };
  showWhen();
  const now = h('button', { type: 'button', class: 'btn ghost' }, 'Develop now');
  now.addEventListener('click', async () => {
    if (now.dataset.sure !== '1') { now.dataset.sure = '1'; now.textContent = 'Everyone’s rolls open. Tap again'; return; }
    try { const r = await admin.save({ developNow: true }); event.developAt = r.developAt; event.developMode = 'later'; when.value = local(r.developAt); showWhen(); now.textContent = 'Developed'; now.disabled = true; }
    catch (err) { status.textContent = `Couldn’t develop: ${err.message}`; }
  });
  when.addEventListener('change', async () => {
    const iso = new Date(when.value).toISOString();
    try { await admin.save({ developAt: iso }); event.developAt = iso; showWhen(); status.textContent = 'Saved the develop time.'; }
    catch (err) { status.textContent = `Couldn’t save: ${err.message}`; }
  });
  const reveal = h('div', { class: 'reveal' }, h('div', {}, h('b', {}, 'The morning reveal'), whenLine), h('div', { class: 'reveal-do' }, when, now));

  const nav = h('nav', { class: 'portal-nav', 'aria-label': 'Sections' }, [['tonight', 'Tonight'], ['hour', 'Private hour'], ['paper', 'Newspaper'], ['exports', 'Exports'], ['look', 'Look'], ['shots', 'Shot list'], ['cards', 'Table cards'], ['book', 'Guest book'], ['settings', 'Settings'], ['photos', 'Every photo']]
    .map(([id, label]) => h('a', { href: `#${key}`, onclick: e => { e.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }); } }, label)));

  mount(h('div', { class: 'view couple' },
    h('section', {},
      h('h1', { class: 'display' }, h('span', { class: 'line' }, event.nameA), h('span', { class: 'and' }, h('span', { class: 'amp' }, '&'), ` ${event.nameB}`)),
      nav,
      h('h2', { id: 'tonight' }, 'Tonight'), live, reveal,
      h('h2', { id: 'hour' }, 'Your private hour'), privateHour(event, status),
      h('h2', { id: 'paper' }, 'The newspaper'), h('div', { class: 'hour' },
        h('p', { class: 'small' }, 'The morning paper: the most-circled frames on the front page with their photographers, live photos that move, and a letters page from the notes on the backs of the rolls. Print it or save it as a PDF from there.'),
        h('a', { class: 'btn', href: `/e/${slug}/paper#${encodeURIComponent(key)}`, target: '_blank', rel: 'noopener' }, 'Open the newspaper')),
      h('h2', { id: 'exports' }, 'Exports'), exportsPanel(event, status),
      h('h2', { id: 'look' }, 'Look'), lookBuilder(event, status),
      h('h2', { id: 'shots' }, 'Shot list'), shotList(event, status),
      h('h2', { id: 'book' }, 'Guest book'), guestBook(data.notes),
      h('h2', { id: 'settings' }, 'Settings'), rows, status,
      h('h2', { id: 'photos' }, 'Every photo'), h('p', { class: 'small' }, 'You see everything, before anyone else. Hide what shouldn’t be in the album, or delete it for good.'), photos),
    h('div', { id: 'cards' }, tableCard(event, guestLink, status))));

  const { photos: list } = await admin.album();
  photos.replaceChildren(...list.map(p => {
    const img = h('img', { alt: `Photo by ${p.by || 'a guest'}`, loading: 'lazy' });
    admin.photo(p.id).then(url => { img.src = url; });
    const fig = h('figure', { class: p.hidden ? 'is-hidden' : '' });
    const hide = h('button', { type: 'button', onclick: async () => {
      try { p.hidden = !p.hidden; await admin.hide(p.id, !!p.hidden); fig.classList.toggle('is-hidden', !!p.hidden); hide.textContent = p.hidden ? 'Show' : 'Hide'; }
      catch (err) { status.textContent = err.message; }
    } }, p.hidden ? 'Show' : 'Hide');
    const del = h('button', { type: 'button', class: 'danger', onclick: async () => {
      if (del.dataset.sure !== '1') { del.dataset.sure = '1'; del.textContent = 'Sure?'; return; }
      try { await admin.remove(p.id); fig.remove(); } catch (err) { del.textContent = 'Failed'; status.textContent = err.message; }
    } }, 'Delete');
    fig.append(img, h('figcaption', {}, h('span', {}, `${p.by || 'Guest'} · ${clock(p.takenAt)}${p.circles ? ` · ◯ ${p.circles}` : ''}`), h('span', { class: 'acts' }, hide, del)));
    return fig;
  }));
}

// The live numbers and the newest frames coming in.
function dashboard({ stats, recent = [] }, event) {
  const left = stats.guests * event.frames - stats.photos;
  return h('div', { class: 'dash' },
    h('dl', { class: 'tonight' }, [
      [stats.guests, 'guests joined'], [stats.photos, 'frames shot'], [stats.finished, 'rolls finished'], [left, 'frames left in the room']
    ].map(([n, label]) => h('div', {}, h('dt', {}, label), h('dd', {}, String(n))))),
    recent.length ? h('div', { class: 'recent' }, h('p', { class: 'small' }, 'Just in'), h('div', { class: 'recent-row' }, recent.map(r => {
      const img = h('img', { alt: `By ${r.by || 'a guest'}` });
      admin.photo(r.id).then(u => { img.src = u; });
      return h('figure', {}, img, h('figcaption', {}, `${r.by || 'Guest'} · ${clock(r.takenAt)}`));
    }))) : null);
}

// The private hour: before guests see the album, swipe through every photo. Right keeps it, left hides it.
function privateHour(event, status) {
  const start = h('button', { class: 'btn', type: 'button' }, 'Start the private hour');
  start.addEventListener('click', async () => {
    const { photos } = await admin.album();
    if (!photos.length) { status.textContent = 'No photos yet.'; return; }
    let i = 0;
    const history = [];
    const pic = h('img', { class: 'deck-pic', alt: '', draggable: 'false' });
    const meta = h('p', { class: 'deck-meta' });
    const count = h('p', { class: 'deck-count' });
    const card = h('div', { class: 'deck-card' }, pic);
    const close = () => { veil.remove(); removeEventListener('keydown', keys); };
    const hideBtn = h('button', { class: 'btn ghost', type: 'button', onclick: () => decide(true) }, 'Hide');
    const keepBtn = h('button', { class: 'btn', type: 'button', onclick: () => decide(false) }, 'Keep');
    const undo = h('button', { class: 'deck-undo', type: 'button', onclick: () => { const last = history.pop(); if (!last) return; i = last.i; admin.hide(last.id, last.was).catch(() => {}); photos[i].hidden = last.was; show(); } }, 'Undo');
    const veil = h('div', { class: 'deck', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Your private hour' },
      h('div', { class: 'deck-top' }, count, h('button', { class: 'deck-undo', type: 'button', onclick: close }, 'Done')), card, meta,
      h('div', { class: 'deck-do' }, hideBtn, undo, keepBtn));
    document.body.append(veil);
    function show() {
      if (i >= photos.length) {
        const hidden = photos.filter(p => p.hidden).length;
        card.replaceChildren(h('div', { class: 'deck-end' }, h('h3', {}, 'All done'), h('p', {}, `You kept ${photos.length - hidden} and hid ${hidden}. ${event.developMode === 'instant' ? 'Guests see the kept ones in the album.' : `Guests see the kept ones ${day(event.developAt)}.`}`)));
        meta.textContent = ''; count.textContent = `${photos.length} of ${photos.length}`; hideBtn.hidden = keepBtn.hidden = true;
        return;
      }
      if (!card.contains(pic)) card.replaceChildren(pic);
      hideBtn.hidden = keepBtn.hidden = false;
      const p = photos[i];
      pic.removeAttribute('src');
      admin.photo(p.id).then(u => { if (photos[i] === p) pic.src = u; });
      meta.textContent = `${p.by || 'A guest'} · ${clock(p.takenAt)}${p.hidden ? ' · hidden' : ''}`;
      count.textContent = `${i + 1} of ${photos.length}`;
      card.style.transform = '';
    }
    async function decide(hide) {
      const p = photos[i];
      history.push({ i, id: p.id, was: !!p.hidden });
      card.style.transform = `translateX(${hide ? -120 : 120}%) rotate(${hide ? -8 : 8}deg)`;
      if (!!p.hidden !== hide) { p.hidden = hide; admin.hide(p.id, hide).catch(err => { status.textContent = err.message; }); }
      setTimeout(() => { i += 1; card.classList.add('still'); show(); requestAnimationFrame(() => card.classList.remove('still')); }, 260);
    }
    // swipe: drag the photo left to hide, right to keep
    let x0 = null;
    card.addEventListener('pointerdown', e => { x0 = e.clientX; card.setPointerCapture(e.pointerId); card.classList.add('still'); });
    card.addEventListener('pointermove', e => { if (x0 === null) return; const dx = e.clientX - x0; card.style.transform = `translateX(${dx}px) rotate(${dx / 30}deg)`; });
    card.addEventListener('pointerup', e => { if (x0 === null) return; const dx = e.clientX - x0; x0 = null; card.classList.remove('still'); if (Math.abs(dx) > 90 && i < photos.length) decide(dx < 0); else card.style.transform = ''; });
    const keys = e => { if (e.key === 'ArrowLeft') decide(true); else if (e.key === 'ArrowRight') decide(false); else if (e.key === 'Escape') close(); };
    addEventListener('keydown', keys);
    show();
  });
  return h('div', { class: 'hour' }, h('p', { class: 'small' }, 'Before guests see the album, go through every photo on your own: right to keep, left to hide. Hidden photos stay with the guest who took them, and you can bring any back.'), start);
}

// The look: colours, type and date stamp, for every screen, card and print.
function lookBuilder(event, status) {
  const look = { ...event.look };
  const save = async () => { applyLook(look); try { await admin.save({ look }); status.textContent = 'Saved the look.'; } catch (err) { status.textContent = `Couldn’t save: ${err.message}`; } };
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
    try { await admin.save({ shotList: box.value.split('\n') }); status.textContent = 'Saved the shot list.'; } catch (err) { status.textContent = `Couldn’t save: ${err.message}`; }
  } }, 'Save shot list');
  return h('div', { class: 'shots' }, h('p', { class: 'small' }, 'Guests see one of these under their camera, a different one each frame.'), box, save);
}

// The guest book: the lines guests wrote on the back of their rolls.
function guestBook(notes = []) {
  if (!notes.length) return h('p', { class: 'small' }, 'When guests finish their roll they can write a line on the back of it. Those lines appear here.');
  return h('div', { class: 'book' }, notes.map(n => h('blockquote', {}, h('p', {}, n.note), h('cite', {}, `${n.name || 'A guest'}`))));
}

load();

// The table card: the couple styles the QR code, sees it live, and downloads or prints it.
function tableCard(event, link, status) {
  // the design lives with the wedding, so both of you (and any device) print the same card
  const style = { dots: 'round', shape: 'circle', fill: 'full', initials: event.monogram, ink: INKS[0][0], ...(event.cardStyle || {}), names: [event.nameA, `& ${event.nameB}`] };
  let saving = null;
  const persist = () => {
    clearTimeout(saving);
    saving = setTimeout(() => admin.save({ cardStyle: style }).catch(err => { status.textContent = `Couldn’t save the card: ${err.message}`; }), 400);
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
  const filler = choice('Around the code', 'fill', FILLS);
  const sync = () => { middle.hidden = style.dots === 'names'; filler.hidden = style.shape === 'square' || style.dots === 'names'; };
  sync();
  Promise.all([document.fonts.load('10px Gloock'), document.fonts.load('italic 10px Newsreader')]).then(draw, draw);
  return h('aside', { class: 'designer' },
    card,
    h('div', { class: 'picks' },
      choice('Dots', 'dots', DOTS),
      choice('Shape', 'shape', SHAPES),
      filler,
      middle,
      choice('Ink', 'ink', INKS)),
    h('div', { class: 'saves' },
      h('button', { class: 'btn', type: 'button', onclick: () => print() }, 'Print table cards'),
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
      h('button', { class: 'btn ghost', type: 'button', onclick: () => save(new Blob([new XMLSerializer().serializeToString(qrSvg(link, style))], { type: 'image/svg+xml' }), 'svg') }, 'Download SVG')),
    h('p', { class: 'small' }, 'Every style is tested to scan. Print the card at least 6 cm wide, 8 cm for the heart.'));
}

// Exports: made here in the browser from the photos you keep (hidden ones are left out).
function exportsPanel(event, status) {
  const bar = h('progress', { class: 'export-bar', max: 1, value: 0, hidden: true });
  const job = (label, make) => h('button', { class: 'btn ghost', type: 'button', onclick: async e => {
    const b = e.currentTarget; b.disabled = true; bar.hidden = false; bar.value = 0; status.textContent = `${label}: getting the photos…`;
    try {
      const { photos } = await admin.album();
      const kept = photos.filter(p => !p.hidden);
      if (!kept.length) throw new Error('no photos yet');
      await make(kept, (i, n) => { bar.value = n ? i / n : i; status.textContent = `${label}: ${n ? `${i} of ${n}` : `${Math.round(i * 100)}%`}`; });
      status.textContent = `${label}: downloaded.`;
    } catch (err) { status.textContent = `${label}: ${err.message}`; }
    b.disabled = false; bar.hidden = true;
  } }, label);
  const base = `${slug}`;
  return h('div', { class: 'exports' },
    job('Every original (zip)', async (kept, p) => download(await originalsZip(kept, admin.blob, p), `${base}-originals.zip`)),
    job('Bordered prints (zip)', async (kept, p) => download(await printsZip(kept, admin.blob, event, p), `${base}-prints.zip`)),
    job('Short film (about 30 s)', async (kept, p) => { const f = await shortFilm(kept, admin.blob, admin.live, event, v => p(v, 0)); download(f, `${base}-film.${f.type.includes('mp4') ? 'mp4' : 'webm'}`); }),
    bar, h('p', { class: 'small' }, 'The film records in real time, so keep this tab open while it plays.'));
}
