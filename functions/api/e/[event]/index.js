// GET /api/e/:event — the wedding's public details, plus this phone's state if it has joined.
import { context, json, publicEvent } from '../../../../server/http.js';
import { cameraPhase, isDeveloped, canSeeOwnRoll, canSeeAlbum } from '../../../../server/rules.js';

export async function onRequestGet(ctx) {
  const { event, role, guest, error } = await context(ctx);
  if (error) return error;
  let me = null;
  if (guest) {
    // the ids of shots already on the server let the phone avoid counting a photo twice while its queue uploads
    const { results } = await ctx.env.DB.prepare('SELECT client_id, live_key FROM photos WHERE guest_id = ?').bind(guest.id).all();
    const used = results.length;
    me = { name: guest.name, note: guest.note, used, left: Math.max(0, event.frames - used), sent: results.map(r => r.client_id).filter(Boolean), liveUsed: results.filter(r => r.live_key).length };
  }
  return json({
    now: Date.now(), camera: cameraPhase(event),
    event: publicEvent(event, ctx.env), role, me,
    developed: isDeveloped(event), ownRoll: canSeeOwnRoll(event), album: canSeeAlbum(event, role)
  });
}
