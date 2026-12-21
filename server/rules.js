// Who may see what, and when. Pure functions so they can be unit-tested.

/** @typedef {{develop_mode:'later'|'instant', develop_at:string, album:'couple'|'guests'|'link', own_roll:'during'|'after', frames:number}} EventRules */

/** Photos are open once the develop time has passed, or straight away in instant mode. */
export function isDeveloped(event, now = Date.now()) {
  return event.develop_mode === 'instant' || now >= Date.parse(event.develop_at);
}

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

/** Table number from the table card's QR: a whole number from 1 to 300, otherwise none. */
export function cleanTable(raw) {
  const n = Number(raw);
  return Number.isInteger(n) && n >= 1 && n <= 300 ? n : null;
}

/** The note on the back of a roll: one short paragraph, plain text. */
export function cleanNote(raw) {
  if (typeof raw !== 'string') return null;
  const note = raw.normalize('NFC').replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, 280);
  return note || null;
}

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
