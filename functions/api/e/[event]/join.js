// POST /api/e/:event/join — make this phone a guest (or update its name). The guest id lives in an HttpOnly cookie.
import { context, json, fail, randomId, guestCookie, isSecure, allow, clientIp } from '../../../../server/http.js';
import { cleanName } from '../../../../server/rules.js';

export async function onRequestPost(ctx) {
  const { event, guest, error } = await context(ctx);
  if (error) return error;
  let body;
  try { body = await ctx.request.json(); } catch { return fail(400, 'send json'); }
  const name = cleanName(body?.name);
  if (guest) {
    await ctx.env.DB.prepare('UPDATE guests SET name = ? WHERE id = ?').bind(name, guest.id).run();
    return json({ ok: true });
  }
  // everyone at the venue shares one network, so this is sized for a whole wedding; it only stops scripts
  if (!(await allow(ctx.env, `join:${event.id}:${clientIp(ctx.request)}`, 400, 3600))) return fail(429, 'too many new cameras from here; try again later');
  const id = randomId();
  await ctx.env.DB.prepare('INSERT INTO guests (id, event_id, name) VALUES (?, ?, ?)').bind(id, event.id, name).run();
  return json({ ok: true }, 201, { 'set-cookie': guestCookie(event.id, id, isSecure(ctx.request)) });
}
