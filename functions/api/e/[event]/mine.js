// DELETE /api/e/:event/mine — a guest deletes every photo they took (and their circles and note).
import { context, json, fail } from '../../../../server/http.js';
import { filesOf } from '../../../../server/rules.js';

export async function onRequestDelete(ctx) {
  const { guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  const db = ctx.env.DB;
  const { results } = await db.prepare('SELECT r2_key, live_key FROM photos WHERE guest_id = ?').bind(guest.id).all();
  await Promise.all(results.flatMap(filesOf).map(k => ctx.env.PHOTOS.delete(k)));
  await db.batch([
    db.prepare('DELETE FROM picks WHERE guest_id = ? OR photo_id IN (SELECT id FROM photos WHERE guest_id = ?)').bind(guest.id, guest.id),
    db.prepare('DELETE FROM circles WHERE guest_id = ? OR photo_id IN (SELECT id FROM photos WHERE guest_id = ?)').bind(guest.id, guest.id),
    db.prepare('UPDATE photos SET deleted = 1, r2_key = \'\', live_key = NULL WHERE guest_id = ?').bind(guest.id),
    db.prepare('UPDATE guests SET note = NULL, note_ink = NULL, ticket = NULL, name = NULL WHERE id = ?').bind(guest.id)
  ]);
  return json({ ok: true, deleted: results.length });
}
