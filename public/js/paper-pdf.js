// The newspaper as a PDF file: the same pages as on screen, with real text and the photos at print size. Loaded only when asked for.
import { PDFDocument, rgb, fontkit } from '/vendor/pdf.mjs';
import { filmBlob } from './film.js';
import { flowerInk } from './paper.js';
import { face, W, H } from './paper-pages.js';

const colour = hex => rgb(...[1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255));
const bytes = async b => new Uint8Array(await b.arrayBuffer());
const blobOf = (c, type, q) => new Promise(r => c.toBlob(r, type, q));

/** One photo cropped to its place on the page, as the screen crops it. */
async function cropped(url, w, hgt, px) {
  const im = new Image(); im.src = url; await im.decode();
  const c = document.createElement('canvas'), k = Math.min(px, im.width / w, im.height / hgt), s = Math.max(w * k / im.width, hgt * k / im.height);
  c.width = Math.round(w * k); c.height = Math.round(hgt * k);
  c.getContext('2d').drawImage(im, (c.width - im.width * s) / 2, (c.height - im.height * s) / 2, im.width * s, im.height * s);
  return bytes(await blobOf(c, 'image/jpeg', .88));
}
/** Letters the font doesn't have (Arabic, emoji) go in as a picture of the line, so nothing a guest wrote is lost. */
async function pictured(o) {
  const c = document.createElement('canvas'), g = c.getContext('2d'); g.font = face(o.f, o.s);
  const w = Math.ceil(g.measureText(o.text).width) + 4, K = 4; c.width = w * K; c.height = o.s * 1.6 * K;
  g.scale(K, K); g.font = face(o.f, o.s); g.fillStyle = o.color; g.fillText(o.text, 0, o.s * 1.15);
  return { png: await bytes(await blobOf(c, 'image/png')), w, h: o.s * 1.6 };
}

export async function paperFile({ event, sheets, src, edge, progress }) {
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  doc.setTitle(`${event.nameA} & ${event.nameB}, the wedding edition`); doc.setCreationDate(new Date(event.developAt));
  const files = { display: 'gloock-latin-400-normal', text: 'newsreader-latin-400-normal', italic: 'newsreader-latin-400-italic' }, fonts = {}, has = {};
  for (const [k, f] of Object.entries(files)) {
    const data = await (await fetch(`/fonts/${f}.ttf`)).arrayBuffer();
    fonts[k] = await doc.embedFont(data, { subset: true }); has[k] = new Set(fonts[k].getCharacterSet());
  }
  const total = sheets.reduce((n, p) => n + p.photos.length, 0); let done = 0;
  for (const sheet of sheets) {
    const page = doc.addPage([W, H]);
    page.drawRectangle({ x: 0, y: 0, width: W, height: H, color: colour('#F3EFE6') });
    for (const o of sheet.ops) {
      if (o.t === 'rule') page.drawRectangle({ x: o.x, y: H - o.y - o.h, width: o.w, height: o.h, color: colour(o.color) });
      else if (o.t === 'text') {
        if ([...o.text].every(ch => has[o.f].has(ch.codePointAt(0)))) page.drawText(o.text, { x: o.x, y: H - o.y, size: o.s, font: fonts[o.f], color: colour(o.color) });
        else { const p = await pictured(o); page.drawImage(await doc.embedPng(p.png), { x: o.x, y: H - o.y - (p.h - o.s * 1.15), width: p.w, height: p.h }); }
      } else if (o.t === 'ink') { const k = o.w / o.shape.w; for (const d of o.shape.d) page.drawSvgPath(d, { x: o.x - o.shape.x * k, y: H - o.y + o.shape.y * k, scale: k, borderColor: colour('#1F2A20'), borderWidth: 1.5 / k, borderLineCap: 1 }); }
      else if (o.t === 'flower') page.drawImage(await doc.embedPng(await bytes(await blobOf(await flowerInk(), 'image/png'))), { x: o.x, y: H - o.y - o.h, width: o.w, height: o.h });
    }
    for (const { s, x, y, w, h } of sheet.photos) {
      progress?.(++done, total);
      const from = await src(s.id, !edge(w)), film = event.filmLook ? await filmBlob(from, edge(w) || 900) : null, url = film ? URL.createObjectURL(film) : from;
      page.drawImage(await doc.embedJpg(await cropped(url, w, h, 4)), { x, y: H - y - h, width: w, height: h });
      if (film) URL.revokeObjectURL(url);
    }
  }
  return new Blob([await doc.save()], { type: 'application/pdf' });
}
