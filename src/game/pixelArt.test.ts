/**
 * Every pixel grid on the island is well formed: rows the same width, every letter in its palette. Each sprite is
 * built here (on a stand-in canvas, so it runs in Node) and gridToCanvas notes any problem in `artProblems`.
 * A new sprite builder → call it below.
 */
import { beforeAll, describe, expect, it } from 'vitest';

/** a canvas that draws nothing: enough for the builders to run */
function fakeCanvas() {
  const c = {
    width: 0,
    height: 0,
    toDataURL: () => '',
    getContext: () =>
      new Proxy({} as Record<string, unknown>, {
        get: (target, k) => {
          if (k in target) return target[k];
          if (k === 'getImageData' || k === 'createImageData')
            return (...a: number[]) => {
              const [w, h] = k === 'getImageData' ? [a[2] ?? c.width, a[3] ?? c.height] : [a[0] ?? c.width, a[1] ?? c.height];
              return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
            };
          if (k === 'measureText') return () => ({ width: 0 });
          if (k === 'canvas') return c;
          return () => undefined;
        },
        set: (target, k, v) => ((target[k as string] = v), true),
      }),
  };
  return c;
}

beforeAll(() => {
  (globalThis as { document?: unknown }).document = { createElement: () => fakeCanvas() };
});

describe('pixel art', () => {
  it('every grid is rectangular and uses only its palette', async () => {
    const city = await import('../city');
    const s = await import('./sprites');
    const { buildPony } = await import('./ponySprites');
    const { buildMermaid } = await import('./mermaidSprites');
    const { buildSquirrel } = await import('./squirrelSprites');
    const { TOKENS, tokenUrl } = await import('./tokens');
    const { FURS, HATS, LOOK_SCARVES, dress } = await import('./look');
    const { ponies } = await import('../content/ponies');
    const { mermaids } = await import('../content/mermaids');
    const { raceAnimals } = await import('../content/bikeRace');

    city.buildSprites();
    city.buildArrows();
    city.noteCanvases(['#000']);
    const rabbit = city.buildRabbit();
    city.buildBikeRabbit();
    city.buildPerson({ h: '#111', s: '#222', c: '#333', j: '#444', b: '#555' });
    s.buildGull();
    s.buildCrow();
    s.buildChicken();
    s.buildPegasus();
    s.buildMike();
    s.buildLemons();
    s.buildHearts();
    s.buildPelican();
    s.buildHam();
    s.buildRowboat(rabbit);
    for (const a of raceAnimals) s.buildAnimalBike(a.kind, a.jersey);
    for (const p of ponies) buildPony(p.coat, p.mane);
    for (const m of mermaids) buildMermaid(m.hair, m.tail);
    buildSquirrel();
    for (const k of Object.keys(TOKENS)) tokenUrl(k as keyof typeof TOKENS);
    for (let fur = 0; fur < FURS.length; fur++) dress(city.buildRabbit(LOOK_SCARVES[0]), { fur, scarf: 0, hat: 0 });
    // hats are drawn onto the rabbit pixel by pixel (dress), not through gridToCanvas: 'k' is their ink
    const hats = HATS.flatMap((h) => city.gridProblems(h.grid, { k: '', ...h.colors }).map((p) => `${h.name}: ${p}`));

    expect([...city.artProblems, ...hats]).toEqual([]);
  });

  it('a problem is noticed: a short row, a letter not in the palette', async () => {
    const { gridProblems } = await import('../city');
    expect(gridProblems(['k.k', 'kk', 'kzk'], { k: '#000' })).toEqual([
      "row 1 is 2 wide, not 3: 'kk'",
      "row 2: 'z' isn't in the palette (k)",
    ]);
  });
});
