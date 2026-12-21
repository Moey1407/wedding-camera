// POST /api/e/:event/join — make this phone a guest (or update its name). The guest id lives in an HttpOnly cookie.
import { context, json, fail, randomId, guestCookie } from '../../../../server/http.js';
import { cleanName, cleanTable } from '../../../../server/rules.js';

export async function onRequestPost(ctx) {
  const { event, guest, error } = await context(ctx);
  if (error) return error;
  let body;
  try { body = await ctx.request.json(); } catch { return fail(400, 'send json'); }
  const name = cleanName(body?.name), table = cleanTable(body?.table);
  if (guest) {
    await ctx.env.DB.prepare('UPDATE guests SET name = ?, table_no = COALESCE(?, table_no) WHERE id = ?').bind(name, table, guest.id).run();
    return json({ ok: true });
  }
  const id = randomId();
  await ctx.env.DB.prepare('INSERT INTO guests (id, event_id, name, table_no) VALUES (?, ?, ?, ?)').bind(id, event.id, name, table).run();
  const secure = new URL(ctx.request.url).protocol === 'https:' || ctx.request.headers.get('x-forwarded-proto') === 'https';
  return json({ ok: true }, 201, { 'set-cookie': guestCookie(event.id, id, secure) });
}
