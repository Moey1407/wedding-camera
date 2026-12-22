// Shots wait here (in IndexedDB) until the upload succeeds, so a dead signal on the dance floor never loses a frame.
import { api, slug } from './api.js';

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

const listeners = new Set();
export const onChange = fn => listeners.add(fn);
const changed = async () => { const n = await pendingCount(); listeners.forEach(fn => fn(n)); };

/** Shots still on this phone; pass the ids the server already has so an upload in flight isn't counted twice. */
export async function pendingCount(sent = []) {
  const all = await tx('readonly', s => s.getAll());
  const have = new Set(sent);
  return all.filter(x => x.event === slug && x.kind !== 'live' && !have.has(x.cid)).length;
}

/** Shots still waiting on this phone, oldest first, so the reel can show them before they upload. */
export async function pendingShots() {
  const all = await tx('readonly', s => s.getAll());
  return all.filter(x => x.event === slug && x.kind !== 'live').sort((a, b) => a.at - b.at);
}

export function newClientId() {
  const b = crypto.getRandomValues(new Uint8Array(12));
  return btoa(String.fromCharCode(...b)).replace(/[+/=]/g, c => ({ '+': '-', '/': '_', '=': '' }[c]));
}

export async function add(blob) {
  const cid = newClientId();
  await tx('readwrite', s => s.put({ cid, event: slug, blob, at: Date.now() }));
  changed();
  flush();
  return cid;
}

/** The moving part of a live photo, sent after its still. */
export async function addLive(photoCid, blob) {
  await tx('readwrite', s => s.put({ cid: `live-${photoCid}`, kind: 'live', photoCid, event: slug, blob, at: Date.now() }));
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
/** Upload everything waiting, oldest first. Retries with growing gaps while the network is bad. */
export async function flush() {
  if (running) return;
  running = true;
  clearTimeout(timer);
  try {
    const all = (await tx('readonly', s => s.getAll())).filter(x => x.event === slug).sort((a, b) => a.at - b.at);
    for (const shot of all) {
      const res = shot.kind === 'live' ? await api.uploadLive(shot.blob, shot.photoCid) : await send(shot.blob, shot.cid);
      // 409: the roll was already full; 413/415: the phone made something we can't keep. Either way, stop retrying it.
      // a clip whose still hasn't arrived yet gets 404: keep it and try again
      if (res.ok || [409, 413, 415].includes(res.status)) await tx('readwrite', s => s.delete(shot.cid));
      else throw new Error(`upload ${res.status}`);
    }
    wait = 1000;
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
