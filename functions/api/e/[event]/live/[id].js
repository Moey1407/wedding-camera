// GET /api/e/:event/live/:id — a live photo's clip, to anyone allowed to see the still.
import { context, fail } from '../../../../../server/http.js';
import { canSeePhoto } from '../../../../../server/rules.js';

export async function onRequestGet(ctx) {
  const { event, role, guest, error } = await context(ctx);
  if (error) return error;
  const photo = await ctx.env.DB.prepare('SELECT * FROM photos WHERE id = ? AND event_id = ?').bind(ctx.params.id, event.id).first();
  if (!photo?.live_key || !canSeePhoto(event, photo, { role, guestId: guest?.id })) return fail(404, 'not found');
  const obj = await ctx.env.PHOTOS.get(photo.live_key);
  if (!obj) return fail(404, 'not found');
  return new Response(obj.body, { headers: { 'content-type': photo.live_type, 'cache-control': 'private, max-age=86400', 'x-content-type-options': 'nosniff', 'accept-ranges': 'none' } });
}
