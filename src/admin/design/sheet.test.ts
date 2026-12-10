import { describe, expect, it } from 'vitest';
import { canvasesIn, installations, playables, SCENE_KINDS, shotPath, spotShot, tokenUses } from './sheet';
import { arcadeGames } from '../../content/duckArcade';
import { experiences } from '../../experiences/registry';
import { locations } from '../../content/locations';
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

  it('says what every kind of scene is', () => {
    expect(Object.keys(SCENE_KINDS).sort()).toEqual(Object.keys(experiences).sort());
  });

  it("lists every one of Mike's pieces with its photos, scene and hunts", () => {
    const all = installations();
    expect(all.map((i) => i.loc.id)).toEqual(locations.map((l) => l.id));
    const cup = all.find((i) => i.loc.id === 'cup')!;
    expect(cup.open).toBe(true);
    expect(cup.scene).toBe(SCENE_KINDS['cup-paint']);
    expect(cup.hunts.length).toBeGreaterThan(0);
    expect(all.some((i) => !i.open && i.scene === null)).toBe(true);
  });

  it('works out the photos from the manifest', () => {
    const loc = { ...locations[0]!, set: 'x', experience: undefined };
    const [i] = installations([loc], {
      x: [
        { id: 'v', kind: 'video', w: 1, h: 1, date: '2024-05-01', color: '#000' },
        { id: 'a', kind: 'image', w: 1, h: 1, date: '2023-01-02', color: '#000' },
      ],
    });
    expect(i).toMatchObject({ open: false, scene: null, stills: 1, videos: 1, from: '2023-01-02', to: '2024-05-01' });
    expect(i!.cover!.id).toBe('a');
    expect(installations([loc], {})[0]!.cover).toBeNull();
    expect(i!.sharesWith).toEqual([]);
    const twin = { ...loc, id: 'twin', name: 'Twin' };
    expect(installations([loc, twin], {})[0]!.sharesWith).toEqual(['Twin']);
  });

  it('lists every game and ride, with a link into the ready ones', () => {
    const all = playables({});
    for (const g of arcadeGames) expect(all.find((p) => p.id === g.id)).toBeTruthy();
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    for (const p of all) expect(p.open === null).toBe(!p.ready);
    expect(all.find((p) => p.id === 'duck-scroller')!.files).toContain('duck-scroller/pineapple.webp');
    expect(all.find((p) => p.id === 'duck-on-the-moon')!.files.some((f) => f.endsWith('.mp3'))).toBe(true);
    expect(all.every((p) => p.shot === null)).toBe(true);
  });

  it('shows a still for the ones the script took', () => {
    const all = playables({ whirl: '2026-12-10', 'bread-toss': '2026-12-10' });
    expect(all.find((p) => p.id === 'whirl')!.shot).toBe(shotPath('whirl'));
    // a cabinet that isn't wired up has nothing to show
    expect(all.find((p) => p.id === 'bread-toss')!.shot).toBeNull();
  });

  it("shows an open spot's scene beside its photo once the script took it", () => {
    const taken = { [spotShot('cup')]: '2026-12-10', [spotShot('admiral')]: '2026-12-10' };
    const all = installations(undefined, undefined, taken);
    expect(all.find((i) => i.loc.id === 'cup')!.shot).toBe(shotPath('spot-cup'));
    // no scene, nothing to show, whatever the file says
    expect(all.find((i) => i.loc.id === 'admiral')!.shot).toBeNull();
    expect(installations(undefined, undefined, {}).every((i) => i.shot === null)).toBe(true);
  });
});
