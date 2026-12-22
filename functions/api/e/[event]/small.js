// POST /api/e/:event/small — a small copy of a frame, made on the phone, so grids load quickly on venue WiFi.
// Header x-client-id names the photo it belongs to. If it never arrives, the original is served instead.
import { context, json, fail } from '../../../../server/http.js';
import { MAX_SMALL, looksLikeJpeg, smallKey } from '../../../../server/rules.js';

export async function onRequestPost(ctx) {
  const { guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  const photo = await ctx.env.DB.prepare('SELECT r2_key FROM photos WHERE guest_id = ? AND client_id = ? AND deleted = 0').bind(guest.id, ctx.request.headers.get('x-client-id') || '').first();
  if (!photo) return fail(404, 'photo not uploaded yet');
  const bytes = new Uint8Array(await ctx.request.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_SMALL) return fail(413, 'too large');
  if (!looksLikeJpeg(bytes)) return fail(415, 'only jpeg photos');
  await ctx.env.PHOTOS.put(smallKey(photo.r2_key), bytes, { httpMetadata: { contentType: 'image/jpeg' } });
  return json({ ok: true }, 201);
}
