import { describe, expect, it } from 'vitest';
import { HINT_LEAD, HUNTS, endsWords, type Hunt } from '../content/hunts';
import { APART, CLEAR, HUNT_FINDS, around, clashes, clearSpot, daysLeft, foundLines, huntOn, huntOut, progress } from './hunt';
import { lunaRides } from '../content/lunaPark';
import { mergePockets, readPocket, thingId } from './pocket';
import landmarks from '../city/world/landmarksData.json';
import { locations } from '../content/locations';
import { TOKENS } from './tokens';

const hunt: Hunt = {
  id: 'h',
  title: 'T',
  ready: true,
  start: 'look by the cup',
  finds: [
    { id: 'a', thing: 'a spoon', token: 'cone', place: { landmark: 'x' }, found: ['in the sand'], hint: 'now the pool' },
    { id: 'b', thing: 'a hat', token: 'carousel', place: { lat: 47.5, lon: -122.4 }, found: ['on the seal'] },
  ],
  done: ['all done'],
  medal: 'Hat Finder',
  badge: 'medal',
};

describe('a hunt', () => {
  it('is on when ready and within its dates; ?hunt shows the first one anyway', () => {
    const t = Date.parse('2026-12-10T00:00:00Z');
    expect(huntOn([hunt], t)).toBe(hunt);
    expect(huntOn([{ ...hunt, ready: false }], t)).toBeNull();
    expect(huntOn([{ ...hunt, starts: '2026-12-11' }], t)).toBeNull();
    expect(huntOn([{ ...hunt, ends: '2026-12-09' }], t)).toBeNull();
    expect(huntOn([{ ...hunt, ready: false }], t, '?hunt')).toMatchObject({ id: 'h' });
  });

  it('?hunt=<id> shows that hunt, even while another is on', () => {
    const t = Date.parse('2026-12-10T00:00:00Z');
    const next = { ...hunt, id: 'tree', ready: false };
    expect(huntOn([hunt, next], t)?.id).toBe('h');
    expect(huntOn([hunt, next], t, '?hunt=tree')?.id).toBe('tree');
    expect(huntOn([hunt, next], t, '?hunt=nope')).toBeNull();
  });

  it('a bare date starts at midnight in Seattle, not UTC (winter and summer)', () => {
    const jan = { ...hunt, starts: '2027-01-10' };
    expect(huntOn([jan], Date.parse('2027-01-09T23:59:00-08:00'))).toBeNull();
    expect(huntOn([jan], Date.parse('2027-01-10T00:00:00-08:00'))?.id).toBe('h');
    const jul = { ...hunt, ends: '2027-07-10' };
    expect(huntOn([jul], Date.parse('2027-07-09T23:59:00-07:00'))?.id).toBe('h');
    expect(huntOn([jul], Date.parse('2027-07-10T00:00:00-07:00'))).toBeNull();
  });

  it('has been out once ready and started, over or not', () => {
    const t = Date.parse('2027-03-01T00:00:00Z');
    expect(huntOut({ ...hunt, starts: '2027-01-10', ends: '2027-02-01' }, t)).toBe(true);
    expect(huntOut({ ...hunt, starts: '2027-04-01' }, t)).toBe(false);
    expect(huntOut({ ...hunt, ready: false }, t)).toBe(false);
  });

  it('finds hunts whose dates overlap, ignoring ones that are over or not ready', () => {
    const t = Date.parse('2027-01-01T00:00:00Z');
    const a = { ...hunt, id: 'a', starts: '2027-01-10', ends: '2027-02-01' };
    const b = { ...hunt, id: 'b', starts: '2027-01-20', ends: '2027-03-01' };
    const c = { ...hunt, id: 'c', starts: '2027-02-01', ends: '2027-03-01' }; // starts the moment a ends
    const open = { ...hunt, id: 'open' }; // no dates: always on
    expect(clashes([a, c], t)).toEqual([]);
    expect(clashes([a, b], t).map(([x, y]) => x.id + y.id)).toEqual(['ab']);
    expect(clashes([a, { ...b, ready: false }], t)).toEqual([]);
    expect(clashes([{ ...a, ends: '2026-12-01', starts: undefined }, open], t)).toEqual([]);
    expect(clashes([a, open], t).length).toBe(1);
  });

  it('counts the days left once it has an end date', () => {
    const t = Date.parse('2026-12-10T12:00:00Z');
    expect(daysLeft(hunt, t)).toBeNull();
    expect(daysLeft({ ...hunt, ends: '2026-12-20T00:00:00Z' }, t)).toBe(10);
    expect(daysLeft({ ...hunt, ends: '2026-12-11T00:00:00Z' }, t)).toBe(1);
    expect(endsWords(1)).toBe('LAST DAY!');
    expect(endsWords(10)).toBe('ENDS IN 10 DAYS');
  });

  it('runs in order: the next find, and the hint to it', () => {
    expect(progress(hunt, {})).toMatchObject({ next: { id: 'a' }, hint: 'look by the cup', done: false });
    const one = { [thingId('h', 'a')]: 't' };
    expect(progress(hunt, one)).toMatchObject({ next: { id: 'b' }, hint: 'now the pool', done: false });
    expect(progress(hunt, { ...one, [thingId('h', 'b')]: 't' })).toMatchObject({ next: null, done: true });
  });

  it('says what you found, then where next, or that it is over', () => {
    expect(foundLines(hunt, hunt.finds[0]!)).toEqual(['You found a spoon!', 'in the sand', `${HINT_LEAD} now the pool`]);
    expect(foundLines(hunt, hunt.finds[1]!)).toEqual(['You found a hat!', 'on the seal', 'all done']);
  });

  it('every hunt has unique ids, a hint between finds, and something to say', () => {
    for (const h of HUNTS) {
      expect(new Set(h.finds.map((f) => f.id)).size).toBe(h.finds.length);
      h.finds.slice(0, -1).forEach((f) => expect(f.hint, `${h.id}:${f.id}`).toBeTruthy());
      expect(h.done.length).toBeGreaterThan(0);
      for (const f of h.finds) expect(f.id).toMatch(/^[\w-]+$/);
      // a landmark place is one on the map
      for (const f of h.finds) if ('landmark' in f.place) expect(landmarks.map((l) => l.id), `${h.id}:${f.id}`).toContain(f.place.landmark);
      // an art spot it sits beside is one of ours (other plugins' keys: the smoke test places every find)
      for (const f of h.finds) if ('beside' in f.place && f.place.beside.startsWith('place:')) expect(locations.map((l) => `place:${l.id}`)).toContain(f.place.beside);
      for (const f of h.finds) expect(TOKENS).toHaveProperty(f.token);
      expect(TOKENS).toHaveProperty(h.badge);
    }
  });

  it('every place a find sits beside or at is on the island (a missing one would stall the hunt with no glint)', () => {
    const ids: Record<string, string[]> = { place: locations.map((l) => l.id), luna: lunaRides.map((r) => r.id) };
    for (const h of HUNTS)
      for (const f of h.finds) {
        if ('landmark' in f.place) expect(landmarks.map((l) => l.id), `${h.id}:${f.id}`).toContain(f.place.landmark);
        if ('beside' in f.place) {
          const [kind, id] = f.place.beside.split(':');
          expect(ids[kind!], `${h.id}:${f.id}: add the ids for "${kind}:" targets to this test`).toBeDefined();
          expect(ids[kind!], `${h.id}:${f.id}`).toContain(id);
        }
      }
  });

  it('every hunt has the same number of finds, so the pocket always fills its two rows', () => {
    for (const h of HUNTS) expect(h.finds.length, h.id).toBe(HUNT_FINDS);
  });

  it('every hunt has its own badge, since the burrow keeps them side by side', () => {
    expect(new Set(HUNTS.map((h) => h.badge)).size).toBe(HUNTS.length);
  });
});

describe('the pocket', () => {
  it('reads what was saved, leaving out anything odd', () => {
    expect(readPocket('{"h:a":"2026-12-01","bad":"x","h:b":3}')).toEqual({ 'h:a': '2026-12-01' });
    expect(readPocket('nonsense')).toEqual({});
    expect(readPocket(null)).toEqual({});
  });

  it('two pockets merge: everything in either, at its first finding', () => {
    expect(mergePockets({ 'h:a': '2026-12-02' }, { 'h:a': '2026-12-01', 'h:b': '2026-12-03' })).toEqual({ 'h:a': '2026-12-01', 'h:b': '2026-12-03' });
  });
});

describe('where a find goes', () => {
  it('around a point: the point, then a step further out each way; from a distance skips the point', () => {
    expect(around({ x: 0, y: 0 })[0]).toEqual({ x: 0, y: 0 });
    expect(around({ x: 0, y: 0 }, 1.6)[0]).toEqual({ x: 1.6, y: 0 });
    expect(around({ x: 0, y: 0 }, 1.6)).toHaveLength(12);
  });

  it('keeps clear of other things to press {A} on and of the other finds; a crowded corner still gets one', () => {
    const busker = { x: 0, y: 1 };
    const spots = around({ x: 0, y: 0 });
    const p = clearSpot(spots, [busker], [])!;
    expect(Math.hypot(p.x - busker.x, p.y - busker.y)).toBeGreaterThanOrEqual(CLEAR);
    const lastFind = { x: 1.6, y: 0 };
    const q = clearSpot(spots, [busker], [lastFind])!;
    expect(Math.hypot(q.x - lastFind.x, q.y - lastFind.y)).toBeGreaterThanOrEqual(APART);
    expect(clearSpot([{ x: 0, y: 0 }], [{ x: 0, y: 0 }], [])).toEqual({ x: 0, y: 0 });
    expect(clearSpot([], [], [])).toBeNull();
    // walkable ground found from inside a building can be the next street over: never that far from home
    expect(clearSpot([{ x: 9, y: 0 }, { x: 0, y: 3 }], [], [], { x: 0, y: 0 })).toEqual({ x: 0, y: 3 });
  });
});
