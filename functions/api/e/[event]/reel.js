// GET /api/e/:event/reel — this guest's own frames, for the film strip behind the shutter.
// Before the couple let guests see their roll, the phone draws these as negatives.
import { context, json, fail } from '../../../../server/http.js';
import { canSeeOwnRoll } from '../../../../server/rules.js';

export async function onRequestGet(ctx) {
  const { event, guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  const { results } = await ctx.env.DB.prepare(
    'SELECT id, frame, taken_at AS takenAt, client_id AS clientId, live_key IS NOT NULL AS live FROM photos WHERE guest_id = ? AND deleted = 0 ORDER BY frame'
  ).bind(guest.id).all();
  return json({ negative: !canSeeOwnRoll(event), developAt: event.develop_at, frames: results });
}
