// Opening time, and photos that survive no signal, a lost sign-in, a half-finished upload, a full roll and a closed page.
const { chromium } = require(process.env.PLAYWRIGHT || '/home/claude/.npm-global/lib/node_modules/@playwright/mcp/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8788', URL = `${BASE}/e/naadira-muhammed`, API = `${BASE}/api/e/naadira-muhammed`, KEY = process.env.KEY;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const errors = []; let bad = 0;
  const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, extra); };
  const save = data => fetch(`${API}/admin/settings`, { method: 'PUT', headers: { 'x-admin-key': KEY, 'content-type': 'application/json' }, body: JSON.stringify(data) }).then(r => r.status);
  const phone = async () => { const c = await b.newContext({ viewport: { width: 393, height: 641 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }); const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); return { c, p }; };
  const state = p => p.evaluate(u => fetch(u).then(r => r.json()), API);
  const shoot = async (p, n) => { for (let i = 0; i < n; i++) { await p.tap('.shutter'); await p.waitForTimeout(450); } };

  // opening
  await save({ opensAt: new Date(Date.now() + 9000).toISOString(), closesAt: null });
  const a = await phone(), z = await phone();
  await z.p.addInitScript(() => { const real = Date.now; Date.now = () => real() + 3600e3; });   // a phone whose clock is an hour fast
  await Promise.all([a.p.goto(URL), z.p.goto(URL)]);
  await a.p.waitForSelector('.join .countdown'); await a.p.waitForTimeout(3000); await a.p.screenshot({ path: 'tests/shots/opening.png' });
  check('before: counts down, no camera button', !(await a.p.isVisible('text=Take your camera')), await a.p.textContent('.countdown'));
  check('before: a phone with the wrong clock counts the same', /^00:00:0/.test(await z.p.textContent('.countdown')), await z.p.textContent('.countdown'));
  check('before: the welcome still fits one screen', await a.p.evaluate(() => { const f = document.querySelector('.join'); return f.scrollHeight <= f.clientHeight; }));
  const times = await Promise.all([a, z].map(async x => { await x.p.waitForSelector('text=Take your camera', { timeout: 15000 }); return performance.now(); }));
  check('opens on both phones within a second of each other', Math.abs(times[0] - times[1]) < 1000, `${Math.round(Math.abs(times[0] - times[1]))} ms`);
  const cal = await fetch(`${API}/reminder?for=opening`); check('calendar reminder for the opening', cal.headers.get('content-type').startsWith('text/calendar') && /your camera opens/.test(await cal.text()));

  // no signal
  const { p, c } = a;
  await p.fill('#name', 'Mo'); await p.tap('text=Take your camera'); await p.waitForSelector('.gate.open'); await shoot(p, 1);
  await p.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 15000 }); await p.waitForTimeout(5000);
  await c.setOffline(true); await shoot(p, 3); await p.waitForTimeout(600);
  check('no signal: photos kept on the phone, and it says so', /3 photos saved on this phone/.test(await p.textContent('.pending')), await p.textContent('.pending'));
  await p.reload(); await p.waitForSelector('.view.cam', { timeout: 15000 }).catch(() => {});
  check('no signal: the page still opens after closing it', await p.isVisible('.view.cam'));
  await p.waitForSelector('.gate.open').catch(() => {}); await p.waitForTimeout(600);
  check('no signal: the counter is right', (await p.textContent('.drum')).startsWith('23'), await p.textContent('.drum'));
  await shoot(p, 1); await p.screenshot({ path: 'tests/shots/offline.png' });
  const shotAt = Date.now(); await p.waitForTimeout(3000);
  await c.setOffline(false); const back = Date.now();
  let s; for (let i = 0; i < 80; i++) { s = await state(p); if (s.me.used === 5) break; await p.waitForTimeout(500); } check('signal back: every photo arrives', s.me.used === 5, `${s.me.used} of 5 in ${((Date.now() - back) / 1000).toFixed(1)} s`);
  const reel = await p.evaluate(u => fetch(u + '/reel').then(r => r.json()), API), admin = await (await fetch(`${API}/album`, { headers: { 'x-admin-key': KEY } })).json();
  const last = admin.photos.find(x => x.id === reel.frames.at(-1).id); check('and has the time it was shot, not when it arrived', Math.abs(Date.parse(last.takenAt.replace(' ', 'T') + 'Z') - shotAt) < 2500, last.takenAt);

  // half an upload: the server's answer names fewer bytes, so the phone keeps its copy and sends again
  let lied = 0; await p.route('**/photos', async r => { if (r.request().method() === 'POST' && !lied++) return r.fulfill({ status: 201, contentType: 'application/json', body: '{"id":"x","frame":6,"bytes":10}' }); return r.continue(); });
  await shoot(p, 1); await p.waitForTimeout(4500); s = await state(p); check('an upload that didn\'t fully arrive is sent again', s.me.used === 6 && lied > 1, `${s.me.used}, tries ${lied}`); await p.unroute('**/photos');

  // the sign-in cookie is lost
  await c.clearCookies(); await shoot(p, 1); await p.waitForTimeout(5000); s = await state(p);
  check('a lost sign-in: joins again by itself and sends', s.me?.used === 1 && s.me.name === 'Mo', JSON.stringify(s.me && { used: s.me.used, name: s.me.name }));

  // refused for good
  await p.route('**/photos', r => r.request().method() === 'POST' ? r.fulfill({ status: 409, contentType: 'application/json', body: '{"error":"your roll is full"}' }) : r.continue());
  await shoot(p, 1); await p.waitForTimeout(1500);
  check('a photo the server refuses stays on the phone', await p.evaluate(() => import('/js/queue.js').then(q => q.stuckShots()).then(x => x.length)) === 1); await p.unroute('**/photos');

  // closing
  await save({ closesAt: new Date(Date.now() + 5000).toISOString(), developMode: 'later', developAt: new Date(Date.now() + 864e5).toISOString() });
  await p.reload(); await p.waitForSelector('.view.cam'); check('closing: says it\'s the last minute', /Last minute/.test(await p.textContent('.prompt')));
  await p.waitForSelector('.sealed', { timeout: 15000 }).catch(() => {}); check('closed: the camera puts itself away', await p.isVisible('.sealed'));
  check('closed: the unsent photo is offered', /couldn’t be added/.test(await p.textContent('.stuck').catch(() => '')));
  await p.waitForTimeout(1200); await p.screenshot({ path: 'tests/shots/closed.png' });
  await save({ opensAt: null, closesAt: null });
  console.log('errors:', errors, bad ? `${bad} FAILED` : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e.message); process.exit(1); });
