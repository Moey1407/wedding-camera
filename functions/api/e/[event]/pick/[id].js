// PUT /api/e/:event/pick/:id — circle somebody else's photo in the album, or take the circle back. Body: { on: true|false }.
import { context, json, fail } from '../../../../../server/http.js';
import { canSeeAlbum } from '../../../../../server/rules.js';

export async function onRequestPut(ctx) {
  const { event, role, guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  if (!canSeeAlbum(event, role)) return fail(403, 'the album is not open yet');
  let body;
  try { body = await ctx.request.json(); } catch { return fail(400, 'send json'); }
  if (typeof body?.on !== 'boolean') return fail(400, 'on must be true or false');
  const db = ctx.env.DB;
  const photo = await db.prepare('SELECT id, guest_id FROM photos WHERE id = ? AND event_id = ? AND deleted = 0 AND hidden = 0').bind(ctx.params.id, event.id).first();
  if (!photo) return fail(404, 'not found');
  if (photo.guest_id === guest.id) return fail(400, 'circle your own frames on your roll');
  await db.prepare(body.on ? 'INSERT OR IGNORE INTO picks (guest_id, photo_id) VALUES (?, ?)' : 'DELETE FROM picks WHERE guest_id = ? AND photo_id = ?').bind(guest.id, photo.id).run();
  const circles = await db.prepare('SELECT (SELECT COUNT(*) FROM circles WHERE photo_id = ?1) + (SELECT COUNT(*) FROM picks WHERE photo_id = ?1) AS n').bind(photo.id).first('n');
  return json({ ok: true, circles });
}
