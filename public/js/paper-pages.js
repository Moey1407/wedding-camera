// Lays the newspaper out as real pages. The result is a plain list of things to draw, so the screen and the
// PDF file are always the same page. Units are points on an A4 sheet, so nothing changes when it's printed.
import { clock, plural, time } from './dom.js';
import { inkShape } from './ink.js';

export const W = 595, H = 842;
const M = 32, FULL = W - M * 2, BLACK = '#161616', GREY = '#55503f', HAIR = '#c9c2b4';
const FACE = { display: s => `${s}px Gloock, Georgia, serif`, text: s => `${s}px Newsreader, Georgia, serif`, italic: s => `italic ${s}px Newsreader, Georgia, serif` };
export const face = (f, s) => FACE[f](s);

const pen = document.createElement('canvas').getContext('2d');
const width = (t, f, s) => { pen.font = face(f, s); return pen.measureText(t).width; };
/** Break words into lines no wider than w. A word that's too long on its own is cut. */
function wrap(text, f, s, w) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (let word of para.split(/ +/)) {
      while (width(word, f, s) > w) { let n = word.length - 1; while (n > 1 && width(word.slice(0, n), f, s) > w) n--; if (line) { out.push(line); line = ''; } out.push(word.slice(0, n)); word = word.slice(n); }
      const next = line ? `${line} ${word}` : word;
      if (width(next, f, s) > w) { out.push(line); line = word; } else line = next;
    }
    out.push(line);
  }
  return out;
}
/** The largest size at which the text fits in so many lines. */
function fit(text, f, w, { max, min, lines }) { for (let s = max; ; s -= 1) { const l = wrap(text, f, s, w); if (l.length <= lines || s <= min) return { s, l: l.slice(0, lines) }; } }

const by = s => s.by || 'a guest';
/** The first sentence of a guest's note, if it's short enough to be a headline. */
const quote = note => { const m = (note || '').trim().match(/^.{4,80}?[.!?](?=\s|$)|^.{4,80}$/); return m ? `“${m[0].replace(/\.$/, '')}”` : null; };
const circled = s => s.circles > 1 ? ` Circled by ${s.circles} guests.` : '';

class Page {
  constructor(title) { this.title = title; this.ops = []; this.photos = []; }
  text(t, x, y, f, s, { color = BLACK, align = 'left' } = {}) { if (t) this.ops.push({ t: 'text', text: t, x: align === 'left' ? x : x - width(t, f, s) * (align === 'right' ? 1 : .5), y, f, s, color }); return this; }
  rule(x, y, w, h = .75, color = BLACK) { this.ops.push({ t: 'rule', x, y, w, h, color }); return this; }
  /** Lines of text from the top at y. Gives back where they end. */
  lines(list, x, y, f, s, lead, o) { list.forEach((l, i) => this.text(l, x, y + lead * i + s * .8, f, s, o)); return y + lead * list.length; }
  photo(s, x, y, w, h, cap) { this.photos.push({ s, x, y, w, h }); return cap ? this.lines(wrap(cap, 'text', 13, w), x, y + h + 6, 'text', 13, 16, { color: GREY }) : y + h; }
}

/** The whole paper: [{ title, ops, photos }] */
export function pages({ event, stories, letters, numbers, hours = [] }) {
  const all = [], start = title => { const p = new Page(title); all.push(p); return p; };
  const heads = new Set(), names = `${event.nameA} & ${event.nameB}`;
  const head = (s, other) => { const q = !heads.has(s.by) && quote(s.note); if (q) heads.add(s.by); return q || other; };
  const running = p => { const n = all.length; p.text(names, M, 40, 'italic', 14).text(String(n), W - M, 40, 'text', 14, { align: 'right' }).rule(M, 50, FULL); };
  const [lead, side, ...rest] = stories, three = rest.slice(0, 3), rolls = rest.slice(3, 12);

  // page 1
  const p = start('Front page'), date = new Date(event.developAt).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  p.text(date, M, 40, 'text', 14).text('The wedding edition', W - M, 40, 'italic', 14, { align: 'right' }).rule(M, 50, FULL);
  // the two names share a line when they fit it at a good size, in their two voices and at one height
  const parts = s => [[event.nameA, 'display', s], ['&', 'italic', s * .62], [event.nameB, 'italic', s * 1.04]], gap = s => s * .2;
  const across = s => parts(s).reduce((n, [t, f, z]) => n + width(t, f, z), 0) + gap(s) * 2;
  let s = 92, y; while (across(s) > FULL && s > 20) s -= 1;
  if (s >= 46) { let x = (W - across(s)) / 2; y = 62 + s * .92; for (const [t, f, z] of parts(s)) { p.text(t, x, y, f, z); x += width(t, f, z) + gap(s); } y += s * .3; }
  else {
    s = 88; while (Math.max(width(event.nameA, 'display', s), width(`& ${event.nameB}`, 'italic', s)) > FULL && s > 20) s -= 1;
    y = 62 + s * .86; p.text(event.nameA, W / 2, y, 'display', s, { align: 'center' }); y += s * .92; p.text(`& ${event.nameB}`, W / 2, y, 'italic', s, { align: 'center' }); y += s * .3;
  }
  p.rule(M, y, FULL, 2.5).rule(M, y + 4.5, FULL);
  p.text([plural(numbers.guests, 'guest'), plural(numbers.frames, 'frame'), `${plural(numbers.circles, 'circle')} in grease pencil`].join(', '), W / 2, y + 22, 'italic', 15, { align: 'center' }).rule(M, y + 31, FULL);
  y += 46;
  const title = event.paperHeadline || (lead ? head(lead, lead.circles > 1 ? `Circled by ${lead.circles} guests` : 'The night, as you saw it') : 'No photos yet');
  const t = fit(title, 'display', FULL, { max: 54, min: 26, lines: 2 });
  y = p.lines(t.l, M, y, 'display', t.s, t.s * 1.08) + 12;
  const bottom = H - 32;
  if (lead) {
    const cap = `Frame ${lead.frame}, ${clock(lead.takenAt)}, by ${by(lead)}.${circled(lead)}`;
    const ph = Math.min(470, bottom - y - 40), pw = Math.round(ph * .75), x = M + pw + 18, cw = W - M - x;
    p.photo(lead, M, y, pw, ph, cap);
    p.rule(x - 9, y, .75, bottom - y, HAIR);
    // beside it: the couple's own words, or a guest's
    let cy = y;
    if (event.paperMessage) {
      let z = 17, l; do l = wrap(event.paperMessage, 'text', z, cw); while (l.length * z * 1.32 > bottom - y - 70 && --z > 11);
      cy = p.lines(l, x, cy, 'text', z, z * 1.32) + 4;
      cy = p.lines(wrap(names, 'italic', 15, cw), x, cy, 'italic', 15, 19);
    } else {
      const said = letters.filter(l => l.note).map(l => ({ ...l, q: quote(l.note) })).find(l => l.q && !heads.has(l.name));
      if (said) { heads.add(said.name); const q = fit(said.q, 'display', cw, { max: 27, min: 18, lines: 8 }); cy = p.lines(q.l, x, cy, 'display', q.s, q.s * 1.18) + 6; cy = p.lines(wrap(said.name || 'A guest', 'italic', 16, cw), x, cy, 'italic', 16, 20); }
    }
    // what's inside, at the foot of the column
    const inside = [];
    if (three.length) inside.push(['The night', 2]);
    if (rolls.length) inside.push(['From the rolls', 2 + !!three.length]);
    inside.push(['Letters', 2 + !!three.length + !!rolls.length]);
    const foot = bottom - 26 - inside.length * 22;
    if (side && foot - cy > 150) p.photo(side, x, cy + 14, cw, Math.min(cw * 4 / 3, foot - cy - 56), `${side.by || 'A guest'}, ${clock(side.takenAt)}.`);
    else if (side) (three.length < 3 ? three : rolls).push(side);
    p.rule(x, foot, cw).text('Inside', x, foot + 20, 'display', 17);
    inside.forEach(([a, n], i) => p.text(a, x, foot + 42 + i * 22, 'text', 16).text(String(n), W - M, foot + 42 + i * 22, 'text', 16, { align: 'right' }));
  }

  // page 2: the night
  if (three.length) {
    const q = start('The night'); running(q);
    const [a, ...two] = three, ph = two.length ? 430 : 540, pw = ph * .75, x = M + pw + 18, cw = W - M - x;
    let ay = 66;
    const h2 = fit(head(a, `Frame ${a.frame}, by ${by(a)}`), 'display', pw, { max: 38, min: 24, lines: 2 });
    ay = q.lines(h2.l, M, ay, 'display', h2.s, h2.s * 1.1) + 8;
    q.photo(a, M, ay, pw, ph, `${a.by || 'A guest'}, ${clock(a.takenAt)}.${circled(a)}`);
    let by2 = 66; q.rule(x - 9, 66, .75, ay + ph - 66 + 22, HAIR);
    two.forEach((b, i) => {
      const room = (ay + ph + 22 - 66) / two.length, hd = fit(head(b, `Frame ${b.frame}, by ${by(b)}`), 'display', cw, { max: 21, min: 16, lines: 3 }), used = hd.l.length * hd.s * 1.12 + 34;
      const bh = Math.min(cw * 4 / 3, room - used - (i ? 0 : 12));
      by2 = q.photo(b, x, by2, cw, bh, `${b.by || 'A guest'}, ${clock(b.takenAt)}.`);
      by2 = q.lines(hd.l, x, by2 + 3, 'display', hd.s, hd.s * 1.12) + 12;
    });
    chart(q, hours, ay + ph + 42);
  }

  // page 3: from the rolls
  if (rolls.length) {
    const r = start('From the rolls'); running(r);
    r.text('From the rolls', M, 92, 'display', 34);
    const cols = rolls.length === 1 ? 1 : rolls.length <= 4 ? 2 : 3, rows = Math.min(3, Math.ceil(rolls.length / cols)), g = 14;
    const h = Math.min((bottom - 108 - rows * 24 - (rows - 1) * 6) / rows, ((FULL - g * (cols - 1)) / cols) * 4 / 3), w = Math.min((FULL - g * (cols - 1)) / cols, h * .82);
    const x0 = (W - w * cols - g * (cols - 1)) / 2;
    rolls.slice(0, 9).forEach((b, i) => { const x = x0 + (i % cols) * (w + g), ry = 108 + Math.floor(i / cols) * (h + 30); r.photo(b, x, ry, w, h); r.text(wrap(`${b.by || 'A guest'}, ${clock(b.takenAt)}`, 'text', 13, w)[0], x, ry + h + 16, 'text', 13, { color: GREY }); });
  }

  setLetters(letters, start, running, bottom);
  return all;
}

// When the shutters went off: one bar for every half hour of the night, drawn as the ink lines a paper would print.
function chart(p, hours, y) {
  if (hours.length < 2) return;
  const HALF = 18e5, at = hours.map(x => x.slot * HALF), from = at[0], n = Math.min(40, Math.round((at.at(-1) - from) / HALF) + 1), most = Math.max(...hours.map(x => x.n)), top = hours.find(x => x.n === most);
  const h = Math.min(120, H - 32 - y - 62), w = FULL / Math.max(n, 6);
  if (h < 40) return;
  p.rule(M, y, FULL).text('When the shutters went off', M, y + 25, 'display', 22);
  p.text(`Busiest around ${time(new Date(top.slot * HALF))}`, W - M, y + 25, 'italic', 15, { align: 'right' });
  const base = y + 44 + h;
  for (const x of hours) { const i = Math.round((x.slot * HALF - from) / HALF); if (i >= n) continue; const bh = Math.max(3, x.n / most * h); for (let k = 3; k < w - 3; k += 3) p.rule(M + i * w + k, base - bh, 1.4, bh); }
  p.rule(M, base, FULL).text(time(new Date(from)), M, base + 16, 'text', 13, { color: GREY });
  if (n > 2) p.text(time(new Date(from + (n - 1) * HALF)), Math.min(W - M, M + n * w), base + 16, 'text', 13, { color: GREY, align: 'right' });
}

// Letters run down two columns, over as many pages as they need; the last page is evened out.
function setLetters(letters, start, running, bottom) {
  const cw = (FULL - 32) / 2, S = 17, L = 23, bits = [];
  for (const l of letters) {
    const own = [];
    if (l.ink) { const shape = inkShape(l.ink), w = Math.min(cw, Math.max(cw * .5, cw * shape.k)); own.push({ t: 'ink', shape, w, h: w * shape.h / shape.w }); }
    else for (const x of wrap(l.note, 'text', S, cw)) own.push({ t: 'line', text: x, h: L });
    own.push({ t: 'name', text: l.name || 'A guest', h: 21 }, { t: 'gap', h: 24 });
    // a name never starts a column on its own, and one line is never left behind
    own.forEach((b, i) => { b.keep = b.t === 'gap' ? 0 : own.slice(i, b.t === 'line' && i > 0 && own.length - i > 4 ? i + 1 : i === 0 && b.t === 'line' ? Math.min(3, own.length - 1) : own.length - 1).reduce((n, o) => n + o.h, 0); });
    bits.push(...own);
  }
  let i = 0, first = true;
  do {
    const p = start('Letters'); running(p);
    let top = 72;
    if (first) { p.text('Letters to the couple', W / 2, 100, 'display', 38, { align: 'center' }).rule(M, 116, FULL, 2.5).rule(M, 120.5, FULL); top = 140; }
    first = false;
    if (!bits.length) { p.text('Guests write these on the back of their rolls.', W / 2, top + 24, 'italic', 18, { align: 'center' }); flower(p, top + 60, bottom); break; }
    const fill = (limit, draw) => {
      let k = i;
      for (let c = 0; c < 2; c++) {
        let y = top; const x = M + c * (cw + 32);
        for (; k < bits.length; k++) {
          const b = bits[k];
          if (y === top && b.t === 'gap') continue;
          if (y > top && y + Math.min(b.keep || b.h, limit - top) > limit) break;
          if (draw) { if (b.t === 'ink') p.ops.push({ t: 'ink', shape: b.shape, x, y, w: b.w, h: b.h }); else if (b.t === 'line') p.text(b.text, x, y + S * .8, 'text', S); else if (b.t === 'name') p.text(b.text, x, y + 15, 'italic', 16, { color: GREY }); }
          y += b.h; end = Math.max(end, y);
        }
      }
      return k;
    };
    let end = top, limit = bottom;
    if (fill(bottom) >= bits.length) for (let l = top + 60; l < bottom; l += 6) if (fill(l) >= bits.length) { limit = l; break; }
    end = top; i = fill(limit, true);
    end = Math.min(bottom, end);
    p.rule(W / 2, top, .75, end - top, HAIR);
    if (i >= bits.length) flower(p, end + 24, bottom);
  } while (i < bits.length);
}
// the space left at the end of the last page gets a pressed flower, printed in one ink
function flower(p, y, bottom) { const h = Math.min(330, bottom - y); if (h > 130) p.ops.push({ t: 'flower', x: W / 2 - h / 2, y: bottom - h, w: h, h }); }
