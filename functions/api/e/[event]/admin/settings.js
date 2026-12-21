// GET/PUT /api/e/:event/admin/settings — the couple's switches. Needs the couple's secret key.
import { context, json, fail, publicEvent } from '../../../../../server/http.js';

const CHOICES = { develop_mode: ['later', 'instant'], album: ['couple', 'guests', 'link'], own_roll: ['during', 'after'] };
// the table card: only these keys and values are stored
const CARD = { dots: ['names', 'square', 'round', 'petal'], shape: ['square', 'circle', 'arch', 'heart'], fill: ['full', 'soft'], ink: ['#1F2A20', '#5E7558'], flowers: ['none', 'corner', 'wreath'] };
function cleanCard(c, monogram) {
  if (!c || typeof c !== 'object') return undefined;
  const out = {};
  for (const [k, ok] of Object.entries(CARD)) if (ok.includes(c[k])) out[k] = c[k];
  out.initials = c.initials === '' ? '' : monogram;
  return JSON.stringify(out);
}

async function admin(ctx) {
  const c = await context(ctx);
  if (c.error) return c;
  if (c.role !== 'admin') return { error: fail(403, 'couple only') };
  return c;
}

export async function onRequestGet(ctx) {
  const { event, error } = await admin(ctx);
  if (error) return error;
  const stats = await ctx.env.DB.prepare(
    `SELECT (SELECT COUNT(*) FROM guests WHERE event_id = ?1) AS guests,
            (SELECT COUNT(*) FROM photos WHERE event_id = ?1 AND deleted = 0) AS photos,
            (SELECT COUNT(*) FROM guests g WHERE g.event_id = ?1 AND (SELECT COUNT(*) FROM photos p WHERE p.guest_id = g.id) >= ?2) AS finished`
  ).bind(event.id, event.frames).first();
  return json({ event: publicEvent(event), stats });
}

export async function onRequestPut(ctx) {
  const { event, error } = await admin(ctx);
  if (error) return error;
  let b;
  try { b = await ctx.request.json(); } catch { return fail(400, 'send json'); }
  const next = {
    develop_mode: b.developMode ?? event.develop_mode, album: b.album ?? event.album, own_roll: b.ownRoll ?? event.own_roll,
    film_look: b.filmLook === undefined ? event.film_look : b.filmLook ? 1 : 0,
    date_stamp: b.dateStamp === undefined ? event.date_stamp : b.dateStamp ? 1 : 0,
    develop_at: b.developNow ? new Date().toISOString() : b.developAt ?? event.develop_at,
    card_style: cleanCard(b.cardStyle, event.monogram) ?? event.card_style
  };
  if (b.developNow) next.develop_mode = 'later';
  for (const [k, ok] of Object.entries(CHOICES)) if (!ok.includes(next[k])) return fail(400, `bad ${k}`);
  if (Number.isNaN(Date.parse(next.develop_at))) return fail(400, 'bad develop time');
  await ctx.env.DB.prepare('UPDATE events SET develop_mode = ?, album = ?, own_roll = ?, film_look = ?, date_stamp = ?, develop_at = ?, card_style = ? WHERE id = ?')
    .bind(next.develop_mode, next.album, next.own_roll, next.film_look, next.date_stamp, next.develop_at, next.card_style, event.id).run();
  return json({ ok: true, developAt: next.develop_at });
}
