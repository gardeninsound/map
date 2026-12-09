import { describe, expect, it } from 'vitest';
import { builtWishes, lookForBuilt, type MyWish } from './myWishes';
import type { StoryIndex } from '../story/model';

const shot = (query: string, lat: number | null = null, lon: number | null = null) => ({ query, lat, lon, label: null, before: null, after: null, moving: null });
const change = (pr: number, shots: ReturnType<typeof shot>[]) =>
  ({ pr, sha: `sha${pr}`, title: '', url: '', merged_at: '', dir: '', ideas: [], story: { askedVsMade: null, mike: null, note: null }, authors: [], files: 0, additions: 0, deletions: 0, areas: [], tags: [], shots, census: null }) as unknown as StoryIndex['changes'][number];
const wish = (issue: number, state: string, pr: number | null) => ({ issue, url: '', asked_at: '', text: '', name: null, street: null, state, answered_by: pr ? [{ pr, sha: `sha${pr}`, merged_at: '' }] : [] });

const log = {
  wishes: [wish(12, 'closed:completed', 65), wish(30, 'closed:completed', 70), wish(40, 'open', null), wish(41, 'closed:not_planned', null), wish(50, 'closed:completed', null)],
  changes: [change(65, [shot('at=47.53,-122.36', 47.53, -122.36)]), change(70, [shot('open=ham')])],
};
const mine = (...issues: number[]): MyWish[] => issues.map((issue) => ({ issue, text: `wish ${issue}`, at: '' }));

describe('my wishes', () => {
  it('finds the built ones, with where to go and see them', () => {
    expect(builtWishes(mine(12, 30, 40, 41, 50), log)).toEqual([
      { issue: 12, text: 'wish 12', at: { lat: 47.53, lon: -122.36 }, open: null, story: 'pr-65' },
      { issue: 30, text: 'wish 30', at: null, open: 'ham', story: 'pr-70' },
      { issue: 50, text: 'wish 50', at: null, open: null, story: null },
    ]);
  });

  it('says each one once', () => {
    expect(builtWishes([{ ...mine(12)[0]!, heard: true }], log)).toEqual([]);
  });

  it('only looks with a wish not heard about yet, and never from a script unless ?src=', () => {
    expect(lookForBuilt(mine(12), '', false)).toBe(true);
    expect(lookForBuilt([], '', false)).toBe(false);
    expect(lookForBuilt([{ ...mine(12)[0]!, heard: true }], '', false)).toBe(false);
    expect(lookForBuilt(mine(12), '', true)).toBe(false);
    expect(lookForBuilt(mine(12), '?src=/__story/', true)).toBe(true);
  });
});
