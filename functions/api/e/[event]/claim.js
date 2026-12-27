// POST /api/e/:event/claim — open a roll from its private link (the calendar reminder), in whichever browser it lands in. Body: { ticket }.
import { context, json, fail, guestCookie, isSecure, allow, clientIp } from '../../../../server/http.js';

export async function onRequestPost(ctx) {
  const { event, guest, error } = await context(ctx);
  if (error) return error;
  let body;
  try { body = await ctx.request.json(); } catch { return fail(400, 'send json'); }
  if (typeof body?.ticket !== 'string' || !/^[A-Za-z0-9_-]{22}$/.test(body.ticket)) return fail(404, 'that link doesn’t open a roll');
  const db = ctx.env.DB;
  if (!(await allow(ctx.env, `claim:${clientIp(ctx.request)}`, 400, 3600))) return fail(429, 'too many tries from here; try again later');
  const owner = await db.prepare('SELECT id FROM guests WHERE ticket = ? AND event_id = ?').bind(body.ticket, event.id).first();
  if (!owner) return fail(404, 'that link doesn’t open a roll');
  if (guest?.id === owner.id) return json({ ok: true });
  // never swap away a roll this browser already has photos on
  if (guest && await db.prepare('SELECT 1 FROM photos WHERE guest_id = ? LIMIT 1').bind(guest.id).first()) return fail(409, 'this phone already has a roll of its own');
  return json({ ok: true }, 200, { 'set-cookie': guestCookie(event.id, owner.id, isSecure(ctx.request)) });
}
