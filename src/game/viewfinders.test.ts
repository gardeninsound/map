import { createWorld, markerSpot, type CityGame } from '../city';
import { viewfinderAsk } from '../content/viewfinders';
import { pick } from './actions';
import { Viewfinders } from './plugins/viewfinders';

describe('the Alki viewfinders', () => {
  const world = createWorld();
  const vf = new Viewfinders();
  vf.attach({ world, besideRoad: (p: { x: number; y: number }) => markerSpot(world, p) } as unknown as CityGame);

  it('are three, spread along the promenade, each where you can walk up to it', () => {
    expect(vf.placed).toHaveLength(3);
    for (const p of vf.placed) {
      let near = false;
      for (let dy = -1.5; dy <= 1.5; dy += 0.5) for (let dx = -1.5; dx <= 1.5; dx += 0.5) near ||= world.isWalkable(p.at.x + dx, p.at.y + dy);
      expect(near, p.v.id).toBe(true);
    }
    const xs = vf.placed.map((p) => p.at.x).sort((a, b) => a - b);
    expect(xs[1]! - xs[0]!).toBeGreaterThan(20);
    expect(xs[2]! - xs[1]!).toBeGreaterThan(20);
  });

  it('take a quarter: Duwamish Head shows downtown, the others say what you see', () => {
    for (const t of vf.targets()) {
      const look = pick(vf.act(t), viewfinderAsk.yes);
      if (t.key === 'viewfinder:downtown') expect(look).toEqual({ kind: 'view', view: 'downtown' });
      else expect(look.kind === 'talk' && look.lines.length).toBeGreaterThan(1);
      expect(pick(vf.act(t), viewfinderAsk.no)).toEqual({ kind: 'close' });
    }
  });
});
