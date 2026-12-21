// GET /api/e/:event/roll — this guest's own frames and circles, once the couple allow it.
import { context, json, fail } from '../../../../server/http.js';
import { canSeeOwnRoll } from '../../../../server/rules.js';

export async function onRequestGet(ctx) {
  const { event, guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  if (!canSeeOwnRoll(event)) return json({ sealed: true, developAt: event.develop_at });
  const { results } = await ctx.env.DB.prepare(
    `SELECT p.id, p.frame, p.taken_at AS takenAt, p.live_key IS NOT NULL AS live, EXISTS (SELECT 1 FROM circles c WHERE c.photo_id = p.id AND c.guest_id = ?) AS circled
     FROM photos p WHERE p.guest_id = ? AND p.deleted = 0 ORDER BY p.frame`
  ).bind(guest.id, guest.id).all();
  return json({ sealed: false, frames: results.map(r => ({ ...r, circled: !!r.circled, live: !!r.live })) });
}
