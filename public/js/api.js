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
const send = (method, path, body, headers = {}) =>
  call(path, { method, headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });

export const api = {
  state: () => call(''),
  join: name => send('POST', '/join', { name }),
  claim: ticket => send('POST', '/claim', { ticket }),
  reminderUrl: `${base}/reminder`,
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
  upload: (blob, clientId) => fetch(`${base}/photos`, { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'image/jpeg', 'x-client-id': clientId }, body: blob }),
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
