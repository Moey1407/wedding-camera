// DELETE /api/e/:event/admin/photos/:id — the couple remove a photo. The frame stays used; the file is deleted.
import { context, json, fail } from '../../../../../../server/http.js';

export async function onRequestDelete(ctx) {
  const { event, role, error } = await context(ctx);
  if (error) return error;
  if (role !== 'admin') return fail(403, 'couple only');
  const photo = await ctx.env.DB.prepare('SELECT * FROM photos WHERE id = ? AND event_id = ?').bind(ctx.params.id, event.id).first();
  if (!photo) return fail(404, 'not found');
  await ctx.env.PHOTOS.delete(photo.r2_key);
  await ctx.env.DB.batch([
    ctx.env.DB.prepare('UPDATE photos SET deleted = 1 WHERE id = ?').bind(photo.id),
    ctx.env.DB.prepare('DELETE FROM circles WHERE photo_id = ?').bind(photo.id)
  ]);
  return json({ ok: true });
}
