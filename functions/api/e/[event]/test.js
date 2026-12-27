// POST /api/e/:event/test — test-site helpers so Mo can try every screen without shooting 27 frames.
// Only works when the server runs with TEST_MODE=1 (the Render test site), never on the real deploy.
// Body: { action }: 'reset' clears this guest's roll, circles and note; 'develop' opens every roll now;
// 'before' makes the camera open in 30 seconds, 'open' opens it; 'undevelop' puts the develop time back to tomorrow.
import { context, json, fail } from '../../../../server/http.js';
import { filesOf } from '../../../../server/rules.js';

export async function onRequestPost(ctx) {
  if (ctx.env.TEST_MODE !== '1') return fail(404, 'not found');
  const { event, guest, error } = await context(ctx);
  if (error) return error;
  let b = {};
  try { b = await ctx.request.json(); } catch { /* */ }
  if (b.action === 'develop' || b.action === 'undevelop') {
    const at = b.action === 'develop' ? new Date().toISOString() : new Date(Date.now() + 864e5).toISOString();
    await ctx.env.DB.prepare("UPDATE events SET develop_at = ?, develop_mode = 'later' WHERE id = ?").bind(at, event.id).run();
    return json({ ok: true, developAt: at });
  }
  if (b.action === 'before' || b.action === 'open') {   // the opening moment: 30 seconds away, or already past
    await ctx.env.DB.prepare('UPDATE events SET opens_at = ?, closes_at = NULL WHERE id = ?').bind(b.action === 'before' ? new Date(Date.now() + 3e4).toISOString() : null, event.id).run();
    return json({ ok: true });
  }
  if (!guest) return fail(401, 'join the wedding first');
  if (b.action !== 'reset') return fail(400, 'unknown action');
  const { results } = await ctx.env.DB.prepare('SELECT r2_key, live_key FROM photos WHERE guest_id = ?').bind(guest.id).all();
  await Promise.all(results.flatMap(filesOf).map(k => ctx.env.PHOTOS.delete(k)));
  await ctx.env.DB.batch([
    ctx.env.DB.prepare('DELETE FROM circles WHERE guest_id = ?').bind(guest.id),
    ctx.env.DB.prepare('DELETE FROM picks WHERE guest_id = ?1 OR photo_id IN (SELECT id FROM photos WHERE guest_id = ?1)').bind(guest.id),
    ctx.env.DB.prepare('DELETE FROM photos WHERE guest_id = ?').bind(guest.id),
    ctx.env.DB.prepare('UPDATE guests SET note = NULL, note_ink = NULL WHERE id = ?').bind(guest.id)
  ]);
  return json({ ok: true, event: event.id });
}
