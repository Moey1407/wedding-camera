// DELETE /api/e/:event/admin/photos/:id — the couple remove a photo. The frame stays used; the file is deleted.
import { context, json, fail } from '../../../../../../server/http.js';
import { filesOf } from '../../../../../../server/rules.js';

export async function onRequestDelete(ctx) {
  const { event, role, error } = await context(ctx);
  if (error) return error;
  if (role !== 'admin') return fail(403, 'couple only');
  const photo = await ctx.env.DB.prepare('SELECT * FROM photos WHERE id = ? AND event_id = ?').bind(ctx.params.id, event.id).first();
  if (!photo) return fail(404, 'not found');
  await Promise.all(filesOf(photo).map(k => ctx.env.PHOTOS.delete(k)));
  await ctx.env.DB.batch([
    ctx.env.DB.prepare('UPDATE photos SET deleted = 1, live_key = NULL WHERE id = ?').bind(photo.id),
    ctx.env.DB.prepare('DELETE FROM circles WHERE photo_id = ?').bind(photo.id),
    ctx.env.DB.prepare('DELETE FROM picks WHERE photo_id = ?').bind(photo.id)
  ]);
  return json({ ok: true });
}

// PATCH — the private hour: hide a photo from the album, or bring it back. Body: { hidden: true|false }.
export async function onRequestPatch(ctx) {
  const { event, role, error } = await context(ctx);
  if (error) return error;
  if (role !== 'admin') return fail(403, 'couple only');
  let body;
  try { body = await ctx.request.json(); } catch { return fail(400, 'send json'); }
  if (typeof body?.hidden !== 'boolean') return fail(400, 'hidden must be true or false');
  const res = await ctx.env.DB.prepare('UPDATE photos SET hidden = ? WHERE id = ? AND event_id = ? AND deleted = 0').bind(body.hidden ? 1 : 0, ctx.params.id, event.id).run();
  if (!res.meta.changes) return fail(404, 'not found');
  return json({ ok: true });
}
