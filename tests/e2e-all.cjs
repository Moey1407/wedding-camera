// The newest pieces end to end: live photos, the film look, the newspaper (guest and couple),
// exports (originals, prints, short film), my roll, the scan check, and deleting your own photos.
const { chromium } = require('/home/claude/.npm-global/lib/node_modules/@playwright/mcp/node_modules/playwright');
const fs = require('fs');
const BASE = 'http://127.0.0.1:8788', E = '/e/naadira-muhammed', KEY = process.env.KEY, OUT = '/home/claude/wedcam/tests/shots/';
const SAMPLES = '/home/claude/rollmock/f/';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const errs = [];
  const watch = pg => { pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => m.type() === 'error' && !/Failed to load resource/.test(m.text()) && errs.push(m.text())); };
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, permissions: ['camera'], acceptDownloads: true });
  const p = await ctx.newPage(); watch(p);
  const admin = (method, path, data) => ctx.request.fetch(BASE + '/api' + E + path, { method, headers: { 'x-admin-key': KEY }, data });
  await admin('PUT', '/admin/settings', { developMode: 'later', developAt: new Date(Date.now() + 864e5).toISOString(), filmLook: true, dateStamp: true, album: 'guests', ownRoll: 'during' });

  // other guests with real sample frames and circles
  const files = fs.readdirSync(SAMPLES).sort();
  for (const [g, name] of ['Thandi', 'Yusuf'].entries()) {
    const c = await b.newContext(); const q = await c.newPage();
    await q.request.post(BASE + '/api' + E + '/join', { data: { name } });
    const ids = [];
    for (let i = 0; i < 6; i++) { const r = await q.request.post(BASE + '/api' + E + '/photos', { headers: { 'content-type': 'image/jpeg', 'x-client-id': `g${g}-frame-${i}-xxxx` }, data: fs.readFileSync(SAMPLES + files[(i + g * 6) % files.length]) }); ids.push((await r.json()).id); }
    await q.request.put(BASE + '/api' + E + '/circles', { data: { ids: ids.slice(0, 2) } });
    await q.request.put(BASE + '/api' + E + '/note', { data: { note: ['What a beautiful night.', 'The dance floor never emptied.'][g] } });
    await c.close();
  }

  // Mo: a still, then a live photo by holding the shutter
  await p.goto(BASE + E); await p.fill('#name', 'Mo'); await p.click('button[type=submit]');
  await p.waitForFunction(() => document.querySelector('video')?.videoWidth > 0);
  const s = await (await p.$('.shutter')).boundingBox();
  await p.mouse.move(s.x + 40, s.y + 40);
  await p.mouse.down(); await p.waitForTimeout(800); await p.screenshot({ path: OUT + 'a1-recording.png' }); await p.waitForTimeout(1300); await p.mouse.up();
  await p.waitForTimeout(3000);
  console.log('after live:', await p.textContent('.pending'));
  await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(1500);
  const mine = await (await p.request.get(BASE + '/api' + E + '/reel')).json();
  console.log('my frames:', mine.frames.length, 'live:', mine.frames.filter(f => f.live).length);

  // develop: the morning
  await admin('PUT', '/admin/settings', { developNow: true });
  await p.request.put(BASE + '/api' + E + '/circles', { data: { ids: [mine.frames[1].id] } });
  for (const g of [0, 1]) { /* the other guests' circles go in after developing too */ }
  await p.goto(BASE + E + '/roll'); await p.waitForSelector('.lightbox img'); await p.waitForTimeout(4000);
  console.log('film look applied:', await p.$$eval('.lightbox img', a => a.filter(i => i.src.startsWith('blob:')).length), 'of', await p.$$eval('.lightbox img', a => a.length));
  console.log('front page banner:', await p.$eval('.front-page', e => e.textContent).catch(() => 'none'));
  await p.screenshot({ path: OUT + 'a2-roll.png' });
  await p.click('.lightbox img[data-id] >> nth=0'); await p.waitForTimeout(1500);
  console.log('viewer shows live clip:', await p.$('.viewer video, .viewer canvas') !== null, '| stamp:', await p.$eval('.viewer .stamp', e => e.textContent).catch(() => 'none'));
  await p.screenshot({ path: OUT + 'a3-viewer-live.png' }); await p.click('.viewer >> text=Close'); await p.waitForTimeout(500);
  const dl = p.waitForEvent('download'); await p.click('text=Download my roll'); const myRoll = await dl;
  console.log('my roll zip:', myRoll.suggestedFilename(), fs.statSync(await myRoll.path()).size, 'bytes');

  // circling somebody else's photo in the album, and taking it back; your own can't be circled there
  const album = (await (await p.request.get(BASE + '/api' + E + '/album')).json()).photos, theirs = album.find(x => !x.mine), own = album.find(x => x.mine);
  const pick = async (id, on) => { const r = await p.request.put(BASE + '/api' + E + '/pick/' + id, { data: { on } }); return `${r.status()}:${(await r.json()).circles ?? '-'}`; };
  console.log('album circle, was', theirs.circles, '→', await pick(theirs.id, true), 'again', await pick(theirs.id, true), 'off', await pick(theirs.id, false), 'own', await pick(own.id, true));

  // the paper, as a guest
  await p.goto(BASE + E + '/paper'); await p.waitForSelector('.page .slot img'); await p.waitForTimeout(3500);
  console.log('paper:', await p.$$eval('.page', x => x.map(e => e.getAttribute('aria-label')).join(', ')), '|', 'moving:', await p.$$eval('.page canvas.moving, .page video.moving', x => x.length));
  await p.screenshot({ path: OUT + 'a4-paper.png', fullPage: true });
  const t0 = Date.now();
  const [pdf] = await Promise.all([p.waitForEvent('download', { timeout: 60000 }).catch(async e => { console.log('button:', await p.textContent('.paper-do'), errs); throw e; }), p.click('text=Save as a PDF')]); await pdf.saveAs(OUT + 'paper.pdf'); console.log('pdf:', require('fs').readFileSync(OUT + 'paper.pdf').subarray(0, 5).toString(), Math.round(require('fs').statSync(OUT + 'paper.pdf').size / 1024), 'KB in', ((Date.now() - t0) / 1000).toFixed(1), 's');

  // the couple: paper with their key, exports, scan check
  const c = await b.newPage({ viewport: { width: 1280, height: 1000 }, acceptDownloads: true }); watch(c);
  await c.goto(BASE + E + '/paper#' + KEY); await c.waitForSelector('.page .slot img'); console.log('couple paper ok');
  await c.goto(BASE + E + '/couple#' + KEY); await c.waitForSelector('.portal-nav');
  await c.click('.portal-nav >> text=Keepsakes');
  for (const [label, wait] of [['originals', 60000], ['prints', 180000]]) {
    const d = c.waitForEvent('download', { timeout: wait }); await c.click(`[aria-label="Download ${label}"]`); const f = await d;
    console.log(label, '→', f.suggestedFilename(), fs.statSync(await f.path()).size, 'bytes');
    if (label === 'prints') fs.copyFileSync(await f.path(), OUT + 'prints.zip');
  }
  const film = c.waitForEvent('download', { timeout: 180000 }); await c.click('[aria-label="Download short film"]'); const ff = await film;
  console.log('film →', ff.suggestedFilename(), fs.statSync(await ff.path()).size, 'bytes'); fs.copyFileSync(await ff.path(), OUT + 'film.' + ff.suggestedFilename().split('.').pop());
  await c.click('.portal-nav >> text=Set up'); await c.click('.item >> text=Table cards'); await c.click('text=Check it scans'); await c.waitForFunction(() => /Scan check|Couldn/.test(document.querySelector('[role=status]')?.textContent || ''), null, { timeout: 30000 });
  console.log('scan check:', await c.$eval('[role=status]', e => e.textContent));

  // privacy: delete everything I took
  await p.goto(BASE + E + '/privacy'); await p.click('text=Delete every photo I took'); await p.click('text=Tap again to delete'); await p.waitForTimeout(1200);
  console.log('privacy:', await p.$eval('.privacy [role=status]', e => e.textContent));
  console.log('errors:', JSON.stringify(errs));
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
