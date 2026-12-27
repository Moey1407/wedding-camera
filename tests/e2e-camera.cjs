// The camera on phones that allow it, refuse it like Mo's iPhone (after ~0.8 s, never asking), and change their mind.
const { chromium } = require(process.env.PLAYWRIGHT || '/home/claude/.npm-global/lib/node_modules/@playwright/mcp/node_modules/playwright');
const BASE = process.env.BASE || 'http://127.0.0.1:8788', URL = `${BASE}/e/naadira-muhammed`;
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const errors = []; let bad = 0;
  const check = (name, ok, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', name, extra); };
  const phone = async refuse => {
    const c = await b.newContext({ viewport: { width: 393, height: 641 }, hasTouch: true, isMobile: true });
    const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message));
    await p.addInitScript(r => { if (r && !localStorage.allowNow) navigator.mediaDevices.getUserMedia = () => new Promise((_, no) => setTimeout(() => no(new DOMException('refused', 'NotAllowedError')), 800)); }, refuse);
    await p.goto(URL); return p;
  };
  const live = p => p.evaluate(() => !!document.querySelector('.gate.open') && document.querySelector('.gate video').videoWidth > 0);

  let p = await phone(false);
  await p.tap('text=Take your camera'); await p.waitForSelector('.gate.open', { timeout: 6000 });
  check('allowed: the window is live with no press of the shutter', await live(p));
  await p.waitForTimeout(400); await p.tap('.shutter'); await p.waitForTimeout(700);
  check('allowed: one tap takes one photo', (await p.textContent('.drum')).startsWith('26'), await p.textContent('.drum'));
  await p.reload(); await p.waitForSelector('.gate.open', { timeout: 6000 });
  check('allowed: live again after a reload, no tap', await live(p));

  p = await phone(true);
  await p.tap('text=Take your camera'); await p.waitForSelector('.view.cam'); await p.waitForTimeout(150);
  let chooser = p.waitForEvent('filechooser', { timeout: 1500 }).catch(() => null);
  await p.tap('.shutter'); let f = await chooser;
  check('refused: the very first tap opens the phone\'s camera', !!f);
  await f?.setFiles('testdata/samples/03.jpg'); await p.waitForTimeout(2200);
  check('refused: the photo lands on the roll', (await p.textContent('.drum')).startsWith('26'));
  chooser = p.waitForEvent('filechooser', { timeout: 1500 }).catch(() => null); await p.tap('.shutter');
  f = await chooser; check('refused: next photo is one tap too', !!f); await f?.setFiles([]);
  await p.tap('.cam-help'); await p.waitForTimeout(200); await p.screenshot({ path: 'tests/shots/camera-help.png' });
  check('refused: the steps are offered', await p.isVisible('.cam-steps')); await p.tap('text=Got it');
  await p.screenshot({ path: 'tests/shots/camera-refused.png' });
  await p.reload(); await p.waitForSelector('.view.cam');
  chooser = p.waitForEvent('filechooser', { timeout: 1500 }).catch(() => null); await p.tap('.shutter');
  check('refused, reopened: still one tap', !!(await chooser));
  await p.evaluate(() => { localStorage.allowNow = '1'; }); await p.reload(); await p.waitForSelector('.gate.open', { timeout: 6000 }).catch(() => {});
  check('setting changed: the live window comes back by itself', await live(p) && !(await p.isVisible('.cam-help')));
  console.log('errors:', errors, bad ? `${bad} FAILED` : 'all passed'); await b.close(); process.exit(bad ? 1 : 0);
})();
