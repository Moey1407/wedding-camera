// Small helpers shared by every API route.
import { EVENT_ID } from './rules.js';

export const json = (data, status = 200, headers = {}) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers } });

export const fail = (status, message) => json({ error: message }, status);

/** 128 random bits as url-safe text (never Math.random for ids or secrets). */
export function randomId(bytes = 16) {
  const b = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('');
}

/** Compare two equal-length hex strings without leaking where they differ. */
export function sameHex(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Was the page opened over https? The test host sits behind a proxy that says so in a header. */
export const isSecure = req => new URL(req.url).protocol === 'https:' || req.headers.get('x-forwarded-proto') === 'https';
/** The site's own address as the guest sees it. */
export const siteUrl = req => { const u = new URL(req.url); return `${isSecure(req) ? 'https' : 'http'}://${req.headers.get('host') || u.host}`; };

export const cookieName = eventId => `g_${eventId.replace(/-/g, '_')}`;

export function readCookie(request, name) {
  const header = request.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === name) return decodeURIComponent(v.join('='));
  }
  return null;
}

export function guestCookie(eventId, guestId, secure) {
  const parts = [`${cookieName(eventId)}=${guestId}`, 'Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${60 * 60 * 24 * 365}`];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

/**
 * Load the event and work out who is asking: the couple (admin key), a guest (cookie) or a visitor.
 * Returns a Response on failure so routes can return it directly.
 */
export async function context({ request, env, params }) {
  const eventId = params.event;
  if (!EVENT_ID.test(eventId || '')) return { error: fail(404, 'no such wedding') };
  const event = await env.DB.prepare('SELECT * FROM events WHERE id = ?').bind(eventId).first();
  if (!event) return { error: fail(404, 'no such wedding') };

  const key = request.headers.get('x-admin-key');
  if (key && sameHex(await sha256(key), event.admin_hash)) return { event, role: 'admin', guest: null };

  const gid = readCookie(request, cookieName(eventId));
  const guest = gid ? await env.DB.prepare('SELECT * FROM guests WHERE id = ? AND event_id = ?').bind(gid, eventId).first() : null;
  return { event, role: guest ? 'guest' : 'visitor', guest };
}

/** What the phone is allowed to know about the wedding. Never the admin hash. */
export function publicEvent(e, env = {}) {
  return {
    id: e.id, nameA: e.name_a, nameB: e.name_b, monogram: e.monogram, developAt: e.develop_at, opensAt: e.opens_at || null, closesAt: e.closes_at || null,
    developMode: e.develop_mode, filmLook: !!e.film_look, dateStamp: !!e.date_stamp,
    album: e.album, ownRoll: e.own_roll, frames: e.frames,
    testMode: env.TEST_MODE === '1',
    paperHeadline: e.paper_headline || '', paperMessage: e.paper_message || '',
    cardStyle: parse(e.card_style), shotList: parse(e.shot_list) || [], look: parse(e.look) || { palette: 'sage', type: 'classic', stamp: 'orange' }
  };
}
function parse(text) {
  try { return JSON.parse(text || 'null'); } catch { return null; }
}

/**
 * A fixed-window rate limit kept in the database. Returns true if this request may go ahead.
 * Old windows are swept now and then.
 */
export async function allow(env, key, max, windowSec) {
  const win = Math.floor(Date.now() / 1000 / windowSec);
  const row = await env.DB.prepare('INSERT INTO rate (key, win, n) VALUES (?, ?, 1) ON CONFLICT (key, win) DO UPDATE SET n = n + 1 RETURNING n').bind(key, win).first();
  if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM rate WHERE win < ?').bind(win - 2).run();
  return row.n <= max;
}
export const clientIp = req => req.headers.get('cf-connecting-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'unknown';
