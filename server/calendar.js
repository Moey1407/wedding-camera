// One calendar entry in the iCalendar format (RFC 5545), with an alert at the start.
const escape = t => t.replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
const stamp = d => d.toISOString().replace(/[-:]|\.\d{3}/g, '');

/** Lines may hold 75 bytes; longer ones continue on the next line after a space. Never cuts a character in half. */
function fold(line) {
  const out = [];
  let part = '', size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > 74) { out.push(part); part = ''; size = 0; }
    part += ch; size += n;
  }
  return [...out, part].join('\r\n ');
}

export function calendarEvent({ uid, start, title, text, url, now = new Date() }) {
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wedding camera//EN', 'METHOD:PUBLISH', 'BEGIN:VEVENT',
    `UID:${uid}`, `DTSTAMP:${stamp(now)}`, `DTSTART:${stamp(start)}`, 'DURATION:PT30M', `SUMMARY:${escape(title)}`, `DESCRIPTION:${escape(text)}`, `URL:${url}`, 'TRANSP:TRANSPARENT',
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escape(title)}`, 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'
  ].map(fold).join('\r\n') + '\r\n';
}
