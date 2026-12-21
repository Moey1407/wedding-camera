// GET/PUT /api/e/:event/admin/settings — the couple's switches. Needs the couple's secret key.
import { context, json, fail, publicEvent } from '../../../../../server/http.js';

const CHOICES = { develop_mode: ['later', 'instant'], album: ['couple', 'guests', 'link'], own_roll: ['during', 'after'] };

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
    'SELECT (SELECT COUNT(*) FROM guests WHERE event_id = ?1) AS guests, (SELECT COUNT(*) FROM photos WHERE event_id = ?1 AND deleted = 0) AS photos'
  ).bind(event.id).first();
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
    develop_at: b.developAt ?? event.develop_at
  };
  for (const [k, ok] of Object.entries(CHOICES)) if (!ok.includes(next[k])) return fail(400, `bad ${k}`);
  if (Number.isNaN(Date.parse(next.develop_at))) return fail(400, 'bad develop time');
  await ctx.env.DB.prepare('UPDATE events SET develop_mode = ?, album = ?, own_roll = ?, film_look = ?, date_stamp = ?, develop_at = ? WHERE id = ?')
    .bind(next.develop_mode, next.album, next.own_roll, next.film_look, next.date_stamp, next.develop_at, event.id).run();
  return json({ ok: true });
}
