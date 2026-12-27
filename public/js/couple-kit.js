// What every part of the couple's page shares: their key, saving, the line that says what happened, and sharing a link.
// The secret key lives in the link's #fragment, which browsers never send to the server or in referrers.
import { h } from './dom.js';
import { api, slug } from './api.js';

export const key = decodeURIComponent(location.hash.slice(1));
export const admin = api.admin(key);
export const guestLink = `${location.origin}/e/${slug}`;
export const coupleLink = `${guestLink}/couple#${encodeURIComponent(key)}`;

/** One place for "Saved" and errors: a line that appears at the bottom of the screen, then goes. */
export const status = h('p', { class: 'toast', role: 'status' });
let quiet;
new MutationObserver(() => { status.classList.toggle('on', !!status.textContent); clearTimeout(quiet); quiet = setTimeout(() => status.classList.remove('on'), 4000); }).observe(status, { childList: true, characterData: true, subtree: true });

/** Save a change and remember it here. True when it worked. */
export async function save(event, change, said) {
  try { const r = await admin.save(change); Object.assign(event, change); if (change.developNow) Object.assign(event, { developAt: r.developAt, developMode: 'later' }); if (said) status.textContent = said; return true; }
  catch (err) { status.textContent = `Not saved: ${err.message}.`; return false; }
}

// small copies, fetched once with the couple's key and kept while the page is open
const smalls = new Map();
export const smallOf = id => { if (!smalls.has(id)) smalls.set(id, admin.photo(id, true)); return smalls.get(id); };

/** Two or three choices side by side. */
export function seg(label, opts, value, pick) {
  const el = h('div', { class: 'seg', role: 'group', 'aria-label': label }, opts.map(([v, text]) => h('button', { type: 'button', 'aria-pressed': String(v === value), onclick: async () => {
    if (await pick(v) === false) return;
    el.querySelectorAll('button').forEach((b, i) => b.setAttribute('aria-pressed', String(opts[i][0] === v)));
  } }, text)));
  return el;
}

/** The phone's share sheet, or the clipboard where there isn't one. */
export async function sendLink(url, title, text) {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) { try { await navigator.share({ url, title, text }); return true; } catch { return false; } }
  try { await navigator.clipboard.writeText(url); status.textContent = 'Link copied. Paste it in a message.'; return true; } catch { prompt('Copy this link', url); return true; }
}

/** What this browser has already done, for the list of things to get ready. */
const DONE = `ready:${slug}`;
export const done = { has: k => { try { return (localStorage.getItem(DONE) || '').split(' ').includes(k); } catch { return false; } }, add: k => { try { localStorage.setItem(DONE, `${localStorage.getItem(DONE) || ''} ${k}`); } catch { /* private mode */ } } };
