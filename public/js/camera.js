// The night: a still window in a film gate. Press, and the film winds on behind it.
import { h, mount, plural } from './dom.js';
import * as queue from './queue.js';
import { openReel } from './reel.js';
import { rollEnd } from './ending.js';
import { api } from './api.js';

const MAX_EDGE = 2048, QUALITY = 0.85;
const inAppBrowser = /Instagram|FBAN|FBAV|Line\/|Snapchat|TikTok|WhatsApp/i.test(navigator.userAgent);
const canLive = !inAppBrowser && !!navigator.mediaDevices?.getUserMedia;
// remember on this phone when the live camera failed, so later visits open the phone's camera on the first tap.
// The value is the permission state at that moment, so a phone whose setting has changed since gets the live camera again.
const NATIVE_KEY = `cam-native:${location.pathname.split('/')[2]}`;
const rememberedNative = () => { try { return localStorage.getItem(NATIVE_KEY); } catch { return null; } };
const forgetNative = () => { try { localStorage.removeItem(NATIVE_KEY); } catch { /* private mode */ } };
/** 'granted' | 'prompt' | 'denied' | 'unknown', without asking the person anything. */
export const cameraPermission = () => navigator.permissions?.query({ name: 'camera' }).then(p => p.state, () => 'unknown') ?? Promise.resolve('unknown');

export function cameraView({ event, left, liveLeft = 5, negative = true, onDone, tabs }) {
  let frame = event.frames - left + 1, facing = 'environment', stream = null, flashOn = true, rolling = null;

  const video = h('video', { playsinline: true, muted: true, autoplay: true, 'aria-label': 'Camera view' });
  const blink = h('div', { class: 'blink' });
  const flash = h('div', { class: 'screenflash' });
  const track = h('div', { class: 'track' });
  // the lens cap: the couple's monogram on black until the first press opens the lens
  const cap = h('div', { class: 'cap', 'aria-hidden': 'true' }, h('span', {}, event.monogram));
  const review = h('div', { class: 'review', 'aria-hidden': 'true' });
  const gate = h('div', { class: 'gate' }, video, cap, review, blink);
  const film = h('div', { class: 'film still' }, h('div', { class: 'holes t' }), h('div', { class: 'holes b' }), track, gate);
  const shots = new Map();   // frame number -> the photo on it, so the film that winds past is really this roll
  const now = h('span', {}, String(left)), next = h('span', {}, String(left - 1));
  const drum = h('div', {}, now, next);
  const shutter = h('button', { class: 'shutter', type: 'button', 'aria-label': 'Take a photo' }, h('i'));
  // the last frame, small; tap it for the whole roll as a strip of film
  const last = h('button', { type: 'button', class: `last${negative ? ' negative' : ''}${left >= event.frames ? ' empty' : ''}`, 'aria-label': 'Your roll', onclick: () => {
    stop();
    openReel({ event, onClose: () => { if (mode === 'live') start(); } });
  } });
  const pending = h('p', { class: 'pending', role: 'status' });
  // the couple's shot list: one prompt at a time, changing with each frame
  const prompts = event.shotList || [];
  const prompt = h('p', { class: 'prompt', hidden: !prompts.length });
  const showPrompt = () => { if (prompts.length) prompt.textContent = `Try: ${prompts[(frame - 1) % prompts.length]}`; };
  showPrompt();
  const flashBtn = h('button', { type: 'button', hidden: true, 'aria-pressed': 'true', onclick: () => { flashOn = !flashOn; flashBtn.setAttribute('aria-pressed', flashOn); flashBtn.textContent = flashOn ? 'flash on' : 'flash off'; } }, 'flash on');
  const flipBtn = h('button', { type: 'button', onclick: flip, hidden: true }, 'selfie');

  const view = h('section', { class: 'view cam' },
    h('div', { class: 'bar' }, h('span', { class: 'mono' }, event.monogram), h('span', {}, flashBtn, flipBtn)),
    film,
    h('div', { class: 'say' }, prompt, pending),
    h('div', { class: 'ctl' }, h('div', { class: 'count' }, h('div', { class: 'drum' }, drum), h('small', {}, 'left')), shutter, last),
    tabs, flash);
  mount(view, { tone: 'dark' });
  if (canLive) view.classList.add('capped');

  // The film is a scan of real 35mm negative. Portrait frames sit on it the way a half-frame camera shoots them:
  // one every four sprocket holes. All sizes come from the scan, as fractions of that distance (the pitch).
  let pitch = 0;
  const resized = new ResizeObserver(() => { if (!view.isConnected) return resized.disconnect(); if (film.clientWidth) { film.classList.add('still'); layout(); } });   // the film always fits its window exactly
  function layout() {
    const w = film.clientWidth, hgt = film.clientHeight;
    pitch = Math.min(hgt / 1.764, (w - 28) / 0.9665);
    film.style.setProperty('--P', `${pitch}px`);
    const gx = (w - pitch * 0.9665) / 2;
    film.style.setProperty('--gx', `${gx}px`);
    track.replaceChildren(...Array.from({ length: event.frames + 3 }, (_, k) => {
      const n = k, x = gx + (k - 1) * pitch, shot = shots.get(n);
      return [h('div', { class: `frame f${k % 3}`, 'data-n': n, style: `left:${x}px` }, shot ? h('div', { class: 'neg-shot', style: `background-image:url("${shot}")` }) : null),
        n > 0 ? h('span', { class: 'edge', style: `left:${x}px` }, `${n}  ${event.monogram} 400`) : null];
    }).flat().filter(Boolean));
    place();
    requestAnimationFrame(() => film.classList.remove('still'));
  }
  // a photo goes onto its piece of film as a negative
  function expose(n, url) {
    shots.set(n, url);
    track.querySelector(`[data-n="${n}"]`)?.replaceChildren(h('div', { class: 'neg-shot', style: `background-image:url("${url}")` }));
  }
  function place() { film.style.setProperty('--x', `${-(frame - 1) * pitch}px`); }

  function rollCounter(from, to) {
    clearTimeout(rolling);
    drum.classList.remove('roll');
    now.textContent = from; next.textContent = to;
    void drum.offsetWidth;
    drum.classList.add('roll');
    rolling = setTimeout(() => { now.textContent = to; drum.classList.remove('roll'); }, 160);
  }

  // The lens opens on the first press, because phones only trust camera requests that come from a tap.
  // If the camera is refused (or this is an app's built-in browser) the shutter quietly opens the
  // phone's own camera instead: no error screen, the same 27 frames.
  let mode = canLive && !rememberedNative() ? 'capped' : 'native', opening = null;
  async function start() {
    if (mode === 'native') return false;
    if (stream) return true;
    const asked = performance.now();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
      if (!view.isConnected) { stop(); return false; }
      video.srcObject = stream;
      video.classList.toggle('mirror', facing === 'user');
      flashBtn.hidden = facing !== 'user';
      flipBtn.hidden = false;
      await video.play().catch(() => {});
      if (mode !== 'live') { mode = 'live'; gate.classList.add('open'); view.classList.remove('capped'); }
      return true;
    } catch (err) {
      mode = 'native';
      // under ~300 ms means the phone refused without showing a question (a setting), longer means somebody tapped Don't Allow
      const ms = Math.round(performance.now() - asked);
      cameraPermission().then(state => {
        try { localStorage.setItem(NATIVE_KEY, state); } catch { /* private mode */ }
        api.diag({ what: `camera state ${state} after ${ms}ms`, error: err?.name || 'unknown', message: String(err?.message || '').slice(0, 120) });
      });
      flipBtn.hidden = true;
      view.classList.remove('capped');
      return false;
    }
  }
  const open = () => (opening ||= start().finally(() => { opening = null; }));
  function stop() { stream?.getTracks().forEach(t => t.stop()); stream = null; }
  function flip() { facing = facing === 'user' ? 'environment' : 'user'; flipBtn.textContent = facing === 'user' ? 'back camera' : 'selfie'; stop(); start(); }

  const picker = h('input', { type: 'file', accept: 'image/jpeg,image/*', capture: 'environment', hidden: true, onchange: () => { const f = picker.files[0]; if (f) takeFile(f); picker.value = ''; } });
  gate.append(picker);

  /** Grab exactly what the window shows, at up to 2048 px on the long side. */
  async function capture() {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw) return null;
    const gw = gate.clientWidth, gh = gate.clientHeight, aim = gw / gh;
    let sw = vw, sh = vw / aim;
    if (sh > vh) { sh = vh; sw = vh * aim; }
    const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
    const c = document.createElement('canvas');
    c.width = Math.round(sw * scale); c.height = Math.round(sh * scale);
    const g = c.getContext('2d');
    if (facing === 'user') { g.translate(c.width, 0); g.scale(-1, 1); }
    g.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, c.width, c.height);
    return new Promise(r => c.toBlob(r, 'image/jpeg', QUALITY));
  }

  async function takeFile(file) {
    const img = await createImageBitmap(file);
    const scale = Math.min(1, MAX_EDGE / Math.max(img.width, img.height));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.width * scale), height: Math.round(img.height * scale) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', QUALITY));
    // back from the phone's camera: the shot shows in the window for a moment, then the film winds on
    const url = URL.createObjectURL(blob);
    review.style.backgroundImage = `url(${url})`;
    review.classList.add('on');
    blink.classList.add('on'); setTimeout(() => blink.classList.remove('on'), 90);
    setTimeout(() => { review.classList.remove('on'); spend(blob); }, 1100);
  }

  function spend(blob) {
    if (!blob || left <= 0) return null;
    const cid = queue.add(blob);
    const url = URL.createObjectURL(blob);
    last.style.backgroundImage = `url(${url})`;
    expose(frame, url);
    last.classList.remove('empty');
    rollCounter(left, left - 1);
    left -= 1; frame += 1;
    place();
    showPrompt();
    if (left === 3) import('./canister.js').catch(() => {});   // fetch the 3D tin before it's needed
    if (left === 0) { shutter.disabled = true; setTimeout(() => { stop(); rollEnd({ event, onDone }); }, recording ? 3400 : 900); }
    return cid;
  }

  async function shoot() {
    if (left <= 0) return;
    blink.classList.add('on');
    setTimeout(() => blink.classList.remove('on'), 80);
    if (facing === 'user' && flashOn) { flash.classList.add('on'); setTimeout(() => flash.classList.remove('on'), 140); }
    navigator.vibrate?.(8);
    return spend(await capture());
  }

  // Live photos: keep holding the shutter and the camera keeps recording for up to 3 seconds.
  // The still is taken the moment you press, so a normal tap stays instant. 5 per roll.
  const liveMime = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'].find(t => window.MediaRecorder?.isTypeSupported?.(t));
  const liveTag = h('span', { class: 'live-tag', 'aria-hidden': 'true' }, 'LIVE');
  gate.append(liveTag);
  let holdTimer = null, recording = null;
  function startLive(shotCid) {
    if (!liveMime || !stream || liveLeft <= 0) return;
    const chunks = [], rec = new MediaRecorder(stream, { mimeType: liveMime, videoBitsPerSecond: 1_200_000 });
    const began = performance.now();
    recording = { rec, began, shotCid };
    rec.ondataavailable = e => e.data.size && chunks.push(e.data);
    rec.onstop = async () => {
      const long = performance.now() - began >= 1200;
      recording = null;
      view.classList.remove('recording');
      if (!long || !(await shotCid)) return;
      liveLeft -= 1;
      queue.addLive(await shotCid, new Blob(chunks, { type: liveMime.split(';')[0] }));
      pending.textContent = `Live photo kept, ${liveLeft} left`;
      setTimeout(() => { if (pending.textContent.startsWith('Live')) pending.textContent = ''; }, 2500);
    };
    rec.start();
    view.classList.add('recording');
    setTimeout(() => recording?.rec === rec && rec.state === 'recording' && rec.stop(), 3000);
  }
  function endHold() {
    clearTimeout(holdTimer);
    if (recording?.rec.state === 'recording') recording.rec.stop();
  }

  // Live shots fire on pointerdown, so the shutter feels instant. Everything else (opening the lens,
  // the phone's own camera) runs on click: iPhones only let a page open the camera picker from a
  // click or touchend, never from a touch's pointerdown.
  function openOrPick() {
    if (left <= 0 || mode === 'live') return;
    if (mode === 'native') return picker.click();
    const wasOpening = !!opening;   // already opening by itself because the camera was allowed before
    open().then(ok => {
      if (ok && wasOpening) shoot();
      else if (!ok && mode === 'native') picker.click();   // may need a second tap if the permission prompt took long
    });
  }
  shutter.addEventListener('pointerdown', e => {
    shutter.classList.add('down');
    if (mode === 'live' && stream) {
      e.preventDefault();
      const shot = shoot();
      clearTimeout(holdTimer);
      holdTimer = setTimeout(() => startLive(shot), 450);
    }
  });
  shutter.addEventListener('click', openOrPick);
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) shutter.addEventListener(t, () => { shutter.classList.remove('down'); endHold(); });
  shutter.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && mode === 'live' && stream) { e.preventDefault(); shoot(); } });

  const showPending = n => { pending.textContent = n ? `${plural(n, 'frame')} waiting for signal` : ''; };
  queue.onChange(showPending);
  queue.pendingCount().then(showPending);
  document.addEventListener('visibilitychange', function vis() {
    if (!view.isConnected) { stop(); return document.removeEventListener('visibilitychange', vis); }
    if (document.hidden) stop(); else if (mode === 'live') start();
  });
  resized.observe(film);
  if (left <= 0) shutter.disabled = true;
  layout();
  // show the newest frame already on the server in the little window
  if (left < event.frames) api.reel().then(r => { const f = r.frames.at(-1); if (f && !shots.has(f.frame)) expose(f.frame, api.photoUrl(f.id, true)); if (f && !last.style.backgroundImage) last.style.backgroundImage = `url(${api.photoUrl(f.id, true)})`; }).catch(() => {});
  // if the camera was allowed before, open the lens straight away; if it was refused, the very first tap
  // opens the phone's own camera (no second tap needed)
  if (rememberedNative()) view.classList.remove('capped');
  if (canLive) cameraPermission().then(state => {
    if (!view.isConnected) return;
    if (state === 'denied') { mode = 'native'; view.classList.remove('capped'); return; }
    const before = rememberedNative();
    const settingChanged = before && before !== state && state !== 'unknown';
    if (state !== 'granted' && !settingChanged) return;
    forgetNative();
    if (mode !== 'live') { mode = 'capped'; view.classList.add('capped'); }
    if (state === 'granted') open();
  });
}
