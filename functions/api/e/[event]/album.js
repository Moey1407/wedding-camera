// GET /api/e/:event/album?q=name — every frame, most circled first, optionally only those taken by guests with that name.
import { context, json, fail } from '../../../../server/http.js';
import { canSeeAlbum } from '../../../../server/rules.js';

export async function onRequestGet(ctx) {
  const { event, role, error } = await context(ctx);
  if (error) return error;
  if (!canSeeAlbum(event, role)) return fail(403, 'the album is not open yet');
  const q = (new URL(ctx.request.url).searchParams.get('q') || '').trim().slice(0, 40);
  const like = `%${q.replace(/[\\%_]/g, c => '\\' + c)}%`;
  const { results } = await ctx.env.DB.prepare(
    `SELECT p.id, p.frame, p.taken_at AS takenAt, g.name AS by, p.hidden, p.live_key IS NOT NULL AS live,
       (SELECT COUNT(*) FROM circles c WHERE c.photo_id = p.id) AS circles
     FROM photos p JOIN guests g ON g.id = p.guest_id
     WHERE p.event_id = ? AND p.deleted = 0 AND (p.hidden = 0 OR ? = 'admin') AND (? = '' OR g.name LIKE ? ESCAPE '\\')
     ORDER BY circles DESC, p.taken_at ASC LIMIT 2000`
  ).bind(event.id, role, q, like).all();
  return json({ photos: results });
}
