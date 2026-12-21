// PUT /api/e/:event/note — the note a guest writes on the back of their roll. Body: { note }.
import { context, json, fail } from '../../../../server/http.js';
import { cleanNote } from '../../../../server/rules.js';

export async function onRequestPut(ctx) {
  const { guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  let body;
  try { body = await ctx.request.json(); } catch { return fail(400, 'send json'); }
  await ctx.env.DB.prepare('UPDATE guests SET note = ? WHERE id = ?').bind(cleanNote(body?.note), guest.id).run();
  return json({ ok: true });
}
