// GET /api/e/:event/paper — the morning newspaper: the most-circled frames with their photographers, the
// notes guests wrote on their rolls, and a few numbers. Same rules as the album; hidden photos never appear.
import { context, json, fail, publicEvent } from '../../../../server/http.js';
import { canSeeAlbum } from '../../../../server/rules.js';

export async function onRequestGet(ctx) {
  const { event, role, guest, error } = await context(ctx);
  if (error) return error;
  if (!canSeeAlbum(event, role)) return fail(403, 'the paper comes out when the photos develop');
  const db = ctx.env.DB;
  const [stories, letters, numbers] = await Promise.all([
    db.prepare(`SELECT p.id, p.frame, p.taken_at AS takenAt, g.name AS by, p.guest_id = ? AS mine, p.live_key IS NOT NULL AS live,
                  (SELECT COUNT(*) FROM circles c WHERE c.photo_id = p.id) AS circles
                FROM photos p JOIN guests g ON g.id = p.guest_id
                WHERE p.event_id = ? AND p.deleted = 0 AND p.hidden = 0
                ORDER BY circles DESC, p.live_key IS NOT NULL DESC, p.taken_at ASC LIMIT 13`).bind(guest?.id || '', event.id).all(),
    db.prepare('SELECT name, note FROM guests WHERE event_id = ? AND note IS NOT NULL ORDER BY rowid LIMIT 40').bind(event.id).all(),
    db.prepare(`SELECT (SELECT COUNT(*) FROM guests WHERE event_id = ?1) AS guests,
                       (SELECT COUNT(*) FROM photos WHERE event_id = ?1 AND deleted = 0) AS frames,
                       (SELECT COUNT(*) FROM circles c JOIN photos p ON p.id = c.photo_id WHERE p.event_id = ?1) AS circles`).bind(event.id).first()
  ]);
  return json({
    event: publicEvent(event, ctx.env),
    stories: stories.results.map(s => ({ ...s, mine: !!s.mine, live: !!s.live })),
    letters: letters.results, numbers
  });
}
