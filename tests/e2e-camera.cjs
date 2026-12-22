// Camera permission: refused, then the phone's setting changes, then a reload must bring the live camera back.
const { chromium } = require('/home/claude/.npm-global/lib/node_modules/@playwright/mcp/node_modules/playwright');
const BASE = 'http://127.0.0.1:8788', E = '/e/naadira-muhammed';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-device-for-media-stream'] });
  await fetch(BASE + '/api/e/naadira-muhammed/admin/settings', { method: 'PUT', headers: { 'x-admin-key': process.env.KEY, 'content-type': 'application/json' }, body: JSON.stringify({ developMode: 'later', developAt: '2027-03-14T07:00:00.000Z' }) }).then(r => console.log('undevelop', r.status));
  const open = async (state, saved) => {
    const c = await b.newContext({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true });
    const p = await c.newPage(); const bad = [];
    p.on('console', m => m.type() === 'error' && bad.push(m.text() + ' ' + (m.location().url || ''))); p.on('pageerror', e => bad.push(String(e)));
    await p.addInitScript(([state, saved]) => {
      if (saved && !sessionStorage.seeded) { localStorage.setItem('cam-native:naadira-muhammed', saved); sessionStorage.seeded = 1; }
      window.permState = state;
      navigator.permissions.query = async () => ({ state: window.permState });
      const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia = async o => { if (window.permState === 'granted') return real(o); throw new DOMException('refused', 'NotAllowedError'); };
    }, [state, saved]);
    if (state === 'granted') await c.grantPermissions(['camera'], { origin: BASE });
    await p.goto(BASE + E); await p.waitForSelector('#name'); await p.fill('#name', 'Cam'); await p.locator('.join button.btn, .join form button').first().click();
    await p.waitForSelector('.view.cam'); await p.waitForTimeout(1500);
    return { p, bad };
  };
  const live = p => p.evaluate(() => !!document.querySelector('.gate.open'));
  const capped = p => p.evaluate(() => document.querySelector('.view.cam').classList.contains('capped'));
  let r = await open('denied'); console.log('denied: live', await live(r.p), '| waits for lens tap', await capped(r.p));
  await r.p.click('.testpanel summary'); await r.p.click('text=Camera check'); await r.p.waitForTimeout(600);
  console.log('camera check says:', await r.p.textContent('.tp-say'));
  await r.p.screenshot({ path: __dirname + '/shots/camera-check.png' }); console.log(r.bad);
  r = await open('prompt', 'denied'); console.log('setting now Ask: waits for lens tap', await capped(r.p));
  r = await open('prompt', '1'); console.log('old saved value: waits for lens tap', await capped(r.p));
  r = await open('prompt', 'prompt'); console.log('they tapped no: waits for lens tap', await capped(r.p));
  r = await open('granted', 'denied'); console.log('setting now Allow: live', await live(r.p), r.bad);
  await b.close();
})();
