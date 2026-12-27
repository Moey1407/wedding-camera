// Lets the camera open with no signal. Always asks the network first, so an update is never held back;
// the copy on the phone is only used when the network doesn't answer.
const CACHE = 'wedcam-1';
const mine = req => req.method === 'GET' && new URL(req.url).origin === location.origin && !/^\/(api\/|version|samples\/)/.test(new URL(req.url).pathname);
// a host that's waking up answers with a page of its own; never keep that in place of a script
const good = (path, res) => res.ok && res.type === 'basic' && (/\.(m?js|css|webp|woff2|jpg|png|svg|wasm)$/.test(path) === !/text\/html/.test(res.headers.get('content-type') || ''));

addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k); await clients.claim(); })()));
// the page says which files it used
addEventListener('message', e => {
  if (!Array.isArray(e.data)) return;
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(e.data.filter(p => typeof p === 'string' && p.startsWith('/')).slice(0, 200).map(async p => {
    try { const res = await fetch(p, { cache: 'no-cache' }); if (good(p, res)) await c.put(p, res); } catch { /* next time */ }
  }))));
});
addEventListener('fetch', e => {
  if (!mine(e.request)) return;
  const url = new URL(e.request.url), page = e.request.mode === 'navigate', couple = /\/couple$|\/screen$/.test(url.pathname);
  if (page && couple) return;
  const key = page ? '/' : url.pathname;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), kept = await c.match(key);
    const live = fetch(e.request).then(res => { if (good(key, res)) c.put(key, res.clone()); return res; });
    if (!kept) return live;
    live.catch(() => {});
    // a weak signal counts as none after a few seconds
    return Promise.race([live.catch(() => kept), new Promise(r => setTimeout(() => r(kept), 4000))]);
  })());
});
