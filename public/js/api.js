// One place for every call to the server.
export const slug = location.pathname.split('/')[2] || '';
const base = `/api/e/${encodeURIComponent(slug)}`;

async function call(path, opts = {}) {
  const res = await fetch(base + path, { credentials: 'same-origin', ...opts });
  const data = res.headers.get('content-type')?.includes('json') ? await res.json() : null;
  // an answer that isn't ours (a host waking up or swapping copies) is never "not found"
  if (!data) throw Object.assign(new Error('waking up'), { status: 503 });
  if (!res.ok) throw Object.assign(new Error(data.error || `error ${res.status}`), { status: res.status });
  return data;
}
/** The server's time, whatever this phone's own clock says. */
export const clockNow = () => Date.now() + skew;
let skew = 0;
const SAVED = `state:${slug}`;
/** What this phone last knew, kept so the camera still opens with no signal. */
export const saved = {
  read: () => { try { return JSON.parse(localStorage.getItem(SAVED)); } catch { return null; } },
  write: s => { try { localStorage.setItem(SAVED, JSON.stringify(s)); } catch { /* private mode */ } },
  /** A frame has reached the server since. */
  sent(cid) { const s = this.read(); if (s?.me && !s.me.sent.includes(cid)) { s.me.sent.push(cid); s.me.used += 1; s.me.left = Math.max(0, s.me.left - 1); this.write(s); } }
};
async function state() {
  const s = await call('');
  if (s.now) skew = s.now - Date.now();
  saved.write({ ...s, skew });
  return s;
}
const send = (method, path, body, headers = {}) =>
  call(path, { method, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

export const api = {
  state,
  /** The last known state, for a phone with no signal. */
  offlineState: () => { const s = saved.read(); if (s) { skew = s.skew || 0; s.offline = true; const t = clockNow(); s.camera = s.event.opensAt && t < Date.parse(s.event.opensAt) ? 'before' : s.event.closesAt && t >= Date.parse(s.event.closesAt) ? 'closed' : 'open'; } return s; },
  join: name => send('POST', '/join', { name }),
  claim: ticket => send('POST', '/claim', { ticket }),
  reminderUrl: `${base}/reminder`,
  openingUrl: `${base}/reminder?for=opening`,
  note: note => send('PUT', '/note', note),   // { note } typed or { ink } handwritten
  test: action => send('POST', '/test', { action }),
  diag: info => fetch(`${base}/diag`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...info, ua: navigator.userAgent.slice(0, 160) }), keepalive: true }).catch(() => {}),
  roll: () => call('/roll'),
  reel: () => call('/reel'),
  paper: () => call('/paper'),
  deleteMine: () => call('/mine', { method: 'DELETE' }),
  circle: ids => send('PUT', '/circles', { ids }),
  album: q => call(`/album?q=${encodeURIComponent(q || '')}`),
  photoUrl: (id, small) => `${base}/photo/${encodeURIComponent(id)}${small ? '?s=small' : ''}`,
  pick: (id, on) => send('PUT', `/pick/${encodeURIComponent(id)}`, { on }),
  liveUrl: id => `${base}/live/${encodeURIComponent(id)}`,
  uploadLive: (blob, clientId) => fetch(`${base}/live`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': blob.type || 'video/mp4', 'x-client-id': clientId }, body: blob }),
  uploadSmall: (blob, clientId) => fetch(`${base}/small`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'image/jpeg', 'x-client-id': clientId }, body: blob }),
  // takenAt: when it was shot (by the server's clock), so a photo sent hours later still has the right time
  upload: (blob, clientId, takenAt) => fetch(`${base}/photos`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'image/jpeg', 'x-client-id': clientId, ...(takenAt ? { 'x-taken-at': String(Math.round(takenAt)) } : {}) }, body: blob }),
  admin: key => ({
    key,
    get: () => call('/admin/settings', { headers: { 'x-admin-key': key } }),
    save: body => send('PUT', '/admin/settings', body, { 'x-admin-key': key }),
    album: () => call('/album', { headers: { 'x-admin-key': key } }),
    paper: () => call('/paper', { headers: { 'x-admin-key': key } }),
    remove: id => call(`/admin/photos/${encodeURIComponent(id)}`, { method: 'DELETE', headers: { 'x-admin-key': key } }),
    hide: (id, hidden) => send('PATCH', `/admin/photos/${encodeURIComponent(id)}`, { hidden }, { 'x-admin-key': key }),
    photo: async (id, small) => URL.createObjectURL(await (await fetch(`${base}/photo/${encodeURIComponent(id)}${small ? '?s=small' : ''}`, { headers: { 'x-admin-key': key } })).blob()),
    blob: async id => (await fetch(`${base}/photo/${encodeURIComponent(id)}`, { headers: { 'x-admin-key': key } })).blob(),
    live: async id => (await fetch(`${base}/live/${encodeURIComponent(id)}`, { headers: { 'x-admin-key': key } })).blob()
  })
};
