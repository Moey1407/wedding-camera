// PUT /api/e/:event/circles — replace this guest's circles. Body: { ids: [photoId, …] }, at most three, own frames only.
import { context, json, fail } from '../../../../server/http.js';
import { canSeeOwnRoll, checkCircles } from '../../../../server/rules.js';

export async function onRequestPut(ctx) {
  const { event, guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  if (!canSeeOwnRoll(event)) return fail(403, 'your roll is still sealed');
  let body;
  try { body = await ctx.request.json(); } catch { return fail(400, 'send json'); }
  const { results } = await ctx.env.DB.prepare('SELECT id FROM photos WHERE guest_id = ? AND deleted = 0').bind(guest.id).all();
  const problem = checkCircles(body?.ids, results.map(r => r.id));
  if (problem) return fail(400, problem);
  const ids = [...new Set(body.ids)];
  const db = ctx.env.DB;
  await db.batch([
    db.prepare('DELETE FROM circles WHERE guest_id = ?').bind(guest.id),
    ...ids.map(id => db.prepare('INSERT INTO circles (guest_id, photo_id) VALUES (?, ?)').bind(guest.id, id))
  ]);
  return json({ ok: true, ids });
}
