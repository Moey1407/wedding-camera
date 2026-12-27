// The night: a still window in a film gate. Press, and the film winds on behind it.
import { h, mount, plural } from './dom.js';
import * as queue from './queue.js';
import { openReel } from './reel.js';
import { rollEnd } from './ending.js';
import { api, clockNow } from './api.js';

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

const ask = facing => navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
// The camera is asked for on "Take your camera", so the window is already live when the camera appears,
// and a phone that refuses is known about before the first press of the shutter.
let warm = null;
export function warmCamera() {
  if (!canLive) return Promise.resolve();
  const began = performance.now();
  warm = ask('environment').then(stream => ({ stream }), err => ({ err, ms: Math.round(performance.now() - began) }));
  return Promise.race([warm, new Promise(r => setTimeout(r, 20000))]);
}
/** Let go of a camera that was asked for but isn't needed after all. */
export function coolCamera() { warm?.then(w => w.stream?.getTracks().forEach(t => t.stop())); warm = null; }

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
  // only on a phone that blocks the camera: how to get the live window
  const help = h('button', { class: 'quiet cam-help', type: 'button', hidden: true, onclick: () => cameraHelp(event) }, 'Use the camera right here instead');
  const flashBtn = h('button', { type: 'button', hidden: true, 'aria-pressed': 'true', onclick: () => { flashOn = !flashOn; flashBtn.setAttribute('aria-pressed', flashOn); flashBtn.textContent = flashOn ? 'flash on' : 'flash off'; } }, 'flash on');
  const flipBtn = h('button', { type: 'button', onclick: flip, hidden: true }, 'selfie');

  const view = h('section', { class: 'view cam' },
    h('div', { class: 'bar' }, h('span', { class: 'mono' }, event.monogram), h('span', {}, flashBtn, flipBtn)),
    film,
    h('div', { class: 'say' }, prompt, pending), help,
    h('div', { class: 'ctl' }, h('div', { class: 'count' }, h('div', { class: 'drum' }, drum), h('small', {}, 'left')), shutter, last),
    tabs, flash);
  mount(view, { tone: 'dark' });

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
      return [h('div', { class: "frame", 'data-n': n, style: `left:${x}px` }, shot ? h('div', { class: 'neg-shot', style: `background-image:url("${shot}")` }) : null),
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

  // The lens opens by itself. If the camera is refused (or this is an app's built-in browser) the shutter opens the
  // phone's own camera instead: one press, no error screen, the same 27 frames.
  let mode = !canLive || rememberedNative() ? 'native' : 'capped', opening = null, picking = false;
  async function start() {
    if (!canLive) return false;
    if (stream) return true;
    const asked = performance.now();
    let ms;
    try {
      const w = facing === 'environment' && warm ? await warm : null; warm = null;
      if (w?.err) { ms = w.ms; throw w.err; }
      stream = w?.stream || await ask(facing);
      if (!view.isConnected || picking) { stop(); return false; }
      video.srcObject = stream;
      video.classList.toggle('mirror', facing === 'user');
      flashBtn.hidden = facing !== 'user';
      flipBtn.hidden = false;
      await video.play().catch(() => {});
      if (mode !== 'live') { mode = 'live'; gate.classList.add('open'); view.classList.remove('capped'); }
      help.hidden = true; forgetNative();
      return true;
    } catch (err) {
      mode = 'native';
      ms ??= Math.round(performance.now() - asked);
      try { localStorage.setItem(NATIVE_KEY, '1'); } catch { /* private mode */ }
      api.diag({ what: `camera refused after ${ms}ms`, error: err?.name || 'unknown', message: String(err?.message || '').slice(0, 120) });
      flipBtn.hidden = true;
      view.classList.remove('capped');
      help.hidden = err?.name !== 'NotAllowedError';
      return false;
    }
  }
  const open = () => (opening ||= start().finally(() => { opening = null; }));
  function stop() { stream?.getTracks().forEach(t => t.stop()); stream = null; }
  function flip() { facing = facing === 'user' ? 'environment' : 'user'; flipBtn.textContent = facing === 'user' ? 'back camera' : 'selfie'; stop(); start(); }

  const picker = h('input', { type: 'file', accept: 'image/jpeg,image/*', capture: 'environment', hidden: true, oncancel: () => { picking = false; }, onchange: () => { picking = false; const f = picker.files[0]; if (f) takeFile(f); picker.value = ''; } });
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
    if (mode === 'native') { picking = true; return picker.click(); }
    open().then(ok => { if (ok) shoot(); });   // pressed while the lens was still opening: the photo is taken as soon as it is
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

  // where the photos are: still on this phone, or safely away
  let waited = 0;
  const showPending = n => {
    if (n && (navigator.onLine === false || n > 1)) { waited = n; pending.textContent = `${plural(n, 'photo')} saved on this phone, sending when there’s signal`; }
    else if (!n && waited) { waited = 0; pending.textContent = 'All your photos are safe'; setTimeout(() => { if (pending.textContent.startsWith('All')) pending.textContent = ''; }, 3000); }
    else if (!n) pending.textContent = '';
  };
  queue.onChange(showPending);
  queue.pendingCount().then(showPending);
  document.addEventListener('visibilitychange', function vis() {
    if (!view.isConnected) { stop(); return document.removeEventListener('visibilitychange', vis); }
    if (document.hidden) stop(); else if (mode === 'live') start();
  });
  // the camera closes for everyone together; the last half hour says so
  if (event.closesAt) (function closing() {
    const ms = Date.parse(event.closesAt) - clockNow();
    if (ms <= 0) { if (view.isConnected && !recording) { stop(); onDone(); } return; }
    if (ms < 18e5) { prompt.hidden = false; prompt.textContent = ms < 6e4 ? 'Last minute' : `The camera closes in ${plural(Math.ceil(ms / 6e4), 'minute')}`; }
    setTimeout(() => view.isConnected && closing(), Math.min(ms, 15000));
  })();
  resized.observe(film);
  if (left <= 0) shutter.disabled = true;
  layout();
  // show the newest frame already on the server in the little window
  if (left < event.frames) api.reel().then(r => { const f = r.frames.at(-1); if (f && !shots.has(f.frame)) expose(f.frame, api.photoUrl(f.id, true)); if (f && !last.style.backgroundImage) last.style.backgroundImage = `url(${api.photoUrl(f.id, true)})`; }).catch(() => {});
  // open the lens straight away. A phone that refused last time can use its own camera meanwhile, and is quietly tried
  // again, so changing the setting is all it takes to get the live window back.
  if (mode === 'capped') view.classList.add('capped');
  open();
}

/** The steps that bring the live camera back on an iPhone. Safari only notices the change after it has been closed. */
function cameraHelp(event) {
  const iPhone = /iPhone|iPad/.test(navigator.userAgent);
  const steps = iPhone
    ? ['Open the iPhone’s Settings, then Apps, then Safari.', 'Tap Camera and choose Allow.', 'Close Safari completely: swipe up, then swipe Safari away.', 'Open this link again.']
    : ['Tap the icon beside the address at the top.', 'Open Permissions and allow the camera.', 'Reload this page.'];
  const box = h('dialog', { class: 'cam-steps', 'aria-label': 'Turn the camera on', onclose: () => box.remove() },
    h('h2', {}, 'Your phone is blocking the camera here'),
    h('p', {}, `You can keep shooting with the phone’s own camera. To see ${event.nameA} and ${event.nameB} right in this window:`),
    h('ol', {}, steps.map(t => h('li', {}, t))),
    h('button', { class: 'btn', type: 'button', onclick: () => box.close() }, 'Got it'));
  document.body.append(box); box.showModal();
}
