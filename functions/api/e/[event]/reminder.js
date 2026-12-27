// GET /api/e/:event/reminder — a calendar entry for the moment the photos develop, holding a private link to this guest's roll.
// iPhones show it as "Add to Calendar"; Android opens it in the calendar app.
import { context, fail, randomId, siteUrl } from '../../../../server/http.js';
import { calendarEvent } from '../../../../server/calendar.js';

export async function onRequestGet(ctx) {
  const { event, guest, error } = await context(ctx);
  if (error) return error;
  if (!guest) return fail(401, 'join the wedding first');
  let ticket = guest.ticket;
  if (!ticket) {
    await ctx.env.DB.prepare('UPDATE guests SET ticket = ? WHERE id = ? AND ticket IS NULL').bind(randomId(), guest.id).run();
    ticket = await ctx.env.DB.prepare('SELECT ticket FROM guests WHERE id = ?').bind(guest.id).first('ticket');   // two taps at once still share one
  }
  const link = `${siteUrl(ctx.request)}/e/${event.id}/roll#t=${ticket}`;
  const body = calendarEvent({
    uid: `${event.id}-${ticket.slice(0, 8)}@wedding-camera`, start: new Date(event.develop_at), url: link,
    title: 'Your photos have developed',
    text: `Your roll from ${event.name_a} and ${event.name_b}’s wedding is ready. Open it here, and keep this link to yourself: ${link}`
  });
  return new Response(body, { headers: { 'content-type': 'text/calendar; charset=utf-8', 'content-disposition': 'inline; filename="your-photos.ics"', 'cache-control': 'no-store' } });
}
