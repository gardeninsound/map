import { describe, expect, it } from 'vitest';
import { comingUp, LIMITS, normalizeBoard, onNow, publicNotices, SOON_MS, type Notice } from './board';

const good = { id: 'low-tide', title: '  Low tide   at Alki ', body: 'Bring something yellow.', where: { label: 'Alki', lat: 47.5793, lon: -122.4093 }, starts: '2026-12-20T18:00:00Z', ends: '2026-12-20T20:00:00Z' };

describe('normalizeBoard', () => {
  it('keeps a good notice, tidied', () => {
    const r = normalizeBoard({ notices: [good] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.notices[0]).toMatchObject({ id: 'low-tide', title: 'Low tide at Alki', where: { label: 'Alki' }, starts: '2026-12-20T18:00:00.000Z' });
  });

  it('allows no place, and sorts by start', () => {
    const r = normalizeBoard({ notices: [good, { ...good, id: 'early', where: null, starts: '2026-12-01T00:00:00Z' }] });
    expect(r.ok && r.notices.map((n) => n.id)).toEqual(['early', 'low-tide']);
  });

  it('says what is wrong', () => {
    const why = (n: object) => {
      const r = normalizeBoard({ notices: [n] });
      return r.ok ? null : r.why;
    };
    expect(why({ ...good, title: ' ' })).toMatch(/headline/);
    expect(why({ ...good, id: 'Not OK!' })).toMatch(/id/);
    expect(why({ ...good, ends: good.starts })).toMatch(/ends before/);
    expect(why({ ...good, starts: 'tuesday' })).toMatch(/start and an end/);
    expect(why({ ...good, where: { lat: 40.7, lon: -74 } })).toMatch(/West Seattle/);
    expect(normalizeBoard({ notices: [good, good] }).ok).toBe(false); // two with one id
    expect(normalizeBoard({ notices: Array.from({ length: LIMITS.notices + 1 }, (_, i) => ({ ...good, id: `n${i}` })) }).ok).toBe(false);
    expect(normalizeBoard('nope').ok).toBe(false);
  });

  it('cuts long words to size', () => {
    const r = normalizeBoard({ notices: [{ ...good, title: 'x'.repeat(500), body: 'y'.repeat(500) }] });
    expect(r.ok && [r.notices[0]!.title.length, r.notices[0]!.body.length]).toEqual([LIMITS.title, LIMITS.body]);
  });
});

describe('what shows when', () => {
  const at = (iso: string) => Date.parse(iso);
  const n = (id: string, starts: string, ends: string): Notice => ({ id, title: id, body: '', where: null, starts, ends });
  const list = [n('now', '2026-12-01T00:00:00Z', '2026-12-31T00:00:00Z'), n('soon', '2026-12-12T00:00:00Z', '2026-12-13T00:00:00Z'), n('later', '2027-02-01T00:00:00Z', '2027-02-02T00:00:00Z'), n('over', '2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z')];
  const now = at('2026-12-08T12:00:00Z');

  it('on now: started and not over', () => {
    expect(onNow(list, now).map((x) => x.id)).toEqual(['now']);
    expect(onNow(list, at('2026-12-31T00:00:00Z')).map((x) => x.id)).toEqual([]); // ends is exclusive
  });

  it('coming up: starting within a week', () => {
    expect(comingUp(list, now).map((x) => x.id)).toEqual(['soon']);
    expect(comingUp(list, at('2027-02-01T00:00:00Z') - SOON_MS).map((x) => x.id)).toEqual(['later']);
  });

  it('the public copy leaves out what is over', () => {
    expect(publicNotices(list, now).map((x) => x.id)).toEqual(['now', 'soon', 'later']);
  });
});
