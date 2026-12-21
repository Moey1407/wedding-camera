// GET /api/e/:event — the wedding's public details, plus this phone's state if it has joined.
import { context, json, publicEvent } from '../../../../server/http.js';
import { isDeveloped, canSeeOwnRoll, canSeeAlbum } from '../../../../server/rules.js';

export async function onRequestGet(ctx) {
  const { event, role, guest, error } = await context(ctx);
  if (error) return error;
  let me = null;
  if (guest) {
    const used = await ctx.env.DB.prepare('SELECT COUNT(*) AS n FROM photos WHERE guest_id = ?').bind(guest.id).first('n');
    me = { name: guest.name, used, left: Math.max(0, event.frames - used) };
  }
  return json({
    event: publicEvent(event), role, me,
    developed: isDeveloped(event), ownRoll: canSeeOwnRoll(event), album: canSeeAlbum(event, role)
  });
}
