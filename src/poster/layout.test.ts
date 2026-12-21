import { createWorld } from '../city/world/world';
import { locations } from '../content/locations';
import { POSTER } from './config';
import { fit, overlaps, spread, straightest, streetNames, wrap } from './layout';

const box = (x: number, y: number) => ({ x, y, w: 10, h: 10 });

describe('the poster layout', () => {
  it('spreads lemons on the same spot apart, and leaves a lone one be', () => {
    const out = spread([box(50, 50), box(50, 50), box(52, 51), box(90, 90)], { w: 100, h: 100 }, 2);
    for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++) expect(overlaps(out[i], out[j])).toBe(false);
    expect(out[3]).toEqual(box(90, 90));
  });

  it('keeps lemons off the exact spots, which stay put', () => {
    const pin = { x: 50, y: 50, w: 4, h: 4 };
    const [b] = spread([box(52, 47)], { w: 100, h: 100 }, 2, [pin]);
    expect(overlaps(b, pin)).toBe(false);
  });

  it('keeps lemons on the map', () => {
    expect(spread([box(0, 0)], { w: 100, h: 100 })[0]).toEqual(box(5, 5));
  });

  it('nudges a label off a taken place, never off the map, or drops it', () => {
    const area = { w: 100, h: 100 };
    expect(fit([box(50, 6)], [box(50, 6)], area)[0]).toEqual(box(50, 27));
    expect(fit([box(50, 50)], [box(50, 50)], area)[0]).toEqual(box(50, 29));
    expect(fit([box(50, 50)], [{ x: 50, y: 50, w: 500, h: 500 }], area)[0]).toBeNull();
  });

  it('wraps names, a semicolon always starting a new line', () => {
    expect(wrap('Chief Sealth International', 12)).toEqual(['Chief Sealth', 'International']);
    expect(wrap('One;Two', 12)).toEqual(['One', 'Two']);
  });

  it('finds the straight part of a bent line', () => {
    expect(straightest([[0, 0], [5, 0], [20, 0], [20, 4]])).toEqual([[0, 0], [20, 0]]);
  });

  it('names a street once per stretch, right way up', () => {
    const line = (y: number) => ({ w: 2, p: [[40, y], [0, y]] as [number, number][] });
    const names = streetNames([line(0), line(5)], () => 'SW Hill St', 50);
    expect(names).toHaveLength(1);
    expect(names[0].angle).toBeCloseTo(0);
    expect(streetNames([{ w: 2, p: [[0, 0], [3, 0]] }], () => 'SW Hill St', 50)).toEqual([]);
  });

  it('fits every real art spot: no lemon over another, or over any exact spot', () => {
    const world = createWorld();
    const pins = locations.map((l) => world.project(l.lat, l.lon)).map((p) => ({ x: p.x * 16, y: p.y * 16, w: 24, h: 24 }));
    const w = 24 * POSTER.lemonScale, h = 20 * POSTER.lemonScale;
    const out = spread(pins.map((p) => ({ x: p.x, y: p.y - h * 0.8, w, h })), { w: world.w * 16, h: world.h * 16 }, 16, pins);
    out.forEach((b, i) => [...out.slice(0, i), ...pins].forEach((o) => expect(overlaps(b, o)).toBe(false)));
  });

  it('names the real main streets', () => {
    const world = createWorld();
    const names = new Set(streetNames(world.roadLines, (x, y) => world.streetAt(x, y), 110).map((s) => s.name));
    for (const n of ['California Ave SW', 'SW Alaska St', '35th Ave SW', 'Delridge Way SW']) expect(names).toContain(n);
  });
});
