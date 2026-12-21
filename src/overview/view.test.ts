import { fitView, keepIn, MAX_ZOOM, readLink, writeLink, zoomAt } from './view';

const map = { w: 7000, h: 12000 }, screen = { w: 1000, h: 800 };

describe('the overview camera', () => {
  it('fits the whole island', () => {
    const v = fitView(map, screen);
    expect(map.h * v.z).toBeLessThanOrEqual(screen.h);
    expect(map.w * v.z).toBeLessThanOrEqual(screen.w);
  });

  it('fits it below a phone\'s buttons', () => {
    const v = fitView(map, { w: 360, h: 640 }, 116);
    expect((0 - v.y) * v.z + 320).toBeGreaterThanOrEqual(116);
    expect((map.h - v.y) * v.z + 320).toBeLessThanOrEqual(640);
  });

  it('zooms about the pointer: what is under it stays there', () => {
    const v = { x: 3000, y: 5000, z: 0.5 }, p = { x: 900, y: 100 };
    const under = (w: typeof v) => [w.x + (p.x - 500) / w.z, w.y + (p.y - 400) / w.z];
    const after = under(zoomAt(v, 2, p, map, screen));
    under(v).forEach((n, i) => expect(after[i]).toBeCloseTo(n));
  });

  it('stays on the map and within its zoom', () => {
    expect(keepIn({ x: -50, y: 99999, z: 99 }, map, screen)).toEqual({ x: 0, y: 12000, z: MAX_ZOOM });
    expect(keepIn({ x: 0, y: 0, z: 0 }, map, screen).z).toBeGreaterThan(0);
  });
});

describe('the overview link', () => {
  it('comes back as it went out', () => {
    const link = { at: { lat: 47.5612, lon: -122.3868, z: 0.5 }, spot: 'cup', off: ['streets', 'names'] as ('streets' | 'names')[] };
    expect(readLink(writeLink(link))).toEqual(link);
    expect(writeLink({ off: [] })).toBe('');
  });

  it('shrugs off nonsense', () => {
    expect(readLink('?at=here&z=big&off=everything')).toEqual({ off: [] });
    expect(readLink('?at=,')).toEqual({ off: [] });
    expect(readLink('?at=47,-122&z=-3').at?.z).toBe(0.5);
  });
});
