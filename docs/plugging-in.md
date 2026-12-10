# Building for Bear Island: the spec for an outside AI

Give this whole file to another AI (ChatGPT, Gemini, a coding agent…) along with the idea, and it
has what it needs to build something that drops straight into the map. Three sizes of thing fit:

| Size | What it is | Example | Files it adds |
|---|---|---|---|
| **A. Words only** | lines for something that already exists | a new neighbor's line, a crow stop, a busker song | one file in `src/content/` (see the recipes in `scripts/ai/recipes/`) |
| **B. A thing on the map** | a character, a sign, a creature, a building's extra | the ponies, the mermaids, the tide sign | 3–5 files, plus one line in the plugin list |
| **C. A screen of its own** | a game or a view that fills the screen | Cone Catch, a Duck Arcade cabinet, the viewfinder | a component, plus a few lines to open it |

## Paste this to the other AI first

> You're writing code for **Bear Island**, a lo-fi SNES-style pixel map of West Seattle
> (TypeScript, React, Vite; three.js for 3D scenes). A rabbit walks the real streets; things on
> the map are **plugins**, and pressing **{A}** on one returns an **Action** (data) that the app
> shows. Follow the spec below exactly: use only the APIs it names, put files only where it says,
> keep all words in `src/content/`, and write a unit test for any rules. Don't edit `src/city/`,
> `App.tsx`, `relay/`, `wish/`, `.github/` or `scripts/city/`, and never hand-edit
> `src/city/world/worldData.json`. Give back complete files with their paths, plus the one line to
> add to `src/game/plugins/index.ts`.

---

## The world

- **Tiles.** The map is a grid of tiles, **16 px a tile, 12 m a tile**. Positions are in tiles
  (fractions fine): **x grows east, y grows south**. `world.project(lat, lon)` turns a real place
  into tiles, and that's how everything is placed: by real latitude and longitude, kept in its
  content file.
- **Ground.** `world.isWalkable(x, y)` is true on streets, sidewalks, paths and lots; the rabbit
  only walks there. `world.tileAt(tx, ty)` gives the tile kind (`Tile.Water`, `Tile.Beach`,
  `Tile.Park` (trees), `Tile.Lawn`, `Tile.Road`, `Tile.House`, `Tile.Landmark`…, from `src/city`).
  `world.streetAt(x, y)` is the street's name. `game.besideRoad(p)` is a spot beside the nearest
  street, in reach of the walk (use it for signs and characters that stand still).
  `world.nearestWalkable(x, y)` snaps to the street.
- **Changing the ground** (a pier, a solid ring, cleared trees) only through `src/city`'s helpers,
  in `attach`: `walkway(world, 'Street sign name', cells)` makes cells walkable under a name;
  `solid(world, cells, { only?: Tile.Park })` makes them solid; `cellsIn(x, y, w, h)` gives a
  rectangle; `oncePerWorld(world, 'key', () => …)` runs it once per map. A brand-new real place
  that OpenStreetMap lacks is a "site" for Jim (`scripts/city/sites/`), not plugin work.
- **Time and chance.** Use `now()` / `today()` for the time and `dice('my-thing')` for randomness,
  both from `src/city`, never `Date.now()` or `Math.random()` directly: `?time=` and `?seed=` pin
  them, so screenshots and tests repeat. Something everyone should see the same way (a show, a
  song) runs off `now()` alone, like the chicken boxing and the busker.

## B. A thing on the map: a plugin

A plugin is a class implementing `CityPlugin` (all optional) and, if {A} does anything, `Actor`:

```ts
interface CityPlugin {
  attach?(game: CityGame): void;            // once: find your spot, change the ground
  update?(dt: number, game: CityGame): void; // every frame (seconds); game.player.pos, game.paused, game.quiet
  draw?(d: DrawContext, game: CityGame): void;
  targets?(game: CityGame): Target[];        // what {A} can be pressed on
}
interface Target { key: string; kind: string; x: number; y: number;
  label: { name: string; where?: string; verb: string }; data?: unknown }
interface Actor { act(target: Target): Action | null }   // null: not one of mine
```

**Drawing.** In `draw`, convert with `const s = d.toScreen(pos)`, skip if `!d.onScreen(s, margin)`,
and push a depth-sorted call: `d.push({ y: pos.y, draw: () => ctx.drawImage(img, s.x - 8, s.y - 15) })`.
Bigger `y` draws on top, so a thing's feet are its `y`; use `y: Infinity` for things in the air or
on the HUD. `d.time` is seconds, for animation.

**Pixel art rules.** Native pixels on a 16 px grid, no smoothing, no images scaled by fractions.
Sprites are ASCII grids turned into canvases:

```ts
import { gridToCanvas, INK } from '../../city';
const GRID = ['....kk....', '...kwwk...', /* …every row the same width */];
const img = gridToCanvas(GRID, { k: INK, w: '#ffffff' /* one char per colour */ }); // gridToCanvas(g, colors, true) mirrors it
```

Outline in `INK`, two frames for a walk or flap, a small shadow under the feet (`groundShadow(ctx, x, y, width)`, then
`drawStanding(ctx, img, x, y)` for the sprite, both from `src/city`). Every grid's rows are the same width and every
letter is in its palette: `src/game/pixelArt.test.ts` builds every sprite and checks (add your builder to it). A walking character is about 16×16 px (the rabbit), a big one 20–24 px. Text on
the map uses the 3×5 pixel font: `drawSpeech(ctx, x, y, 'TEXT', INK)` for a speech bubble,
`drawTiny` / `tinyWidth` for a label (letters, digits, space, `! ? : . -`), from `src/game/tinyFont.ts`.
Dialog boxes and big text are the app's job (Press Start 2P).

**What {A} does is data** (`src/game/actions.ts`); return one of these from `act()`:

```ts
talk(speaker, lines, { portrait?, choices?: [{ label, next: Action }], then? })  // a dialog
{ kind: 'ride', ride: 'figure8' | 'whirl' }
{ kind: 'minigame', game: 'cone-catch', then?: (result) => Action }
{ kind: 'view', view: 'downtown' }
{ kind: 'close' }                                     // or `close`
{ kind: 'do', run() { /* a side effect on the map */ }, then?: Action }
```

`talk` and `close` come from `src/game/actions.ts`. A portrait is a data URL (`img.toDataURL()`;
wrap it in try/catch so tests without a canvas still pass). Never open a screen from `do`.

**Register it**: one line in `createIsland` in `src/game/plugins/index.ts` (`myThing: new MyThing(),`,
in draw order; after anything whose ground it uses). Its id becomes `?open=myThing` and
`window.__myThing` in dev.

**A complete small example**, a heron that stands on a beach and talks:

```ts
// src/content/heron.ts — the words, Mike's to rewrite
export const HERON = { name: 'Gerald the heron', at: { lat: 47.5797, lon: -122.4082 },
  lines: ['…', '(Gerald does not look at you. Gerald is fishing.)'] };

// src/game/plugins/heron.ts
import { drawStanding, gridToCanvas, groundShadow, INK, type CityGame, type CityPlugin, type DrawContext, type Target, type Vec } from '../../city';
import { HERON } from '../../content/heron';
import { talk, type Action, type Actor } from '../actions';

const GRID = ['....kk..', '...kgwk.', '...kgk..', '..kggk..', '.kgggk..', '..kkk...', '...k.k..', '...k.k..'];
export class Heron implements CityPlugin, Actor {
  at: Vec = { x: 0, y: 0 };
  private img: HTMLCanvasElement | null = null;
  attach(game: CityGame) { this.at = game.besideRoad(game.world.project(HERON.at.lat, HERON.at.lon)); }
  targets(): Target[] {
    return [{ key: 'heron', kind: 'heron', x: this.at.x, y: this.at.y, label: { name: HERON.name, verb: 'say hi' } }];
  }
  act(t: Target): Action | null { return t.kind === 'heron' ? talk(HERON.name, HERON.lines) : null; }
  draw(d: DrawContext) {
    const s = d.toScreen(this.at);
    if (!d.onScreen(s, 16)) return;
    const img = (this.img ??= gridToCanvas(GRID, { k: INK, g: '#8a96a8', w: '#f3efe4' }));
    d.push({ y: this.at.y, draw: () => { groundShadow(d.ctx, s.x, s.y, 6); drawStanding(d.ctx, img, Math.round(s.x), Math.round(s.y)); } });
  }
}
// src/game/plugins/index.ts, in createIsland:   heron: new Heron(),
```

## Words

All words live in `src/content/<name>.ts` as data: names, lines, signs, choices. They're drafts
for Mike, who rewrites them. In copy, never write "press A" (A is a walking key): write `{A}` and
`{B}`, which become SPACE / ESC on keyboards and A / B on touch.

## Rules and tests

Anything with rules (how something moves, a schedule, scoring, what's in season) goes in a pure
module `src/game/<name>.ts` with no drawing and no DOM, tested in `src/game/<name>.test.ts`
(Vitest: `describe`, `it`, `expect`). Test the plugin's conversation by walking it:
`pick(plugin.act(target), 'Yes please')` follows a choice. If it stands somewhere real, test that
it's in reach of a walkable street (`createWorld()` from `src/city` loads the real map in tests).

## C. A screen of its own

- **A mini game or an arcade cabinet**: a React component, `export default function MyGame({ onExit }: { onExit(result: { score: number; best: number }): void })`.
  Use `useCabinet({ onExit, result, onA })` ({A} → `onA`, {B} leaves) and `<BackButton onClick={leave} />` from
  `src/experiences/cabinet.tsx`; best scores via `storedNumber(KEY)` / `store(KEY, n)` from `src/city`.
  Draw on a small native canvas (Cone Catch is 160×144) scaled up by whole numbers with `image-rendering: pixelated`.
  For the Duck Arcade: add `{ id, title, blurb, colors: { body, screen, trim }, ready: true }` to
  `arcadeGames` in `src/content/duckArcade.ts` and one line in `src/experiences/arcade/games.ts`;
  the smoke test plays it automatically.
- **3D**: a scene class extends `PixelScene` (`src/experiences/pixelScene.ts`), which handles the
  renderer, the pixel look, resizing, dragging and cleanup; low-poly, flat-shaded, `MeshLambertMaterial`.
- **A new kind of screen** (not a dialog, ride, mini game or view): that's a change for Jim. Say
  so, and describe the new `Action` it needs, rather than editing `App.tsx`.

## Sound, motion, touch

- Sounds are tiny synth blips: `tone(freq, seconds, 'square' | 'triangle' | 'sine' | 'sawtooth', volume ≈ 0.02–0.06, slide)`
  from `src/city`, named in `src/ui/sounds.ts`. They respect mute by themselves; on the map, stay
  quiet when `game.quiet` is true. No voices or recordings without Mike's say.
- Honor `prefers-reduced-motion` (skip shakes and spins; show it still).
- Everything must work by touch too, on a 360 px wide screen: {A}/{B} are on-screen buttons, drags work with pointer
  events, buttons are at least 44 px tall on touch, and no help text names keys on a touch screen (`isTouch()`).

## Files and sizes

Most visitors are on a phone, on a cellular connection, so keep everything small and load it only when it's needed.

- New images go in `public/` as PNG (pixel art, few colours) or AVIF/WebP (photos), **made at the size they're
  drawn**: a map sprite is a few KB. Over 300 KB fails `src/content/weight.test.ts`. Keep a big original in
  `data/source/` and bake the small one with a script (see `scripts/make-seal.mjs`).
- Audio as MP3, video as MP4, **no file over 2 MB**, and only inside the screen that plays them.
- A plugin fetches its art the first time its spot comes near the screen (see `src/game/plugins/seal.ts`), never at
  start: the smoke test fails if more than 400 KB of images load before you're standing on the map.
- Don't import big JSON into code the map loads at start; put it in `public/` and fetch it when needed.
- Anything the code points at must be committed (`src/content/published.test.ts` checks).

## Done means

1. `npm test` and `npm run build` pass, and `npm run smoke` for anything you can see or hear.
2. It works at `npm run dev` (http://localhost:5173/), reached by walking, and by `?open=<id>`.
3. One line about it in `src/game/CLAUDE.md` (or the area's CLAUDE.md): what it is, its files.
4. Handed back as a branch / pull request whose description has a `## Story` section
   (`Idea:` the wish, `Where:` a `?at=…` or `?open=…` link, `Asked vs made:` anything changed
   from the ask), or as the complete files with their paths for Mike or Jim to drop in.
