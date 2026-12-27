// PUT /api/e/:event/note — the note a guest writes on the back of their roll. Body: { note } typed, or { ink } handwritten.
import { context, json, fail } from '../../../../server/http.js';
import { cleanNote, cleanInk } from '../../../../server/rules.js';

export async function onRequestPut(ctx) {
  const { guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  let body;
  try { body = await ctx.request.json(); } catch { return fail(400, 'send json'); }
  await ctx.env.DB.prepare('UPDATE guests SET note = ?, note_ink = ? WHERE id = ?').bind(cleanNote(body?.note), cleanInk(body?.ink), guest.id).run();
  return json({ ok: true });
}
