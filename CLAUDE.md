# Bear Island (map) — Development Guide

A lo-fi SNES-style overworld of West Seattle. You walk a rabbit along the real main streets;
lemons mark where Mike's art went up (ripe = open, green = coming soon). Walk up, press A, Mike pops in with dialog, and each spot
opens its own way of exploring the work.

**The city itself — map, renderer, movement, neighbors, HUD — lives in `src/city/`**: Bear
Island's own copy, taken from [west-seattle-map](https://github.com/vlandham/west-seattle-map)
v0.1.0 and now maintained here independently. The two projects are disconnected on purpose:
west-seattle-map is its own site and goes its own way; nothing flows between them
automatically. To bring a city improvement over, port it by hand. The map data
(`src/city/world/worldData.json`) is generated here by `scripts/city/` (the OSM pipeline,
brought back from before the split; settings in `scripts/city/map-config.mjs`). On top of the
city sits the art layer: art spots, Mike, the busker and crow, and the scenes — all as
`CityPlugin`s + React UI.

Sibling projects: `../bearisland` (first attempt, scrollytelling) and `../bearisland-manual`
(the written manual — source for Mike's lines and the story behind each spot).

## Commands

- `npm run dev` → http://localhost:5173/
- `npm test` · `npm run build` (tsc + vite) — both must be green before committing (and in CI on every PR, see Git workflow)
  (tests run in Node, ~2 s; a test that needs a browser — DOM, localStorage, React — starts with `// @vitest-environment jsdom`)
- `npm run smoke` (after `npm run build`) — the built site in a real browser via Playwright: title, `?at=arcade` to
  the Duck Arcade, opens + closes every playable cabinet; fails on any page error, console error or 404, or more than 400 KB of images and media at startup
  (`scripts/smoke.mjs`; failure shot in `screenshots/smoke/`). Uses your Chrome locally, Chromium in CI.
- `npm run images [srcDir]` — raw photos/videos → `public/art/<set>/` (AVIF stills 1200 px +
  320 px thumbs, MP4 video; settings in `ENCODE` at the top of the script) + `artManifest.ts`.
  Default src `~/Downloads/bearisland/images-merged`; macOS `sips`/`mdls` + ffmpeg; incremental
  via `data/art-meta.json`; deletes outputs from older settings. Raw photos never enter the repo.
- `npm run art:publish [-- --dry-run]` — stages in git exactly the processed files the scenes show
  (slideshow picks, park signs, SPOTS thumbnails — computed with the app's own code) and untracks
  the rest. `public/art/` is gitignored; these are force-added. Code builds art URLs via
  `src/content/art.ts` (`artUrl`), never by hand.
- `npm run places` — **content/places.csv** (the art-spot spreadsheet: name, address, Mike's greeting
  with ` | ` between lines, experience key) → geocodes changed addresses via Nominatim (1 req/s) →
  writes lat/lon/status back into the CSV + `src/content/placesData.json`. Typed lat/lon with no
  address also works. Status: `geocoded` / `manual` / `approx` (still a guess). CSV +
  geocoding helpers: `scripts/sheet.mjs`. `pinned`: the lemon stands exactly at the typed lat/lon
  (e.g. on a sidewalk) instead of being moved beside the nearest street.
- `npm run tides [-- from to]` — NOAA's high/low tide predictions for Seattle (station 9447130) → `src/content/tidesData.json`
  for the tide sign over the Alki bathhouse (years ahead; rerun before the last year in it runs out).
- `npm run map:fetch` — refetch OpenStreetMap → `data/osm/` (gitignored; Overpass is often busy, it
  retries): `scripts/city/fetch-osm.mjs` (streets, buildings incl. multipolygons, parks, water…) and
  `fetch-detail.mjs` (paths, parking lots, pitches inside `DETAILED.places`).
- `npm run map` — `content/landmarks.csv` → `src/city/world/landmarksData.json` (geocoded,
  `scripts/city/landmarks.mjs`), then rasterize OSM → `src/city/world/worldData.json` +
  `screenshots/map-preview.png` (`scripts/city/build-map.mjs`). All knobs in
  `scripts/city/map-config.mjs`: street widths (true width from lanes, × `widthScale` 2), house
  push/shrink, detailed places. Places OSM lacks are **sites** (`scripts/city/sites/*.json`), drawn in on
  every build; never hand-edit `worldData.json`.
- `npm run audit [-- N]` — with `npm run dev` up (set `MAP_URL` if Vite isn't on 5173): renders
  every chunk at `?audit` and counts road-drawing glitches (slivers walled in by road, loose road
  fragments; detailed places skipped), writes `screenshots/audit/audit.json` + shots of the N biggest.
- `npm run poster` — the whole island as a print poster (24 × 40 in at 300 dpi, plus a cream border), drawn by the map's own code from the map as it is now →
  `posters/island-poster.png` + a `.jpg` under 10 MB (gitignored). Also bakes `public/overview/ground.avif`, the small picture /overview/ shows zoomed out (commit it).
  Rerun after any change to the spots, map or characters; its words, sizes and what it leaves out are in
  `src/poster/config.ts`. It lists the pins still guessed. Needs Chrome; starts its own server.
- `npm run power-box [-- <id> …] [--check]` — straightens each Power Box photo onto the same frame for its time-lapse (the box face's four
  corners per photo in `src/content/powerBox.ts`) → `public/power-box/<id>.avif`, plus the map box's tiny faces `map-faces.png` (commit them). Needs the processed stills (`npm run images`) and ImageMagick.
  A new photo of the box: add its id and corners there, rerun.
- `npm run design:shots [-- <id> …]` — with `npm run dev` up: a still of every game and ride on /admin/design/, and of every art spot's
  scene (`spot-<id>`, shown under Mike's photo of the real thing), taken through its `?open=` link in Chrome, after reading through any intro (then Home, so a scene with versions shows its first) → `public/design/<id>.jpg` + `src/admin/design/shots.json` (commit both; `scripts/design-shots.mjs`). Rerun when one changes.
- `npm run hunt:walk [-- <hunt id>]` — with `npm run dev` up: plays a hunt (`?hunt=<id>`; no id, the first) from start to finish in Chrome like a visitor
  (stands at each glint, {A}, reads every line, checks the pocket), prints each find, the gap to the last and anything
  else within reach; shots in `screenshots/hunt-walk/`. Run it before switching a hunt on (`scripts/hunt-walk.mjs`).
- `node scripts/make-lemon.mjs` — traces the art-spot lemon + shadow from `data/source/lemon-photo.png`
  → `src/game/lemon.ts` (ASCII grid, ripe + unripe palettes)
- `node scripts/make-portrait.mjs` — Mike's tintype → 40×40 pixel portrait
- `node scripts/make-seal.mjs` — bakes the Colman Pool seal's swim loop from `data/source/seal-swim-spritesheet.png` (2 MB) into the 42×27 frames the map draws → `public/seal/seal-swim.png` (17 KB) + `.json`
- `node scripts/make-cup-rabbit.mjs` — traces the mug rabbit stencil from `data/source/cup-rabbit-photo.png` → `public/sprites/cup-rabbit.png`
- Deploy: merge to `main` → GitHub Pages via `.github/workflows/deploy.yml`. Repo: github.com/gardeninsound/map,
  live at https://gardeninsound.website (custom domain from `public/CNAME`, served at the root, `base: '/'`).
  To move it to gardeninsound.website/map/ later: `base: '/map/'`, drop `public/CNAME`, and give the
  domain to an org `gardeninsound.github.io` repo (every asset URL already uses `BASE_URL`).
- `npm run story -- --out .story …` — the story log by hand (it runs itself in `.github/workflows/story.yml`):
  every change to `main` with its wish, words and before/after photos, every idea-box wish, weekly
  spot portraits → the **`story` branch** (never main). → `scripts/story/README.md`
- PR previews: every same-repo PR gets `https://pr-<N>-garden-preview.gardeninsound.workers.dev`, commented on the PR by
  `preview-comment.yml` (links straight to each `Where:`, the wishes it answers, tags, whose area it touches, what the Story
  section is missing; follows description edits; words in `renderPreviewComment`, `scripts/story/lib.mjs`)
  (`.github/workflows/preview.yml` → `preview/`, a files-only Worker; `wrangler versions upload --preview-alias pr-<N>`;
  secret `CLOUDFLARE_API_TOKEN`). Previews use the real relay and idea box (issues titled `[preview pr-<N>]`). On close,
  `preview-cleanup.yml` re-uploads the alias with `preview/closed/` and marks its deployments inactive.

## Git workflow (everyone, Claude included)

`main` is always deployable: every merge to it goes live. Work reaches it only through a pull request.

1. **One short branch per feature, cut from fresh `main`**: `git fetch origin && git switch -c <feature> origin/main`.
   Name it for the feature (`duck-moon`, `arcade-posters`), never a catch-all. Unrelated work → its own branch.
2. **Merge within a day or two.** Bigger than that → split it, or merge the parts hidden behind a switch
   (`ready: false` cabinets, a location with no `experience`, a dev-only `?flag`) and turn it on last.
3. **Bring in `main` at the start of each session** (`git pull origin main`) and before opening the PR;
   resolve conflicts on the branch, keeping both sides' features.
4. **Small commits**, each with `npm test` + `npm run build` green (and `npm run smoke` for anything
   you can see or hear).
5. **Open a PR into `main`** with a **`## Story` section** in its description (the template's
   `Idea:` / `Where:` / `Tags:` / `Asked vs made:` / `Mike:` / `Note:` lines; `--fill` skips the template, so
   write the body). The story log keeps it with the change and photographs each `Where` before
   and after (`scripts/story/README.md`). Claude fills in `Idea`, `Where` and `Asked vs made` from
   the work (and `Tags: behind-the-scenes` when nothing on the site changes: a refactor, notes, CI; the /story/ page hides those at first), and leaves `Mike:` empty unless Mike said the words himself. **No "Generated with Claude Code" line
   (🤖 footer) or "made with Claude Code" credit in PR titles or descriptions**: the PR is Jim's or Mike's. The **Check** workflow
   (`.github/workflows/ci.yml`) runs the size guard, tests, build and smoke test; `main` requires it to pass.
6. **Every PR auto-merges**: `gh pr merge --auto --squash --delete-branch` — GitHub merges (= deploys)
   the moment Check is green and never if it fails; fix on the branch and it goes in. Nobody waits for
   an OK. When a PR touches the other person's area, add them as a reviewer so they hear about it — a
   heads-up, not a gate: they comment or follow up with a fix after it's live.
   - **Jim's area** (tech lead, `vlandham`): `src/city/`, `App.tsx`, `relay/`, `wish/`, `.github/`,
     `package.json` dependencies, the map data pipeline (`scripts/city/`), CLAUDE.md's dev notes.
   - **Mike's area** (`exit320-stack`): the art and the words — what a scene shows, Mike's lines and
     other copy in `src/content/`, which spots and art appear.
7. **Never push to `main` directly**, and never force-push a branch someone else is working on.

What the Check catches, so keep it that way:
- **Files the content points at must be in git** (`src/content/published.test.ts`): the deploy builds
  from a fresh checkout. Art → `npm run art:publish`; anything else → `git add`. A new kind of
  asset (a new cabinet's files, new posters) → add its paths to that test.
- **No file over 2 MB** added or changed unless listed in `.github/large-files.txt`. Compress first
  (WebP/AVIF images, MP3 audio, MP4 video); never commit raw WAVs or HTML with embedded media.
  Same for chat: give Claude a big file's *path* — attaching a multi-MB file to a message
  overflows the context and the session fails with "prompt is too long".
- **New logic gets a unit test** (pure rules/state, as for Cone Catch, the crow, Luna Park).
  A new arcade game is covered by the smoke test automatically once it's `ready`.

Claude: start new work by branching as in 1 (even if the session opened on another branch). Commit when a
piece is done and green. When asked to push/ship: push the branch, open (or update) its PR, and turn on
auto-merge (every PR, see 6); if it touches the other person's area, add them as reviewer (`--reviewer`).
`gh` on Windows: if `gh` isn't on PATH in a fresh install, use `"C:\Program Files\GitHub CLI\gh.exe"`.

## Where things live

This file is the index. Each area's details live in a `CLAUDE.md` in its own folder, which
Claude Code loads when it works there. **Keeping it that way:** a new feature adds one line to
its area's `CLAUDE.md` (what it is, its main file, where its words and tests are). Change this
root file only for new commands, workflow, conventions or a new area.

- `src/city/` — the city: map data, engine (`CityGame`, movement, neighbors, input), renderer,
  HUD. Import via `src/city/index.ts`. → `src/city/CLAUDE.md`
- `src/game/` — the art layer on the map: `plugins/` (`CityPlugin`s: art spots, busker, crow,
  chicken, Ham, pegasus, dinos, Luna Park, other rabbits…) + their pure, tested rules + `sprites.ts`.
  The plugin list is `src/game/plugins/index.ts` (each by id; a new one is a line there, not in App.tsx); what {A} does is each plugin's `act()` (convention 7). → `src/game/CLAUDE.md`
- `src/experiences/` — one scene per spot, lazy-loaded via `registry.ts`; the Duck Arcade,
  Cone Catch, the Luna ride. → `src/experiences/CLAUDE.md`
- `src/ui/` — React UI over the map: `MikeDialog`, title, spots menu, scene boundary, sounds,
  idea box, pelican. → `src/ui/CLAUDE.md`
- `src/content/` — **content is data** (Mike's area): `locations.ts` (spots, coords, Mike's
  greetings), each character's and scene's words, `artManifest.ts` (generated, date-ordered).
- `src/net/` + `relay/` — the live relay other rabbits share (`relay/README.md`; the client side
  is in `src/game/CLAUDE.md`), and the counts: visits per day and what people open (`src/net/counts.ts`, anonymous, live site
  only; anything opened over the map or by {A} is counted on its own, nothing to add for a new thing).
- `wish/` — the idea box's Worker, files ideas (and notes at the spots) as GitHub issues. → `wish/CLAUDE.md`
- `docs/plugging-in.md` — **the spec to hand another AI** so what it builds drops into the map: the world and its
  coordinates, plugins and {A} actions, pixel-art and word rules, tests, screens of their own, and what "done" means.
- `scripts/ai/` — **ideas → changes with free models** (an experiment, run by hand). → `scripts/ai/README.md`
- `scripts/city/` — the OSM → map pipeline (settings in `map-config.mjs`).
- `scripts/story/` — **the story log**: how the island grew, written to the `story` branch. → `scripts/story/README.md`
- `src/story/` — the **/story/** page (a second Vite entry, `story/index.html`; not linked from the map yet): reads
  `story.json` live from the story branch (`?src=<url>` for a local copy, e.g. `?src=/.story/` in dev); rules in
  `model.ts` (tested); covered by the smoke test on a made-up log.
- `src/poster/` — the island poster (`poster/index.html`, dev only, not in the build; look at `/poster/` with `npm run dev` up): drawing in
  `main.ts`, where words and lemons go in `layout.ts` (tested), settings in `config.ts`.
- `src/overview/` — the **/overview/** page: the whole island live, to zoom, with who's walking it now, layers to switch off and a card for every piece (another Vite entry,
  `overview/index.html`; linked from the admin pages' bar, not from the map yet). `OverviewMap.ts` draws it with the map's own code (chunks near, `public/overview/ground.avif` far),
  the camera and links (`?at=lat,lon&z=0.5&spot=cup&off=streets`) in `view.ts` (tested), words in `src/content/overview.ts`; what it shares with the poster is in
  `src/poster/island.ts` and `layout.ts`. It watches the live island through the relay without being a rabbit (`src/game/CLAUDE.md`, "Watching from above"; `?solo` doesn't look). Covered by the smoke test.
- `src/admin/` — the **/admin/** page for Mike and Jim (a third Vite entry, `admin/index.html`; not linked, `noindex`; its contents sidebar lists the cards in `SECTIONS`, `model.ts`): in this order: stats (the
  relay's counts, `relay/README.md` "Counts", and where visitors came from by Cloudflare Web Analytics; Cloudflare's whole-site visitor counts include bots, so they aren't shown), to do (pins to confirm and
  spots still "coming soon", wishes waiting), the controls below, then open PRs with their Check and preview, and how close we are to Cloudflare's free limits (`relay/README.md`, "Limits"; an email at 70%); who's waiting to hear when their wish is built (under each wish; `wish/CLAUDE.md`), the newsletter list with its CSV download (`wish/CLAUDE.md`), the **notice board** editor ("On the island now": what's on, by date; shown on the title screen
  and called out by the crier on the map, `src/ui/CLAUDE.md`), and **switches** (features on or off by date without a deploy, kept beside the board; rules in `relay/src/switches.ts`, which features have one in `src/net/switches.ts`; `?on=key` / `?off=key` on the site beat them). Mike and Jim only (Cloudflare Access; its numbers at `/admin/api/`, `relay/README.md`, "Admin access"). `?stats=` / `?traffic=` / `?limits=` / `?board=` / `?wishes=` / `?letter=` / `?gh=` point it elsewhere; words for count keys in
  `nameOf` (`model.ts`, tested); every call goes through `adminFetch` (`src/admin/api.ts`, so errors read the same); covered by the smoke test on made-up data.
  Both admin pages open with the same bar of big links (`PagesNav.tsx`, its list in `PAGES`): the island today, design, the story log, the island from above (/overview/), the map.
  **/admin/design/** (a fourth Vite entry, `admin/design/index.html`, `src/admin/design/`; same login): the island's design sheet, drawn by the
  map's own code and CSS: Mike's installations (every art spot with its photo and, with a scene, a still of it in the game, open or coming soon, its scene, its hunts, a guessed pin or
  photos borrowed from a shared folder, and links into the map), games & rides (the arcade, each cabinet with its colours and `files`, Luna Park's
  rides, the viewfinder; a still of each and a Play link), colours, type, badges, every token and where it's used, every sprite builder's frames, the looks, and the real
  UI components with made-up data (the newer ones in `Specimens.tsx`: on the map, talking, the scenes' shared pieces from `src/experiences/sceneParts.tsx`, and the
  screens; a screen-wide overlay sits in a `Stage`, and one that takes the keys or loads the captcha waits behind SHOW). Worked out from the code (`sheet.ts`, tested), so a new token or badge shows up by itself; a new
  sprite builder → add it to `SPRITES` in `DesignPage.tsx` (beside `pixelArt.test.ts`).

## Conventions

1. Pixel art: the canvas renders at native res (16px tiles) and is CSS-scaled by an integer zoom
   with `image-rendering: pixelated`. Keep new art on that grid; draw text with Press Start 2P.
2. New scene = component in `src/experiences/`, register it, set `experience` on the location,
   put its words in `src/content/`. Scenes get `{ location, onExit }` and read `input.on()` for A/B.
3. Honor `prefers-reduced-motion` (typewriter → instant, roller → cut).
4. Coordinates flagged `approx: true` are guesses until Mike confirms.
5. Mike's lines are drafts adapted from the manual — his to rewrite.
6. Never write "press A" in copy: KeyA is WASD-left. Use `{A}` / `{B}` tokens (DialogBox swaps in
   SPACE/ESC on keyboards, A/B on touch) or `buttonLabel()` in components.
7. **What {A} does on a character or thing goes in its own plugin**: the plugin is an `Actor` and answers
   `act(target)` with an `Action` (a dialog with choices, a ride…; `src/game/actions.ts`), tested with
   `pick()`. Never add a branch to App.tsx's `onInteract`; `src/game/onInteract.test.ts` fails if you do.
   Every character already works this way: copy any of them (ponies: a dialog; chicken: questions, then a game).
   A new plugin is one line in `createIsland` (`src/game/plugins/index.ts`); App.tsx never imports one (the same test checks).
8. **An idea is an idea.** What visitors send from ✿ IDEA is an **idea** wherever people read it: the map, /admin/, /story/,
   the story log, PR previews and the emails. The code and stored data keep their older name, `wish` (the `wish/` Worker,
   `myWishes`, `wishes/` on the story branch, the story log's `wish` tag), and GitHub's label is `suggestion`. Write "idea" in
   anything new people will read. A **note** (✎ LEAVE A NOTE at a lemon, label `note`) is something else: a memory of a piece.

## Phones and page weight

Most people walk the island on a phone, often on a cellular connection. So everything has to work by thumb
on a 360 px screen, and nothing big downloads until it's needed. Two checks hold the line:
`src/content/weight.test.ts` fails on any image in `public/` over 300 KB (unless its `ALLOWED` list says why),
and the smoke test fails if more than 400 KB of images and media load between the title and standing on the map.

- **Ship art at the size it's drawn.** The map draws on 16 px tiles, so a sprite sheet should be a few KB. Keep a big
  original in `data/source/` (never deployed) and bake the small one with a script: `scripts/make-seal.mjs` took the
  seal from 2 MB to 17 KB, and `npm run power-box` makes the map box's 1.4 KB sheet of faces. Pixel art as PNG8 with
  few colours; photos as AVIF (`npm run images` makes 1200 px stills and 320 px thumbnails, so lists use the thumbnail).
- **Load it when it's needed.** Scenes are lazy (`src/experiences/registry.ts`), so a scene's files download only
  when it opens. A plugin on the map fetches its art the first time its spot comes near the screen, not in
  `attach()` (the seal, `src/game/plugins/seal.ts`). Images in a list get `loading="lazy"`. Anything imported into
  code the map loads at start (JSON included) is in the startup bundle, so a big data file belongs in `public/`,
  fetched when it's needed.
- **Video and audio** load only inside the scene or game that plays them: MP4 / MP3, under 2 MB, never on the map.
- **Touch**: buttons at least 44 px (`@media (pointer: coarse)` at the end of `src/styles.css`); at 640 px and under,
  nothing overlaps the top bar or runs off the screen; no keyboard-only help on a touch screen (`isTouch()`).
- **Check it like a phone**: `npm run build`, `npx vite preview`, then Chrome at 390×844 and 360×640 with touch, the CPU
  slowed 4× and slow 4G. Walking the map should stay near 60 fps. 3D scenes render at a third of the screen's size
  (`PixelScene`); keep new ones that way.

Gotcha: fontsource packages with an `exports` map append `.css` themselves — import
`@fontsource/big-shoulders-stencil-display/800`, not `…/800.css` (declared in `src/fonts.d.ts`).

## Verifying

Unit tests cover content invariants (every spot has art and sits by a walkable street), the
slideshows, busker songs, crow flight, sprites, and the city's own tests in `src/city/`. For visuals, drive real Chrome: `playwright-core` from `~/code/games/arcade/node_modules`
with `channel: 'chrome'`; save shots under `screenshots/` (gitignored). In dev, `window.__game` is
the live `CityGame`, plus `__<id>` for each plugin (`__art`, `__busker`, `__crow`…; ids in `src/game/plugins/index.ts`) for scripted checks;
`?at=lat,lon`, `?atTile=x,y` or `?at=arcade` (beside the Duck Arcade door) skips the title and drops you there — on the live site too.
`?open=…` goes further, into a scene, a cabinet, a ride or a character's dialog (`src/ui/CLAUDE.md`); `?time=…` and `?seed=…` pin
the game's clock and chance (`src/city/CLAUDE.md`) for screenshots that repeat.
