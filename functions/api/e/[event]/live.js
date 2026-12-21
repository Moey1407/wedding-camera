// POST /api/e/:event/live — the clip for a live photo. Header x-client-id names the still it belongs to.
// At most MAX_LIVE per roll, only short MP4/WebM/QuickTime clips.
import { context, json, fail } from '../../../../server/http.js';
import { MAX_LIVE, MAX_CLIP, clipType } from '../../../../server/rules.js';

export async function onRequestPost(ctx) {
  const { event, guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  const db = ctx.env.DB, cid = ctx.request.headers.get('x-client-id') || '';
  const photo = await db.prepare('SELECT id, live_key FROM photos WHERE guest_id = ? AND client_id = ? AND deleted = 0').bind(guest.id, cid).first();
  if (!photo) return fail(404, 'photo not uploaded yet');
  if (photo.live_key) return json({ ok: true, repeat: true });
  const used = await db.prepare('SELECT COUNT(*) AS n FROM photos WHERE guest_id = ? AND live_key IS NOT NULL').bind(guest.id).first('n');
  if (used >= MAX_LIVE) return fail(409, `only ${MAX_LIVE} live photos per roll`);
  const bytes = new Uint8Array(await ctx.request.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_CLIP) return fail(413, 'clip too large');
  const type = clipType(bytes);
  if (!type) return fail(415, 'only mp4 or webm clips');
  const key = `${event.id}/${guest.id}/${photo.id}.live`;
  await ctx.env.PHOTOS.put(key, bytes, { httpMetadata: { contentType: type } });
  await db.prepare('UPDATE photos SET live_key = ?, live_type = ? WHERE id = ?').bind(key, type, photo.id).run();
  return json({ ok: true }, 201);
}
