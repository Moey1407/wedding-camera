// Shots wait here until the upload succeeds, so a dead signal on the dance floor never loses a frame.
// Each one is held in memory and also written to the phone (IndexedDB), so it survives the page closing.
// Written as plain bytes: Safari's private tabs refuse to store a Blob. If the phone won't store anything at all,
// the shot still sends from memory, and leaving the page early asks first.
import { api, slug } from './api.js';
import { h, plural } from './dom.js';

const DB = 'wedcam', STORE = 'shots';
let db;
function open() {
  if (db) return db;
  db = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'cid' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return db;
}
async function tx(mode, fn) {
  const d = await open();
  return new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode), out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out?.result);
    t.onerror = () => reject(t.error);
  });
}

const held = new Map();      // everything waiting, by client id
const unsaved = new Set();   // the ones this phone refused to store
let loaded = null;           // what was left over from an earlier visit, read once
// Safari's storage sometimes hangs when it opens, so nothing on screen ever waits for it more than a moment.
const atMost = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
const load = () => loaded ||= atMost(tx('readonly', s => s.getAll()).then(all => all.forEach(x => {
  if (x.event === slug && !held.has(x.cid)) held.set(x.cid, { ...x, blob: x.blob || new Blob([x.bytes], { type: x.type }) });
}), () => { /* nothing can be stored here, so nothing is left over */ }).then(() => { if (held.size) flush(); }), 1200);
const waiting = async () => { await load(); return [...held.values()].sort((a, b) => a.at - b.at); };

async function keep(shot) {
  held.set(shot.cid, shot);
  unsaved.add(shot.cid);   // until it's safely written
  try {
    const { blob, ...rest } = shot;
    const bytes = await blob.arrayBuffer();
    if (held.has(shot.cid)) await tx('readwrite', s => s.put({ ...rest, bytes, type: blob.type }));
    if (!held.has(shot.cid)) await tx('readwrite', s => s.delete(shot.cid));   // it was sent while we were writing it
    unsaved.delete(shot.cid);
  } catch { /* stays in memory until it's sent */ }
}
async function drop(cid) {
  held.delete(cid); unsaved.delete(cid);
  await atMost(tx('readwrite', s => s.delete(cid)).catch(() => {}), 1200);
}
addEventListener('beforeunload', e => { if (unsaved.size) e.preventDefault(); });

const listeners = new Set();
/** Called with the number of frames waiting whenever it changes. Returns a function that stops listening. */
export const onChange = fn => { listeners.add(fn); return () => listeners.delete(fn); };
const changed = async () => { const n = await pendingCount(); listeners.forEach(fn => fn(n)); };

/** Shots still on this phone; pass the ids the server already has so an upload in flight isn't counted twice. */
export async function pendingCount(sent = []) {
  const have = new Set(sent);
  return (await waiting()).filter(x => x.kind !== 'live' && !have.has(x.cid)).length;
}

/** Shots still waiting on this phone, oldest first, so the reel can show them before they upload. */
export async function pendingShots() {
  return (await waiting()).filter(x => x.kind !== 'live');
}

/** A quiet line that says when frames are still on their way, so nobody closes the page on them. */
export function sendingLine() {
  const line = h('p', { class: 'small sending', role: 'status' });
  const show = n => {
    if (!line.isConnected && line.dataset.seen) return stop();
    if (line.isConnected) line.dataset.seen = '1';
    line.textContent = n ? `Sending ${plural(n, 'photo')}. Keep this page open.` : '';
  };
  const stop = onChange(show);
  pendingCount().then(show);
  return line;
}

export function newClientId() {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]));
}

export async function add(blob) {
  const cid = newClientId();
  keep({ cid, event: slug, blob, at: Date.now() });
  changed();
  flush();
  return cid;
}

/** The moving part of a live photo, sent after its still. */
export async function addLive(photoCid, blob) {
  keep({ cid: `live-${photoCid}`, kind: 'live', photoCid, event: slug, blob, at: Date.now() });
  flush();
}

/** A small copy for the grids (about 70 KB), so nobody downloads 27 full photos over venue WiFi. */
async function small(blob) {
  const im = await createImageBitmap(blob), k = Math.min(1, 720 / Math.max(im.width, im.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(im.width * k), height: Math.round(im.height * k) });
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
  im.close?.();
  return new Promise(r => c.toBlob(r, 'image/jpeg', 0.8));
}
/** Send a frame, then its small copy. The small copy is a bonus: without it the original is shown. */
export async function send(blob, cid) {
  const res = await api.upload(blob, cid);
  if (res.ok) await small(blob).then(s => api.uploadSmall(s, cid)).catch(() => {});
  return res;
}

let running = false, wait = 1000, timer = null;
/** Upload everything waiting, oldest first, including frames taken meanwhile. Retries with growing gaps while the network is bad. */
export async function flush() {
  if (running) return;
  running = true;
  clearTimeout(timer);
  try {
    // look again after each one: a frame taken during an upload must not wait for the next visit
    for (let shot; (shot = (await waiting())[0]);) {
      const res = shot.kind === 'live' ? await api.uploadLive(shot.blob, shot.photoCid) : await send(shot.blob, shot.cid);
      // 409: the roll was already full; 413/415: the phone made something we can't keep. Either way, stop retrying it.
      // a clip whose still hasn't arrived yet gets 404: keep it and try again
      if (!res.ok && ![409, 413, 415].includes(res.status)) throw new Error(`upload ${res.status}`);
      await drop(shot.cid);
      wait = 1000;
      changed();
    }
  } catch {
    wait = Math.min(wait * 2, 30000);
    timer = setTimeout(flush, wait);
  } finally {
    running = false;
    changed();
  }
}

addEventListener('online', flush);
document.addEventListener('visibilitychange', () => { if (!document.hidden) flush(); });
