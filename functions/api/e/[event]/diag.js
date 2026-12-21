// POST /api/e/:event/diag — a phone reports why something failed (for example the camera), so it shows in the server log.
// Nothing is stored. Only short, known fields are logged.
export async function onRequestPost(ctx) {
  let b = {};
  try { b = await ctx.request.json(); } catch { /* ignore */ }
  const clip = v => String(v ?? '').replace(/[^\w .,:;()\/+-]/g, '').slice(0, 160);
  console.log(`diag ${clip(ctx.params.event)} ${clip(b.what)} error=${clip(b.error)} message=${clip(b.message)} ua=${clip(b.ua)}`);
  return new Response(null, { status: 204 });
}
