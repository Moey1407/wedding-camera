// Build elements without innerHTML, so guest names and captions can never inject markup.
export function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);

// each screen tints the phone's browser bars to match, so the page feels like an app
const TONES = { paper: '--paper', dark: '--night', sage: '--sage-bg' };
export function mount(view, { tone = 'paper', dark = false } = {}) {
  if (dark) tone = 'dark';
  document.body.classList.toggle('dark', tone === 'dark');
  document.body.classList.toggle('sage', tone === 'sage');
  document.body.classList.remove('paper-page');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(document.documentElement).getPropertyValue(TONES[tone]).trim());
  const app = document.getElementById('app');
  app.replaceChildren(view);
  scrollTo(0, 0);
  return view;
}

/** 9 am, 9:30 pm, or 21:30 where people use the 24-hour clock. */
export function time(d) {
  const t = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return /[ap]\.?m/i.test(t) ? t.replace(':00', '').replace(/\s*([ap])\.?m\.?/i, (_, x) => `\u00a0${x.toLowerCase()}m`) : t;
}

/** Times come from the server in UTC; show them in the phone's own time. */
export function clock(utc) {
  return time(new Date(utc.replace(' ', 'T') + 'Z'));
}

/** "today at 09:00", "tomorrow at 09:00", or "on Sunday 14 March at 09:00", in the phone's own time. */
export function day(iso, now = new Date()) {
  const d = new Date(iso), at = time(d);
  const days = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
  if (days === 0) return `today at ${at}`;
  if (days === 1) return `tomorrow at ${at}`;
  return `on ${d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })} at ${at}`;
}

export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

/** The date as a disposable camera prints it in the corner: '27 3 14 */
export function stampText(iso) {
  const d = new Date(iso);
  return `'${String(d.getFullYear()).slice(2)} ${d.getMonth() + 1} ${String(d.getDate()).padStart(2, ' ')}`;
}
