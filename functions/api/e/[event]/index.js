// GET /api/e/:event — the wedding's public details, plus this phone's state if it has joined.
import { context, json, publicEvent } from '../../../../server/http.js';
import { isDeveloped, canSeeOwnRoll, canSeeAlbum } from '../../../../server/rules.js';

export async function onRequestGet(ctx) {
  const { event, role, guest, error } = await context(ctx);
  if (error) return error;
  let me = null;
  if (guest) {
    // the ids of shots already on the server let the phone avoid counting a photo twice while its queue uploads
    const { results } = await ctx.env.DB.prepare('SELECT client_id FROM photos WHERE guest_id = ?').bind(guest.id).all();
    const used = results.length;
    me = { name: guest.name, table: guest.table_no, note: guest.note, used, left: Math.max(0, event.frames - used), sent: results.map(r => r.client_id).filter(Boolean) };
  }
  return json({
    event: publicEvent(event), role, me,
    developed: isDeveloped(event), ownRoll: canSeeOwnRoll(event), album: canSeeAlbum(event, role)
  });
}
