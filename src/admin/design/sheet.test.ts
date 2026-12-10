import { describe, expect, it } from 'vitest';
import { canvasesIn, tokenUses } from './sheet';
import { TOKENS } from '../../game/tokens';

describe('the design sheet', () => {
  it('lists every token with where it is used', () => {
    const t = tokenUses();
    expect(t.map((x) => x.key)).toEqual(Object.keys(TOKENS));
    expect(t.find((x) => x.key === 'medal')!.uses).toContain('Up the Spine: the medal, Honorary Islander');
    expect(t.find((x) => x.key === 'catFace')!.uses).toEqual(['badge: Cat Person']);
  });

  it('finds the frames in whatever shape a sprite builder returns', () => {
    type C = { c: number };
    const is = (v: unknown): v is C => typeof v === 'object' && v !== null && 'c' in v;
    const f = (c: number): C => ({ c });
    expect(canvasesIn(f(1), is)).toEqual([f(1)]);
    expect(canvasesIn({ down: [f(1), f(2)], up: [f(3)], speed: 2 }, is)).toEqual([f(1), f(2), f(3)]);
    expect(canvasesIn([[f(1)], [f(2), f(3)]], is, 2)).toEqual([f(1), f(2)]);
    expect(canvasesIn('nope', is)).toEqual([]);
  });
});
