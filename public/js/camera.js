// The night: a still window in a film gate. Press, and the film winds on behind it.
import { h, mount, plural } from './dom.js';
import * as queue from './queue.js';

const MAX_EDGE = 2048, QUALITY = 0.85;
const inAppBrowser = /Instagram|FBAN|FBAV|Line\/|Snapchat|TikTok|WhatsApp/i.test(navigator.userAgent);

export function cameraView({ event, left, onDone, tabs }) {
  let frame = event.frames - left + 1, facing = 'environment', stream = null, flashOn = true, rolling = null;

  const video = h('video', { playsinline: true, muted: true, autoplay: true, 'aria-label': 'Camera view' });
  const blink = h('div', { class: 'blink' });
  const flash = h('div', { class: 'screenflash' });
  const track = h('div', { class: 'track' });
  const gate = h('div', { class: 'gate' }, video, blink);
  const film = h('div', { class: 'film still' }, h('div', { class: 'holes t' }), h('div', { class: 'holes b' }), track, gate);
  const now = h('span', {}, String(left)), next = h('span', {}, String(left - 1));
  const drum = h('div', {}, now, next);
  const shutter = h('button', { class: 'shutter', type: 'button', 'aria-label': 'Take a photo' }, h('i'));
  const last = h('div', { class: 'last', 'aria-hidden': 'true' });
  const pending = h('p', { class: 'pending', role: 'status' });
  const flashBtn = h('button', { type: 'button', hidden: true, 'aria-pressed': 'true', onclick: () => { flashOn = !flashOn; flashBtn.setAttribute('aria-pressed', flashOn); flashBtn.textContent = flashOn ? 'flash on' : 'flash off'; } }, 'flash on');
  const flipBtn = h('button', { type: 'button', onclick: flip }, 'selfie');

  const view = h('section', { class: 'view cam' },
    h('div', { class: 'bar' }, h('span', { class: 'mono' }, event.monogram), h('span', {}, flashBtn, flipBtn)),
    film,
    h('div', { class: 'ctl' }, h('div', { class: 'count' }, h('div', { class: 'drum' }, drum), h('small', {}, 'left')), shutter, last),
    pending, tabs, flash);
  mount(view, { dark: true });

  // the film: one frame per exposure, one gate-width apart, with the edge numbers printed on it
  let pitch = 0;
  function layout() {
    const w = film.clientWidth, gw = w - 36;
    pitch = gw + 16;
    track.replaceChildren(...Array.from({ length: event.frames + 1 }, (_, i) => {
      const x = 18 + i * pitch, n = i + 1;
      return [h('div', { class: 'frame', style: `left:${x}px;width:${gw}px` }),
        h('span', { class: 'edge', style: `left:${x + 2}px` }, `${n} ▸ ${n}A`),
        h('span', { class: 'edge', style: `left:${x + gw - 58}px` }, `${event.monogram} 400`)];
    }).flat());
    place();
    requestAnimationFrame(() => film.classList.remove('still'));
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

  async function start() {
    stop();
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false });
      video.srcObject = stream;
      video.classList.toggle('mirror', facing === 'user');
      flashBtn.hidden = facing !== 'user';
    } catch {
      fallback();
    }
  }
  function stop() { stream?.getTracks().forEach(t => t.stop()); stream = null; }
  function flip() { facing = facing === 'user' ? 'environment' : 'user'; flipBtn.textContent = facing === 'user' ? 'back camera' : 'selfie'; start(); }

  // in-app browsers and refused permissions: the phone's own camera app still works through a file picker
  const picker = h('input', { type: 'file', accept: 'image/jpeg,image/*', capture: 'environment', hidden: true, onchange: () => { const f = picker.files[0]; if (f) takeFile(f); picker.value = ''; } });
  function fallback() {
    gate.replaceChildren(h('div', { class: 'fallback' },
      h('p', { class: 'mono' }, inAppBrowser ? 'Open this in Safari or Chrome' : 'The camera is blocked'),
      h('p', { class: 'small', style: 'color:var(--night-muted)' }, inAppBrowser
        ? 'This app’s built-in browser won’t show a live camera. Use the menu to open in your browser, or take photos with your phone’s camera below.'
        : 'Allow the camera in your browser settings and reload, or take photos with your phone’s camera below.'),
      h('button', { class: 'btn ghost', type: 'button', onclick: () => picker.click() }, 'Use my phone’s camera'),
      picker));
    shutter.onpointerdown = e => { e.preventDefault(); picker.click(); };
  }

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
    spend(blob);
  }

  function spend(blob) {
    if (!blob || left <= 0) return;
    queue.add(blob);
    last.style.backgroundImage = `url(${URL.createObjectURL(blob)})`;
    rollCounter(left, left - 1);
    left -= 1; frame += 1;
    place();
    if (left === 0) { shutter.disabled = true; setTimeout(() => { stop(); onDone(); }, 900); }
  }

  async function shoot() {
    if (left <= 0) return;
    blink.classList.add('on');
    setTimeout(() => blink.classList.remove('on'), 80);
    if (facing === 'user' && flashOn) { flash.classList.add('on'); setTimeout(() => flash.classList.remove('on'), 140); }
    navigator.vibrate?.(8);
    spend(await capture());
  }

  shutter.addEventListener('pointerdown', e => { if (!stream) return; e.preventDefault(); shutter.classList.add('down'); shoot(); });
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) shutter.addEventListener(t, () => shutter.classList.remove('down'));
  shutter.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && stream) { e.preventDefault(); shoot(); } });

  const showPending = n => { pending.textContent = n ? `${plural(n, 'frame')} waiting for signal` : ''; };
  queue.onChange(showPending);
  queue.pendingCount().then(showPending);
  document.addEventListener('visibilitychange', function vis() {
    if (!view.isConnected) { stop(); return document.removeEventListener('visibilitychange', vis); }
    document.hidden ? stop() : start();
  });
  addEventListener('resize', () => view.isConnected && layout());
  if (left <= 0) shutter.disabled = true;
  layout();
  start();
}
