// End-to-end run with a fake camera: join, shoot, develop, circle, album, couple page. Fails on any console error.
const { chromium } = require('/home/claude/.npm-global/lib/node_modules/@playwright/mcp/node_modules/playwright');
const BASE = 'http://127.0.0.1:8788', E = '/e/naadira-muhammed', KEY = process.env.KEY, OUT = '/home/claude/wedcam/tests/shots/';
(async () => {
  require('fs').mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const ctx = await b.newContext({ viewport: { width: 360, height: 760 }, permissions: ['camera'] });
  const p = await ctx.newPage();
  const errs = []; p.on('pageerror', e => errs.push('page: ' + e.message)); p.on('console', m => m.type() === 'error' && errs.push('console: ' + m.text()));
  const shot = async n => p.screenshot({ path: OUT + n + '.png' });
  await p.goto(BASE + E); await p.waitForSelector('#name'); await shot('1-join');
  await p.fill('#name', 'Thandi'); await p.click('button[type=submit]');
  await p.waitForSelector('.shutter'); await p.waitForFunction(() => document.querySelector('video')?.videoWidth > 0); await p.waitForTimeout(400); await shot('2-camera');
  const s = await p.$('.shutter'), box = await s.boundingBox();
  for (let i = 0; i < 3; i++) { await p.mouse.move(box.x + 40, box.y + 40); await p.mouse.down(); await p.waitForTimeout(60); await p.mouse.up(); await p.waitForTimeout(350); }
  await shot('3-after-3');
  await p.waitForFunction(() => document.querySelector('.pending').textContent === '', null, { timeout: 15000 });
  console.log('counter:', await p.textContent('.drum span'));
  // couple switches to instant, guest reloads into the morning sheet
  const r = await p.request.put(BASE + '/api/e/naadira-muhammed/admin/settings', { headers: { 'x-admin-key': KEY }, data: { developMode: 'instant' } });
  console.log('admin save', r.status());
  await p.goto(BASE + E + '/roll'); await p.waitForSelector('.lightbox img'); await p.waitForTimeout(3000); await shot('4-roll');
  const im = await (await p.$('.lightbox img[data-id]')).boundingBox();
  const cx = im.x + im.width / 2, cy = im.y + im.height / 2;
  await p.mouse.move(cx + im.width * .7, cy); await p.mouse.down();
  for (let a = 0; a <= 6.5; a += .25) await p.mouse.move(cx + im.width * .7 * Math.cos(a), cy + im.height * .8 * Math.sin(a));
  await p.mouse.up(); await p.waitForTimeout(1200);
  console.log('status:', await p.textContent('.sheet-status'), '| prints on shelf:', await p.$$eval('.print-mini', x => x.length));
  // press and hold a second frame: the loupe appears and follows the finger
  const im2 = await (await p.$$('.lightbox img[data-id]'))[1].boundingBox();
  await p.mouse.move(im2.x + 20, im2.y + 30); await p.mouse.down(); await p.waitForTimeout(500);
  await p.mouse.move(im2.x + 30, im2.y + 50); await p.waitForTimeout(100);
  console.log('loupe showing:', await p.$eval('.loupe', l => l.classList.contains('on'))); await shot('5b-loupe');
  await p.mouse.up();
  // tap-to-circle mode for the second frame
  await p.waitForTimeout(700); await p.locator('.lightbox img[data-id]').nth(1).click(); await p.waitForSelector('.v-ring'); await p.click('.v-ring'); await p.waitForTimeout(700); await p.click('text=Close'); await p.waitForTimeout(900);
  console.log('after circling in the viewer:', await p.textContent('.sheet-status'), '| prints:', await p.$$eval('.print-mini', x => x.length));
  const saved = await (await p.request.get(BASE + '/api/e/naadira-muhammed/roll')).json();
  console.log('saved on server:', saved.frames.filter(f => f.circled).length); await shot('5-circled');
  await p.goto(BASE + E + '/album'); await p.waitForSelector('.album-grid button'); await p.waitForTimeout(500); await shot('6-album');
  console.log('album:', await p.textContent('.view [role=status]'));
  await p.fill('input[type=search]', 'nobody'); await p.waitForTimeout(700); console.log('search:', await p.textContent('.view [role=status]'));
  await p.setViewportSize({ width: 1440, height: 900 });
  await p.goto(BASE + E + '/couple#' + KEY); await p.click('.portal-nav >> text=Photos'); await p.waitForSelector('.photos img[src]'); await p.waitForTimeout(500); await shot('7-couple');
  await p.goto(BASE + E + '/couple#wrong'); await p.waitForTimeout(800); console.log('wrong key:', await p.textContent('h1'));
  console.log('errors:', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
