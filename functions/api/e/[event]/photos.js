// POST /api/e/:event/photos — one frame from a guest's roll. Body: the JPEG. Header x-client-id makes retries safe.
import { context, json, fail, randomId, allow, clientIp } from '../../../../server/http.js';
import { takenAt, MAX_UPLOAD, looksLikeJpeg } from '../../../../server/rules.js';

const CLIENT_ID = /^[A-Za-z0-9_-]{8,64}$/;

export async function onRequestPost(ctx) {
  const { event, guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  const clientId = ctx.request.headers.get('x-client-id') || '';
  if (!CLIENT_ID.test(clientId)) return fail(400, 'missing x-client-id');

  if (!(await allow(ctx.env, `up:${clientIp(ctx.request)}`, 8000, 3600))) return fail(429, 'too many uploads from here; try again later');
  const db = ctx.env.DB;
  const existing = await db.prepare('SELECT id, frame, bytes FROM photos WHERE guest_id = ? AND client_id = ?').bind(guest.id, clientId).first();
  if (existing) return json({ id: existing.id, frame: existing.frame, bytes: existing.bytes, repeat: true });
  const taken = takenAt(event, ctx.request.headers.get('x-taken-at'));
  if (taken.error) return fail(403, taken.error);

  const size = Number(ctx.request.headers.get('content-length') || 0);
  if (size > MAX_UPLOAD) return fail(413, 'photo too large');
  const bytes = new Uint8Array(await ctx.request.arrayBuffer());
  if (bytes.length === 0 || bytes.length > MAX_UPLOAD) return fail(413, 'photo too large');
  if (!looksLikeJpeg(bytes)) return fail(415, 'only jpeg photos');

  const id = randomId();
  const key = `${event.id}/${guest.id}/${id}.jpg`;
  await ctx.env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: 'image/jpeg' } });
  // read it back before saying yes: the phone deletes its own copy only when this answer names every byte
  if ((await ctx.env.PHOTOS.head(key))?.size !== bytes.length) return fail(503, 'not stored yet; try again');

  // The next frame number and the roll limit are decided here, in one statement, never by the phone.
  const res = await db.prepare(
    `INSERT INTO photos (id, event_id, guest_id, client_id, frame, r2_key, bytes, taken_at)
     SELECT ?, ?, ?, ?, COALESCE(MAX(frame), 0) + 1, ?, ?, ? FROM photos WHERE guest_id = ? HAVING COUNT(*) < ?
     ON CONFLICT (guest_id, client_id) DO NOTHING`
  ).bind(id, event.id, guest.id, clientId, key, bytes.length, taken.at, guest.id, event.frames).run();

  if (!res.meta.changes) {
    await ctx.env.PHOTOS.delete(key);
    const again = await db.prepare('SELECT id, frame, bytes FROM photos WHERE guest_id = ? AND client_id = ?').bind(guest.id, clientId).first();
    if (again) return json({ id: again.id, frame: again.frame, bytes: again.bytes, repeat: true });
    return fail(409, 'your roll is full');
  }
  const frame = await db.prepare('SELECT frame FROM photos WHERE id = ?').bind(id).first('frame');
  return json({ id, frame, bytes: bytes.length }, 201);
}
