import { describe, it, expect } from 'vitest';
import { clipType, cleanNote, cleanShotList, cleanLook, isDeveloped, canSeeOwnRoll, canSeeAlbum, canSeePhoto, checkCircles, cleanName, looksLikeJpeg, EVENT_ID, filesOf, cleanInk, cameraPhase, takenAt } from '../server/rules.js';
import { calendarEvent } from '../server/calendar.js';

const ev = over => ({ develop_mode: 'later', develop_at: '2027-03-14T09:00:00+02:00', album: 'guests', own_roll: 'after', frames: 27, ...over });
const before = Date.parse('2027-03-13T22:00:00+02:00'), after = Date.parse('2027-03-14T09:00:01+02:00');

describe('developing', () => {
  it('stays sealed until the develop time', () => { expect(isDeveloped(ev(), before)).toBe(false); expect(isDeveloped(ev(), after)).toBe(true); });
  it('instant mode is always developed', () => expect(isDeveloped(ev({ develop_mode: 'instant' }), before)).toBe(true));
  it('own roll during the night only if allowed', () => {
    expect(canSeeOwnRoll(ev(), before)).toBe(false);
    expect(canSeeOwnRoll(ev({ own_roll: 'during' }), before)).toBe(true);
  });
});

describe('album', () => {
  it('the couple always see it', () => expect(canSeeAlbum(ev({ album: 'couple' }), 'admin', before)).toBe(true));
  it('nobody else before developing', () => expect(canSeeAlbum(ev({ album: 'link' }), 'guest', before)).toBe(false));
  it('only us keeps guests out', () => expect(canSeeAlbum(ev({ album: 'couple' }), 'guest', after)).toBe(false));
  it('guests mode keeps strangers out', () => { expect(canSeeAlbum(ev(), 'visitor', after)).toBe(false); expect(canSeeAlbum(ev(), 'guest', after)).toBe(true); });
  it('link mode lets anyone in after developing', () => expect(canSeeAlbum(ev({ album: 'link' }), 'visitor', after)).toBe(true));
});

describe('photos', () => {
  const p = { guest_id: 'g1', deleted: 0 };
  it('owner can always open their own frame (shown as a negative before developing)', () => { expect(canSeePhoto(ev(), p, { role: 'guest', guestId: 'g1' }, before)).toBe(true); expect(canSeePhoto(ev(), p, { role: 'guest', guestId: 'g1' }, after)).toBe(true); });
  it('another guest cannot open it before developing, even with the album open to guests', () => expect(canSeePhoto(ev(), p, { role: 'guest', guestId: 'g2' }, before)).toBe(false));
  it('deleted photos are gone for guests, not the couple', () => { expect(canSeePhoto(ev(), { ...p, deleted: 1 }, { role: 'guest', guestId: 'g1' }, after)).toBe(false); expect(canSeePhoto(ev(), { ...p, deleted: 1 }, { role: 'admin' }, after)).toBe(true); });
  it('another guest only through the album', () => expect(canSeePhoto(ev({ album: 'couple' }), p, { role: 'guest', guestId: 'g2' }, after)).toBe(false));
});

describe('circles', () => {
  it('accepts up to three of your own', () => expect(checkCircles(['a', 'b', 'c'], ['a', 'b', 'c', 'd'])).toBe(null));
  it('refuses a fourth', () => expect(checkCircles(['a', 'b', 'c', 'd'], ['a', 'b', 'c', 'd'])).toMatch(/at most/));
  it('duplicates count once', () => expect(checkCircles(['a', 'a', 'a', 'b'], ['a', 'b'])).toBe(null));
  it('refuses someone else’s frame', () => expect(checkCircles(['x'], ['a'])).toMatch(/own/));
  it('refuses junk', () => expect(checkCircles('a', ['a'])).toMatch(/list/));
});

describe('input', () => {
  it('names are trimmed, single-line and short', () => { expect(cleanName('  Thandi\n\tM ')).toBe('Thandi M'); expect(cleanName('x'.repeat(80))).toHaveLength(40); expect(cleanName('   ')).toBe(null); expect(cleanName(5)).toBe(null); });
  it('only real jpegs', () => { expect(looksLikeJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true); expect(looksLikeJpeg(new TextEncoder().encode('<svg>'))).toBe(false); });
  it('event ids are plain slugs', () => { expect(EVENT_ID.test('naadira-muhammed')).toBe(true); expect(EVENT_ID.test('../x')).toBe(false); expect(EVENT_ID.test('A')).toBe(false); });
});

describe('notes, shot list, look', () => {
  it('notes are trimmed, capped and stripped of control characters', () => { expect(cleanNote('  hi\u0007 ')).toBe('hi'); expect(cleanNote('a'.repeat(400)).length).toBe(280); expect(cleanNote('')).toBe(null); });
  it('shot list keeps up to 30 short prompts', () => { expect(cleanShotList(['  the  first dance ', '', 5, 'cake'])).toEqual(['the first dance', 'cake']); expect(cleanShotList('x')).toBe(null); });
  it('unknown look choices fall back to the defaults', () => expect(cleanLook({ palette: 'rose', type: 'nope', stamp: 'gold' })).toEqual({ palette: 'rose', type: 'classic', stamp: 'gold' }));
  it('a hidden photo is gone for other guests but not for its taker', () => {
    const e = { develop_mode: 'instant', develop_at: '2020-01-01', album: 'link', own_roll: 'after', frames: 27 }, ph = { guest_id: 'g1', deleted: 0, hidden: 1 };
    expect(canSeePhoto(e, ph, { role: 'guest', guestId: 'g2' })).toBe(false);
    expect(canSeePhoto(e, ph, { role: 'guest', guestId: 'g1' })).toBe(true);
    expect(canSeePhoto(e, ph, { role: 'admin' })).toBe(true);
  });
});

describe('live photo clips', () => {
  it('knows mp4, quicktime and webm by their first bytes', () => {
    const mp4 = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0]);
    const qt = new Uint8Array([0, 0, 0, 20, 0x66, 0x74, 0x79, 0x70, 0x71, 0x74, 0x20, 0x20, 0]);
    const webm = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0]);
    expect(clipType(mp4)).toBe('video/mp4'); expect(clipType(qt)).toBe('video/quicktime'); expect(clipType(webm)).toBe('video/webm');
    expect(clipType(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(null);
  });
});

describe('calendar reminder', () => {
  const ics = calendarEvent({ uid: 'x', start: new Date('2027-03-14T07:00:00Z'), title: 'Ready; now', text: 'Naadira and Muhammed’s wedding, open it: https://example.com/e/naadira-muhammed/roll#t=abcdefghijklmnopqrstuv', url: 'https://example.com/#t=abc' });
  it('starts at the develop time, escapes text, and keeps every line within 75 bytes', () => {
    expect(ics).toContain('DTSTART:20270314T070000Z');
    expect(ics).toContain('SUMMARY:Ready\\; now');
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    expect(ics.replace(/\r\n /g, '')).toContain('roll#t=abcdefghijklmnopqrstuv');
  });
});

describe('deleting a photo', () => {
  it('names every stored file, so none is left behind', () => {
    expect(filesOf({ r2_key: 'a.jpg', live_key: 'a.live' })).toEqual(['a.jpg', 'a.jpg.small', 'a.live']);
    expect(filesOf({ r2_key: 'a.jpg', live_key: null })).toEqual(['a.jpg', 'a.jpg.small']);
    expect(filesOf({ r2_key: '', live_key: null })).toEqual([]);
  });
});

describe('handwriting', () => {
  it('keeps real pen strokes and refuses anything else', () => {
    expect(cleanInk([[1, 2, 30, 40], [500, 300]])).toBe('[[1,2,30,40],[500,300]]');
    for (const bad of [null, [], [[1]], [[1, 2, 3]], [[1, 999]], [[1.5, 2]], [['<b>', 2]], [{ x: 1 }], [Array(20000).fill(1)]]) expect(cleanInk(bad)).toBe(null);
  });
});

describe('opening and closing', () => {
  const ev = { opens_at: '2027-03-13T15:00:00Z', closes_at: '2027-03-13T22:00:00Z' }, t = s => Date.parse(s);
  it('follows the server clock', () => {
    expect(cameraPhase(ev, t('2027-03-13T14:59:59Z'))).toBe('before');
    expect(cameraPhase(ev, t('2027-03-13T15:00:00Z'))).toBe('open');
    expect(cameraPhase(ev, t('2027-03-13T22:00:00Z'))).toBe('closed');
    expect(cameraPhase({}, 0)).toBe('open');
  });
  it('keeps the time a photo was shot, even when it arrives the next day', () => {
    expect(takenAt(ev, t('2027-03-13T20:10:00Z'), t('2027-03-14T08:00:00Z'))).toEqual({ at: '2027-03-13 20:10:00' });
    expect(takenAt(ev, t('2027-03-13T22:05:00Z'), t('2027-03-13T22:06:00Z')).at).toBeTruthy();   // pressed as it closed
    expect(takenAt(ev, t('2027-03-14T01:00:00Z'), t('2027-03-14T01:00:00Z')).error).toBeTruthy();
    expect(takenAt(ev, t('2027-03-13T10:00:00Z'), t('2027-03-13T10:00:00Z')).error).toBeTruthy();
    expect(takenAt({}, 'rubbish', t('2027-03-13T10:00:00Z'))).toEqual({ at: '2027-03-13 10:00:00' });
    expect(takenAt({}, t('2030-01-01T00:00:00Z'), t('2027-03-13T10:00:00Z'))).toEqual({ at: '2027-03-13 10:00:00' });
  });
});
