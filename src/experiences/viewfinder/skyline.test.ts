import { clampPan, LANDMARKS, PANO_W, skyAt } from './skyline';

describe('downtown from Duwamish Head', () => {
  it('runs north to south, left to right, as you see it from the Head', () => {
    const order = LANDMARKS.map((l) => l.name);
    const before = (a: string, b: string) => expect(order.indexOf(a)).toBeLessThan(order.indexOf(b));
    before('Magnolia', 'Space Needle');
    before('Space Needle', 'Great Wheel');
    before('Great Wheel', 'Columbia Center');
    before('Columbia Center', 'Smith Tower');
    before('Smith Tower', 'Lumen Field');
    before('Lumen Field', 'T-Mobile Park');
    before('T-Mobile Park', 'Mount Rainier');
    const xs = LANDMARKS.map((l) => l.x);
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    for (const x of xs) expect(x > 0 && x < PANO_W).toBe(true);
  });

  it('pans only along the panorama', () => {
    expect(clampPan(-50, 300)).toBe(0);
    expect(clampPan(5000, 300)).toBe(PANO_W - 300);
    expect(clampPan(400, 300)).toBe(400);
  });

  it('shows day, dusk or the city lit up at night by the hour', () => {
    expect(skyAt(12)).toBe('day');
    expect(skyAt(18)).toBe('dusk');
    expect(skyAt(22)).toBe('night');
    expect(skyAt(3)).toBe('night');
  });
});
