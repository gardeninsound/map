# src/experiences — the scenes

One scene per spot, lazy-loaded via `registry.ts`, wrapped in
`SceneBoundary` (a crash drops back to the map). A location with no `experience` shows Mike's
"coming soon" lines. Scenes get `{ location, onExit }`; their words live in `src/content/`.

- `WallTurns` — gas-station wall photo flipbook with a paint-roller wipe.
- `sceneParts.tsx` — the pieces the photo scenes share (SceneBar, Quip, StatChips, Filmstrip, Timeline, SpeedButtons), also shown on /admin/design/.
- `PowerBoxLapse` — the Power Box on Fauntleroy as a time-lapse: every front-on photo straightened onto one frame (the box face's
  corners per photo in `src/content/powerBox.ts`, warped by `npm run power-box` → `public/power-box/`), stacked and flipped at
  SLOW/FAST/BLUR; {A} plays, ← → step, Home / End first / newest, ↑ ↓ speed, drag the timeline. Rules pure + tested in `boxLapse.ts`; words in `powerBox.ts`.
- `cup/` — **three.js**: the Lulu mug in 3D (`CupScene`), rendered at 1/3 res for the pixel look.
  You paint the next version over the current one (`CupPainter`: base + next-through-mask canvas
  → CanvasTexture). Versions are data in `src/content/cupVersions.ts`, reconstructed from the
  photos (the photos themselves aren't shown).
- `park/` — **three.js, first person**: the Seven+ Stories lot at 4731 40th Ave SW (`ParkScene`).
  Arrows/WASD walk & turn, drag to look; face a sign within ~3 m and press A for the full
  photo + Mike's line. Signs (photo crop, posts, position, facing, words) are data in
  `src/content/puppyPark.ts`; a sign whose photo isn't deployed shows its dominant colour.
- `minigames/ConeCatch.tsx` — the chicken's mini game (rules + the App's `minigame` overlay:
  `src/game/CLAUDE.md`).
- `luna/FigureEight.tsx` — the ride from Luna Park's Figure Eight sign (the park itself:
  `src/game/CLAUDE.md`).
- `luna/LunaRide.tsx` — the screen both rides share: title bar with LEAVE, the hint, and at the end ride again ({A}, or a RIDE
  AGAIN button on touch); words in `lunaRideWords` (`src/content/lunaPark.ts`). Both scenes set `portraitFov` so a phone held upright still sees the sides.
- `luna/GiantWhirl.tsx` — riding the Giant Whirl (idea box #41): its sign offers a whirl (App's `ride` overlay, `ride: 'whirl'`);
  a first-person circle swing at dusk (`GiantWhirlScene.ts`), spin-up / swing-out / wind-down pure + tested in `luna/whirl.ts`.
- `viewfinder/Viewfinder.tsx` — through the Duwamish Head viewfinder (App's `view` overlay, `?open=view:downtown`): downtown across
  Elliott Bay as a 1280×200 pixel panorama (`skyline.ts`: Magnolia, Queen Anne and the Needle, the Great Wheel, the towers, Smith Tower,
  the stadiums, the port cranes, Rainier; day, dusk or lit at night by the game clock) seen through two round lenses; ← → or drag to
  pan; a quarter buys `VIEW_SECONDS`, then the shutter clicks shut and {A} drops in another. Layout + pan pure + tested.

**A new three.js scene** extends `PixelScene` (`src/experiences/pixelScene.ts`): it makes the renderer (1/3 size and scaled up
for the pixel look, or `smooth`), fits it on resize, runs the loop (`frame(dt, time)`; the base renders), tracks drags
(`this.drag({ onDrag, onEnd })`), widens the view on a phone held upright if asked (`portraitFov`, `fitFov`, tested), keeps listeners (`this.listen`) and frees everything on `dispose()` (`teardown()` for extras).
Every scene uses it (arcade, Duck on the Moon, cup, park, both rides); the rides' drag-to-glance is `Glance`.

## Duck Arcade (`arcade/`)

In Junction 47's storefront slot, `render/facades.ts`: `src/game/plugins/arcadeDoor.ts`
puts the door target on its California side; App opens `src/experiences/arcade/DuckArcade.tsx`, a
three.js first-person room (`ArcadeScene.ts`) with a cabinet per game. The shell: cabinets are data
in `src/content/duckArcade.ts` (`ready` ones launch), `arcade/games.ts` maps id → lazy component
taking `{ onExit(result) }` (same as Cone Catch). New duck game: component + one line there + `ready: true`.
Duck Scroller and Rabbit Zapper are plain-script kits in `public/` (`duck-scroller.js`, `rabbit-zapper.js`
+ their asset folders) that a thin wrapper component loads and mounts; the kits handle their own keys.
On touch, Duck Scroller's kit buttons become big pads (styles.css, "Duck Scroller on touch screens") and holding a finger on
either half of the picture walks that way (`walkByTouch`, `DuckScroller.tsx`). Its sheets are lossy WebP and its music an MP3
inside `duck-scroller-audio.js` (the kit decodes data URLs): re-encode any new art the same way.
Rabbit Zapper on touch: tall ZAP pads under the game in portrait, beside it sideways (styles.css, "Rabbit Zapper on touch
screens"); the kit draws its title card, boss warning, bubbles and end screen up to 1.7× bigger on a narrow canvas (`textK`).
Duck on the Moon is a port into the app (`DuckMoonScene.ts` + `DuckOnTheMoon.tsx`, words in
`src/content/duckOnTheMoon.ts`, MP3s in `public/duck-on-the-moon/`). While a game is open,
`sfx.gameSound(true)` keeps its sound on even if the map is muted. Wall posters: `POSTERS` in `ArcadeScene.ts`;
the ceiling is a looping forest video (`CEILING_VIDEO`, WebM + MP4 in `public/arcade/ceiling/`) under the fluorescent panels.
Music: `ARCADE_MUSIC` in `content/duckArcade.ts` ("Paddles at Dawn", `public/arcade/`) loops quietly on the floor, pauses while
a cabinet's game plays, silent when the map is muted.

**The deer** (`arcade/ArcadeDeer.ts`, low-poly like the bear): a cartoon buck at Quack Hero (`DEER_GAME`) from the moment you
walk in, hooves tapping the buttons to the beat, head bobbing, tail flicking, a little hop now and then; its screen shows the
rhythm game going with a DEER score. `content/duckArcade.test.ts` checks its cabinet and the bear's stand in the room.
**The bear** (`arcade/ArcadeBear.ts`, low-poly three.js): after the first game of a visit it's right beside you
with a bag of licorice (`bearLines` in `content/duckArcade.ts`); click/tap the bag (or {A}) to take one, the
rabbit says "Thanks!" (in the dialog only: no spoken voice), then it walks off and plays Avocado
Drop (`BEAR_GAME`, the floor cabinet by the doors) for the rest of the visit. Where it stands and walks is pure +
tested: `src/game/arcadeBear.ts`. The smoke test takes a licorice (`window.__arcade.bagOnScreen()`).

**A new game** (a cabinet, a character's mini game) uses `src/experiences/cabinet.tsx`: `useCabinet({ onExit, result, onA })`
({A} to the game, {B} leaves with the result; returns `leave`), `<BackButton onClick={leave} />`, and `loadScripts(...)` for a
kit's plain scripts in public/. Its best score or count: `storedNumber(KEY)` / `store(KEY, n)` from `src/city` (`stored.ts`),
never `localStorage` by hand. Examples: Cone Catch (its own game loop), Duck Scroller and Rabbit Zapper (kits).
