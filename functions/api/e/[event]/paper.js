// GET /api/e/:event/paper — the morning newspaper: the most-circled frames with their photographers, the
// notes guests wrote on their rolls, and a few numbers. Same rules as the album; hidden photos never appear.
import { context, json, fail, publicEvent } from '../../../../server/http.js';
import { canSeeAlbum, readInk } from '../../../../server/rules.js';

export async function onRequestGet(ctx) {
  const { event, role, guest, error } = await context(ctx);
  if (error) return error;
  if (!canSeeAlbum(event, role)) return fail(403, 'the paper comes out when the photos develop');
  const db = ctx.env.DB;
  const [stories, letters, numbers, hours] = await Promise.all([
    db.prepare(`SELECT p.id, p.frame, p.taken_at AS takenAt, g.name AS by, g.note AS note, p.guest_id AS taker, p.guest_id = ? AS mine, p.live_key IS NOT NULL AS live,
                  (SELECT COUNT(*) FROM circles c WHERE c.photo_id = p.id) + (SELECT COUNT(*) FROM picks k WHERE k.photo_id = p.id) AS circles
                FROM photos p JOIN guests g ON g.id = p.guest_id
                WHERE p.event_id = ? AND p.deleted = 0 AND p.hidden = 0
                ORDER BY circles DESC, p.live_key IS NOT NULL DESC, p.taken_at ASC LIMIT 60`).bind(guest?.id || '', event.id).all(),
    db.prepare('SELECT name, note, note_ink AS ink FROM guests WHERE event_id = ? AND (note IS NOT NULL OR note_ink IS NOT NULL) ORDER BY rowid LIMIT 40').bind(event.id).all(),
    db.prepare(`SELECT (SELECT COUNT(*) FROM guests WHERE event_id = ?1) AS guests,
                       (SELECT COUNT(*) FROM photos WHERE event_id = ?1 AND deleted = 0) AS frames,
                       (SELECT COUNT(*) FROM circles c JOIN photos p ON p.id = c.photo_id WHERE p.event_id = ?1) + (SELECT COUNT(*) FROM picks k JOIN photos p ON p.id = k.photo_id WHERE p.event_id = ?1) AS circles`).bind(event.id).first(),
    // how many frames were taken in each half hour, for the chart
    db.prepare(`SELECT CAST(strftime('%s', taken_at) / 1800 AS INTEGER) AS slot, COUNT(*) AS n FROM photos WHERE event_id = ? AND deleted = 0 GROUP BY slot ORDER BY slot LIMIT 200`).bind(event.id).all()
  ]);
  // the front four come from four different people where possible, so one good shooter doesn't fill the page
  const front = [], rest = [], seen = new Set();
  for (const s of stories.results) (front.length < 4 && !seen.has(s.taker) ? (seen.add(s.taker), front) : rest).push(s);
  // a newspaper with moving pictures: if nobody's live photo made the front, the most circled one takes the last spot
  const live = !front.some(s => s.live) && rest.findIndex(s => s.live);
  if (front.length === 4 && live !== false && live >= 0) rest.unshift(...front.splice(3, 1, ...rest.splice(live, 1)));
  const chosen = [...front, ...rest].slice(0, 14);
  return json({
    event: publicEvent(event, ctx.env),
    stories: chosen.map(({ taker, ...s }) => ({ ...s, mine: !!s.mine, live: !!s.live })),
    letters: letters.results.map(l => ({ ...l, ink: readInk(l.ink) })), numbers, hours: hours.results
  });
}
