// Exports: every original (zip), bordered prints with the film look and date stamp (zip), a short film,
// and a guest's own roll. All made on the phone or laptop, so nothing extra runs on the server.
import { zipSync } from '/vendor/fflate.mjs';
import { filmBlob } from './film.js';
import { stampText } from './dom.js';

const bytes = async blob => new Uint8Array(await blob.arrayBuffer());
const pad = n => String(n).padStart(3, '0');
/** Give someone a file: the phone's share sheet where there is one (Save to Files, WhatsApp, Print), else a download.
 * 'again' means the phone wants a fresh tap first, because making the file took longer than it allows. */
export async function give(blob, name) {
  const file = new File([blob], name, { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file] }); } catch (err) { if (err.name === 'AbortError') return; if (err.name === 'NotAllowedError') return 'again'; }
  }
  download(blob, name);
}
export function download(blob, name) {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 8000);
}
const zip = files => new Blob([zipSync(files, { level: 0 })], { type: 'application/zip' });   // photos are already compressed

/** A few chosen photos, with the film look if it's on: into the phone's own photos where it can, else as downloads. */
export async function givePhotos(list, getBlob, event) {
  const files = [];
  for (const p of list) {
    const orig = await getBlob(p.id), url = URL.createObjectURL(orig);
    files.push(new File([(event.filmLook && await filmBlob(url, 2048)) || orig], `${safe(p.by || 'guest')} frame ${p.frame}.jpg`, { type: 'image/jpeg' }));
    URL.revokeObjectURL(url);
  }
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files })) { try { return await navigator.share({ files }); } catch (err) { if (err.name === 'AbortError') return; } }
  if (files.length === 1) return download(files[0], files[0].name);
  const all = {}; for (const [i, f] of files.entries()) all[`${pad(i + 1)} ${f.name}`] = await bytes(f);
  download(zip(all), 'photos.zip');
}

/** Every original, named by order, photographer and frame. getBlob(id) fetches one photo. */
export async function originalsZip(list, getBlob, progress) {
  const files = {};
  for (const [i, p] of list.entries()) {
    files[`${pad(i + 1)} ${safe(p.by || 'guest')} frame ${p.frame}.jpg`] = await bytes(await getBlob(p.id));
    progress?.(i + 1, list.length);
  }
  return zip(files);
}

/** Prints: the film look, a white border with a wider foot, and the date burnt into the corner. */
export async function printsZip(list, getBlob, event, progress) {
  await document.fonts.load("20px 'Datestamp'");
  const files = {};
  for (const [i, p] of list.entries()) {
    const orig = await getBlob(p.id), url = URL.createObjectURL(orig);
    const filmed = event.filmLook ? await filmBlob(url, 2048) : null;
    const im = new Image(); im.src = filmed ? URL.createObjectURL(filmed) : url; await im.decode();
    const b = Math.round(im.width * 0.05), foot = Math.round(im.width * 0.16);
    const c = Object.assign(document.createElement('canvas'), { width: im.width + b * 2, height: im.height + b + foot }), g = c.getContext('2d');
    g.fillStyle = '#FBFAF6'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(im, b, b);
    if (event.dateStamp) {
      const size = Math.round(im.width * 0.045);
      g.font = `${size}px 'Datestamp'`; g.textAlign = 'right'; g.textBaseline = 'alphabetic';
      g.shadowColor = getComputedStyle(document.documentElement).getPropertyValue('--stamp').trim() || '#F28A2E'; g.shadowBlur = size * 0.35;
      g.fillStyle = g.shadowColor; g.fillText(stampText(p.takenAt), b + im.width * 0.93, b + im.height * 0.94);
      g.shadowBlur = 0;
    }
    g.fillStyle = '#4a4a44'; g.font = `italic ${Math.round(foot * 0.22)}px Newsreader, Georgia, serif`; g.textAlign = 'left';
    g.fillText(`${event.nameA} & ${event.nameB}`, b, b + im.height + foot * 0.55);
    g.textAlign = 'right'; g.font = `${Math.round(foot * 0.16)}px system-ui, sans-serif`;
    g.fillText(`Photo: ${p.by || 'a guest'} · frame ${p.frame}`, c.width - b, b + im.height + foot * 0.55);
    files[`${pad(i + 1)} print ${safe(p.by || 'guest')} frame ${p.frame}.jpg`] = await bytes(await new Promise(r => c.toBlob(r, 'image/jpeg', 0.92)));
    URL.revokeObjectURL(url);
    progress?.(i + 1, list.length);
  }
  return zip(files);
}

/**
 * A short film of the night: a title, the most-circled frames with a slow push in (live photos play),
 * and an end card. Recorded in real time from a canvas, so it takes as long as it lasts (about 30 s).
 */
export async function shortFilm(list, getBlob, getLive, event, progress) {
  const W = 1080, H = 1920, FPS = 30, PER = 2.4, FADE = 0.5;
  const mime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find(t => MediaRecorder.isTypeSupported(t));
  if (!mime) throw new Error('this browser can’t record video');
  const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
  const shots = [];
  for (const p of list.slice(0, 12)) {
    const filmed = event.filmLook ? await filmBlob(URL.createObjectURL(await getBlob(p.id)), 1600) : await getBlob(p.id);
    const im = new Image(); im.src = URL.createObjectURL(filmed); await im.decode();
    let video = null;
    if (p.live && getLive) { video = Object.assign(document.createElement('video'), { src: URL.createObjectURL(await getLive(p.id)), muted: true, playsInline: true, loop: true }); await video.play().catch(() => {}); video.pause(); }
    shots.push({ im, video, by: p.by });
  }
  await document.fonts.load('10px Gloock'); await document.fonts.load('italic 10px Newsreader');
  const css = getComputedStyle(document.documentElement), night = css.getPropertyValue('--night').trim() || '#2B3A2D', paper = css.getPropertyValue('--paper').trim() || '#FAFAF6';
  const card = (lines, alpha) => {
    g.globalAlpha = alpha; g.fillStyle = night; g.fillRect(0, 0, W, H);
    g.fillStyle = paper; g.textAlign = 'center';
    g.font = '120px Gloock, Georgia, serif'; g.fillText(event.nameA, W / 2, H / 2 - 60);
    g.font = 'italic 112px Newsreader, Georgia, serif'; g.fillText(`& ${event.nameB}`, W / 2, H / 2 + 80);
    g.font = '38px system-ui, sans-serif'; g.fillText(lines, W / 2, H / 2 + 220);
    g.globalAlpha = 1;
  };
  const cover = (src, sw, sh, zoom) => {
    const s = Math.max(W / sw, H / sh) * zoom, w = sw * s, hh = sh * s;
    g.drawImage(src, (W - w) / 2, (H - hh) / 2, w, hh);
  };
  const total = 2 + shots.length * PER + 2.5;
  const rec = new MediaRecorder(c.captureStream(FPS), { mimeType: mime, videoBitsPerSecond: 6_000_000 });
  const chunks = []; rec.ondataavailable = e => e.data.size && chunks.push(e.data);
  const stopped = new Promise(r => { rec.onstop = r; });
  rec.start(500);
  const t0 = performance.now();
  let playing = null;
  await new Promise(done => {
    const frame = () => {
      const t = (performance.now() - t0) / 1000;
      if (t >= total) return done();
      g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
      if (t < 2) card(new Date(event.developAt).toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' }), Math.min(1, t / 0.6));
      else if (t < 2 + shots.length * PER) {
        const k = Math.floor((t - 2) / PER), local = (t - 2) - k * PER, shot = shots[k];
        if (shot.video && playing !== shot.video) { playing?.pause(); playing = shot.video; playing.currentTime = 0; playing.play().catch(() => {}); }
        const src = shot.video && shot.video.readyState >= 2 ? shot.video : shot.im;
        cover(src, src.videoWidth || src.width, src.videoHeight || src.height, 1.04 + local / PER * 0.06);
        if (k > 0 && local < FADE) { g.globalAlpha = 1 - local / FADE; const prev = shots[k - 1].im; cover(prev, prev.width, prev.height, 1.1); g.globalAlpha = 1; }
        g.fillStyle = 'rgba(255,255,255,.85)'; g.font = '34px system-ui, sans-serif'; g.textAlign = 'left';
        g.fillText(`Photo: ${shot.by || 'a guest'}`, 60, H - 80);
      } else card('thank you for coming', Math.min(1, (t - 2 - shots.length * PER) / 0.6));
      progress?.(Math.min(1, t / total));
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  playing?.pause();
  rec.stop(); await stopped;
  return new Blob(chunks, { type: mime.split(';')[0] });
}

const safe = s => s.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'guest';
