// Test site only: fills the empty wedding with a few guests, sample photos, circles and notes,
// so the album, the newspaper and the couple's page can all be looked at straight away.
import { readFile, readdir } from 'node:fs/promises';

const GUESTS = [
  ['Aaliyah', 5, 'I have never seen Muhammed cry before today. Naadira, look after him.'],
  ['Yusuf', 4, 'Best biryani of my life. Also congratulations.'],
  ['Zahra', 4, 'You two make it look easy.'],
  ['Imraan', 3, ''],
  ['Safiyya', 4, 'My shoes gave up before I did. Worth it.'],
  ['Bilal', 3, 'Next time warn me before the bouquet.'],
  ['', 2, ''],
];

export async function seed({ port, slug, adminKey, dir }) {
  const base = `http://127.0.0.1:${port}/api/e/${slug}`;
  const admin = (method, body) => fetch(`${base}/admin/settings`, { method, headers: { 'x-admin-key': adminKey || '', 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
  const now = await admin('GET');
  if (!now.ok) return 'no admin key, not seeded';
  const { event, stats } = await now.json();
  if (stats?.photos > 0) return 'already has photos';
  const files = (await readdir(dir)).filter(f => f.endsWith('.jpg')).sort();
  await admin('PUT', { developMode: 'instant', dateStamp: true, shotList: ['the first dance', 'somebody laughing', 'the garden through the glass', 'hands'] });   // circles are only possible once a roll has developed
  // spread over the evening just gone, busiest in the middle
  const evening = Date.now() - 6 * 36e5, shotAt = n => Math.round(evening + 5.4 * 36e5 * (.5 + .5 * Math.sin((n * .618 % 1 - .5) * 2.6)));
  let i = 0;
  const all = [], people = [];
  for (const [name, n, note] of GUESTS) {
    const joined = await fetch(`${base}/join`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name }) });
    const cookie = joined.headers.get('set-cookie').split(';')[0], ids = [];
    for (let k = 0; k < n; k++, i++) {
      const r = await fetch(`${base}/photos`, { method: 'POST', headers: { cookie, 'content-type': 'image/jpeg', 'x-client-id': `sample-${i}-photo`, 'x-taken-at': String(shotAt(i)) }, body: await readFile(`${dir}/${files[i % files.length]}`) });
      ids.push((await r.json()).id);
      await fetch(`${base}/small`, { method: 'POST', headers: { cookie, 'x-client-id': `sample-${i}-photo` }, body: await readFile(`${dir}/small/${files[i % files.length]}`) });
    }
    const send = (path, body) => fetch(base + path, { method: 'PUT', headers: { cookie, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    if (note) await send('/note', { note });
    await send('/circles', { ids: ids.slice(0, 2).filter(Boolean) });
    people.push({ cookie, ids }); all.push(...ids);
  }
  // guests circle each other's photos in the album, some more than others
  for (const [g, p] of people.entries()) for (const [k, id] of all.entries()) if (!p.ids.includes(id) && (k * 7 + g * 5) % ([2, 5, 3, 7, 4][k % 5]) === 0)
    await fetch(`${base}/pick/${id}`, { method: 'PUT', headers: { cookie: p.cookie, 'content-type': 'application/json' }, body: '{"on":true}' });
  await admin('PUT', { developMode: event.developMode, developAt: event.developAt });
  return `seeded ${i} sample photos`;
}
