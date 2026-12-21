// The couple's portal and the new guest pieces: table numbers, shot list, look, live dashboard,
// private hour (hide/keep/undo), guest book. Uses the sample frames if present, else the fake camera.
const { chromium } = require('/home/claude/.npm-global/lib/node_modules/@playwright/mcp/node_modules/playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:8788', E = '/e/naadira-muhammed', KEY = process.env.KEY, OUT = '/home/claude/wedcam/tests/shots/';
const SAMPLES = '/home/claude/rollmock/f/';
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
  const errs = [];
  const admin = (method, path, data) => b.contexts()[0].request.fetch(BASE + '/api' + E + path, { method, headers: { 'x-admin-key': KEY }, data });
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['camera'] });
  const p = await ctx.newPage();
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await admin('PUT', '/admin/settings', { shotList: ['the first dance', 'the cake before it’s cut'], look: { palette: 'sage', type: 'classic', stamp: 'gold' }, developMode: 'instant', filmLook: false });

  // three guests at two tables, with real sample frames
  const files = fs.existsSync(SAMPLES) ? fs.readdirSync(SAMPLES).sort() : [];
  for (const [g, [name, table]] of [['Thandi', 12], ['Yusuf', 12], ['Aisha', 3]].entries()) {
    const c = await b.newContext(); const q = await c.newPage();
    await q.request.post(BASE + '/api' + E + '/join', { data: { name, table } });
    for (let i = 0; i < 4 + g * 2; i++) if (files.length) await q.request.post(BASE + '/api' + E + '/photos', { headers: { 'content-type': 'image/jpeg', 'x-client-id': `guest-${g}-frame-${i}` }, data: fs.readFileSync(SAMPLES + files[(i + g * 5) % files.length]) });
    await q.request.put(BASE + '/api' + E + '/note', { data: { note: ['Mabrook to you both!', 'Best wedding food I have ever had.', 'The first dance made me cry.'][g] } });
    await c.close();
  }

  // a guest arriving from table 7's card sees the shot list on the camera
  await p.goto(BASE + E + '?t=7'); await p.waitForSelector('#name'); await p.fill('#name', 'Mo'); await p.click('button[type=submit]');
  await p.waitForSelector('.prompt'); await p.waitForTimeout(800);
  console.log('prompt:', await p.textContent('.prompt'));
  const st = await (await p.request.get(BASE + '/api' + E)).json(); console.log('joined at table:', st.me.table);
  await p.screenshot({ path: OUT + 'p1-camera-prompt.png' });

  // the couple's portal
  const c = await b.newPage({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 1 });
  c.on('pageerror', e => errs.push(e.message)); c.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await c.goto(BASE + E + '/couple#' + KEY); await c.waitForSelector('.tables'); await c.waitForTimeout(1500);
  console.log('tables:', (await c.$$eval('.table-row', r => r.map(x => x.textContent))).join(' | '));
  console.log('guest book:', await c.$$eval('.book blockquote', r => r.length), 'notes');
  await c.screenshot({ path: OUT + 'p2-portal.png', fullPage: true });

  // look: switch to dusty rose and modern type; the page recolours
  await c.click('.look-opt[data-k=rose]'); await c.click('.look-opt[data-k=modern]'); await c.waitForTimeout(600);
  console.log('night colour now:', await c.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--night').trim()));
  const ev = await (await c.request.get(BASE + '/api' + E)).json(); console.log('look saved:', JSON.stringify(ev.event.look));

  // private hour: hide the first, keep the second, undo, keep
  await c.click('text=Start the private hour'); await c.waitForSelector('.deck-pic[src]');
  await c.screenshot({ path: OUT + 'p3-private-hour.png' });
  await c.click('.deck-do >> text=Hide'); await c.waitForTimeout(500);
  await c.click('.deck-do >> text=Keep'); await c.waitForTimeout(500);
  await c.click('.deck-do >> text=Undo'); await c.waitForTimeout(400);
  console.log('deck count after undo:', await c.textContent('.deck-count'));
  const pic = await (await c.$('.deck-card')).boundingBox();
  await c.mouse.move(pic.x + pic.width / 2, pic.y + pic.height / 2); await c.mouse.down(); await c.mouse.move(pic.x + pic.width / 2 + 200, pic.y + pic.height / 2, { steps: 8 }); await c.mouse.up(); await c.waitForTimeout(500);
  console.log('after swipe right:', await c.textContent('.deck-count'));
  await c.click('text=Done');
  const guestAlbum = await (await p.request.get(BASE + '/api' + E + '/album')).json();
  const adminAlbum = await (await admin('GET', '/album')).json();
  console.log('album: guest sees', guestAlbum.photos.length, 'of', adminAlbum.photos.length, '(one hidden)');

  // the guest's camera now in the new look
  await admin('PUT', '/admin/settings', { look: { palette: 'sage', type: 'classic', stamp: 'orange' } });
  console.log('errors:', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
