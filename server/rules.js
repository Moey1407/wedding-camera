// Who may see what, and when. Pure functions so they can be unit-tested.

/** @typedef {{develop_mode:'later'|'instant', develop_at:string, album:'couple'|'guests'|'link', own_roll:'during'|'after', frames:number}} EventRules */

/** Photos are open once the develop time has passed, or straight away in instant mode. */
export function isDeveloped(event, now = Date.now()) {
  return event.develop_mode === 'instant' || now >= Date.parse(event.develop_at);
}

/** Where the camera is in its day. The server's clock decides, so every phone opens at the same moment. */
export function cameraPhase(event, now = Date.now()) {
  if (event.opens_at && now < Date.parse(event.opens_at)) return 'before';
  if (event.closes_at && now >= Date.parse(event.closes_at)) return 'closed';
  return 'open';
}

const LATE = 10 * 60e3;   // a frame shot in the last seconds, or by a phone whose clock is a little off
/**
 * Works out when a photo was taken from what the phone says, and whether the camera was open then.
 * A photo that arrives hours late (no signal at the venue) still counts: what matters is when it was shot.
 */
export function takenAt(event, said, now = Date.now()) {
  const t = Number(said), sane = Number.isFinite(t) && t > now - 30 * 864e5 && t <= now + 5 * 60e3;
  const at = sane ? Math.min(t, now) : now;
  if (event.opens_at && at < Date.parse(event.opens_at) - LATE) return { error: 'the camera isn’t open yet' };
  if (event.closes_at && at > Date.parse(event.closes_at) + LATE) return { error: 'the camera has closed' };
  return { at: new Date(at).toISOString().slice(0, 19).replace('T', ' ') };
}

/** One line of the couple's own words for the front page. */
export const cleanLine = (raw, max) => typeof raw === 'string' ? raw.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max) || null : null;

/** A guest sees their own roll during the night only if the couple allows it. */
export function canSeeOwnRoll(event, now = Date.now()) {
  return event.own_roll === 'during' || isDeveloped(event, now);
}

/**
 * The shared album: never before developing (the couple see it first), then by the couple's choice.
 * @param {'admin'|'guest'|'visitor'} role
 */
export function canSeeAlbum(event, role, now = Date.now()) {
  if (role === 'admin') return true;
  if (!isDeveloped(event, now)) return false;
  if (event.album === 'link') return true;
  return event.album === 'guests' && role === 'guest';
}

/** May this person open this one photo? */
export function canSeePhoto(event, photo, { role, guestId }, now = Date.now()) {
  if (role === 'admin') return true;
  if (photo.deleted) return false;
  if (photo.hidden && !(guestId && photo.guest_id === guestId)) return false;   // hidden by the couple: only its taker still sees it
  // a guest can always open their own frames (before developing the phone shows them as negatives)
  if (guestId && photo.guest_id === guestId) return true;
  return canSeeAlbum(event, role, now);
}

export const MAX_CIRCLES = 3;

/** Circles must be unique, at most three, and all on the guest's own photos. */
export function checkCircles(ids, ownIds) {
  if (!Array.isArray(ids) || ids.some(id => typeof id !== 'string')) return 'circles must be a list of photo ids';
  const unique = [...new Set(ids)];
  if (unique.length > MAX_CIRCLES) return `at most ${MAX_CIRCLES} circles`;
  const own = new Set(ownIds);
  if (unique.some(id => !own.has(id))) return 'you can only circle your own frames';
  return null;
}

/** Optional first name: trimmed, single line, short. Empty means no name. */
export function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.normalize('NFC').replace(/\s+/g, ' ').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 40);
  return name || null;
}

export const EVENT_ID = /^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$/;
export const MAX_UPLOAD = 6 * 1024 * 1024;

/** Only real JPEGs: check the first bytes, not just the header the phone sends. */
export function looksLikeJpeg(bytes) {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

/** The note on the back of a roll: one short paragraph, plain text. */
export function cleanNote(raw) {
  if (typeof raw !== 'string') return null;
  const note = raw.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 280);
  return note || null;
}

/** Handwriting on the back of a roll: pen strokes, each a flat list of whole numbers on a 1000 x 560 sheet. Returns the JSON to store, or null. */
export function cleanInk(raw) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 220) return null;
  let points = 0;
  for (const s of raw) {
    if (!Array.isArray(s) || s.length < 2 || s.length % 2 || (points += s.length) > 16000) return null;
    if (!s.every((v, i) => Number.isInteger(v) && v >= 0 && v <= (i % 2 ? 560 : 1000))) return null;
  }
  return JSON.stringify(raw);
}
/** Stored handwriting, ready to send. */
export const readInk = text => { try { return JSON.parse(text || 'null'); } catch { return null; } };

/** The couple's shot list: up to 30 short prompts. */
export function cleanShotList(raw) {
  if (!Array.isArray(raw)) return null;
  return raw.filter(x => typeof x === 'string').map(x => x.replace(/\s+/g, ' ').trim().slice(0, 80)).filter(Boolean).slice(0, 30);
}

export const LOOKS = {
  palette: ['sage', 'rose', 'navy', 'champagne', 'ink'],
  type: ['classic', 'modern', 'romantic'],
  stamp: ['orange', 'red', 'gold']
};
/** The couple's look: only known presets are kept. */
export function cleanLook(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const out = {};
  for (const [k, ok] of Object.entries(LOOKS)) out[k] = ok.includes(raw[k]) ? raw[k] : ok[0];
  return out;
}

export const MAX_LIVE = 5;
export const MAX_SMALL = 400 * 1024;   // the small copy used in grids
export const smallKey = key => `${key}.small`;
/** Every stored file that belongs to a photo row, so deleting a photo never leaves one behind. */
export const filesOf = p => p.r2_key ? [p.r2_key, smallKey(p.r2_key), p.live_key].filter(Boolean) : [];
export const MAX_CLIP = 4 * 1024 * 1024;
/** Only real video clips: MP4/QuickTime ('ftyp' box) or WebM (EBML header). */
export function clipType(b) {
  if (b.length > 12 && b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70) return String.fromCharCode(b[8], b[9]) === 'qt' ? 'video/quicktime' : 'video/mp4';
  if (b.length > 4 && b[0] === 0x1a && b[1] === 0x45 && b[2] === 0xdf && b[3] === 0xa3) return 'video/webm';
  return null;
}
