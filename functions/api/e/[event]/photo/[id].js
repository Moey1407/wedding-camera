// GET /api/e/:event/photo/:id — the original JPEG, only to someone allowed to see it.
import { context, fail } from '../../../../../server/http.js';
import { canSeePhoto, smallKey } from '../../../../../server/rules.js';

export async function onRequestGet(ctx) {
  const { event, role, guest, error } = await context(ctx);
  if (error) return error;
  const photo = await ctx.env.DB.prepare('SELECT * FROM photos WHERE id = ? AND event_id = ?').bind(ctx.params.id, event.id).first();
  if (!photo || !canSeePhoto(event, photo, { role, guestId: guest?.id })) return fail(404, 'not found');
  // ?s=small asks for the small copy; photos without one get the original
  const small = new URL(ctx.request.url).searchParams.get('s') === 'small';
  const obj = (small && await ctx.env.PHOTOS.get(smallKey(photo.r2_key))) || await ctx.env.PHOTOS.get(photo.r2_key);
  if (!obj) return fail(404, 'not found');
  return new Response(obj.body, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff' } });
}
