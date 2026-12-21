# src/game — the art layer on the map: plugins and characters

The app's `CityPlugin`s live in `plugins/`; their pure, tested rules sit beside them in `src/game/`
(`<name>.ts` + `<name>.test.ts`); their words live in `src/content/<name>.ts`. **The list of plugins is
`plugins/index.ts`** (`createIsland`: each one by a stable id, in draw and {A} order): a new plugin is a line there, never a
change to App.tsx, which only hands `pluginList(island)` to `CityGame`. The id is its name in links (`?open=crow` → that
plugin's own target, via `targetsOf`) and in dev (`window.__<id>`). What {A} does is the plugin's own `act()` (below).

**What {A} does is data** (`src/game/actions.ts`): a plugin that's an `Actor` answers `act(target)` for its own targets
with an `Action` (a `talk` with lines, portrait, `choices` that each lead to another action, and `then`; a `ride`; a
`minigame` whose `then` gets the score; `arcade`; an art spot's `scene`; `emotes` (the SAY picker); `close`; or `do` for a
side effect, then optionally another action), and App's `runAction` shows it. **A new character's conversation goes in its plugin**,
not in App.tsx, and its test walks it with `pick(action, 'label')` (`src/game/actions.test.ts`). Every plugin works this
way (the crow, chicken, Ham, art spots, arcade door, race, rowboat, other rabbits, garden, maze, boxing, ponies, mermaids,
Luna Park); App's `onInteract` only runs their actions and lets the city's plain neighbors say their lines.

**Something new on screen** (a second mini game, a new ride, a kind of screen no Action shows yet): grow `Action`, don't
work around it. That's allowed in App.tsx, since the guard only blocks branches in `onInteract`. Three steps:
1. In `src/game/actions.ts`, add the new value or kind to `Action` (a mini game: its id in `minigame`'s `game`; a ride:
   `ride`'s union; else a new `{ kind: '…' }`).
2. In App.tsx, have `runAction` show it: one case there, plus the overlay that renders it (a lazy-loaded component in
   `src/experiences/`, like ConeCatch, inside `<FullScreen>` from `src/ui/FullScreen.tsx`).
3. Have the plugin return it from `act()`, test it with `pick()`, and if it should be reachable by link, add it to
   `src/ui/openLink.ts` (`?open=minigame:<id>`). The smoke test opens a link of each kind.
Don't use `do` to open a screen by reaching into React state. `do` is for side effects on the map (climbing into the boat).
`src/game/onInteract.test.ts` fails on any branch added there; its message says how to do it instead.

- `src/game/plugins/` — the app's `CityPlugin`s: `artSpots.ts` (spinning lemons with a beating heart above, from `src/game/lemonSpin.ts`;
  "unvisited" beacons; targets of kind `place` carrying the `PlacedLocation`), `busker.ts`,
  `crow.ts`. Listed by id in `plugins/index.ts`; each answers {A} on its own targets with `act()`.
- `src/game/plugins/powerBox.ts` — **the little Power Box** on the corner beside its lemon (Fauntleroy, by LA Fitness): a utility box
  whose front shows Mike's posters one after another (`faceAt` in `src/game/powerBox.ts`, tested; the newest only with motion turned down),
  from a 3 KB sheet of tiny faces `npm run power-box` makes from the scene's frames (`MAP_FACE`, `src/content/powerBox.ts`). Just for looking.
- `src/game/tinyFont.ts` — the 3×5 pixel font for bubbles and name tags; `drawSpeech()` is the white speech bubble over a
  character's head (pegasus, mermaids). Use it rather than drawing another.
- `src/game/sprites.ts` — Mike, the lemons (`src/game/lemon.ts`), the crow (same grid format as the city's sprites).
  Draw someone standing with the city's `groundShadow` + `drawStanding`. **Every sprite builder is called in
  `src/game/pixelArt.test.ts`**, which fails on a ragged grid or a letter missing from its palette: add a new builder there, and to `SPRITES` in `src/admin/design/DesignPage.tsx` so /admin/design/ shows it.
- `src/game/plugins/mikeHello.ts` — **Mike's hello**: press start and he pops up beside your rabbit, says `welcome`
  (`src/content/locations.ts`) in a tiny-font bubble for `HELLO_TIME` s, then blinks out; you can walk the whole time. App calls
  `island.mike.greet()` from the title screen only (links that drop you somewhere skip him). Pure + tested in `src/game/mikeHello.ts`.
  On a first visit the city's hint arrow flashes 4× toward the nearest open spot at the same time (remembered in localStorage). The city's `Compass` points at `ArtSpots.open`.
- `src/game/busker.ts` — the keyboard busker outside Easy Street (Junction): five original
  chiptune songs — bouncy ones, a calm slow one ("Fog on the Sound") and a low funky groove
  ("Junction Strut") — as note strings with per-song tone/loudness/bass groove/hats (tested for
  whole bars), scheduled ahead through the shared AudioContext (the city's `audioContext()`).
  The playlist runs on the **wall clock** (`whereNow`), so every rabbit hears the same song and bar
  "now"; drift (a sleeping tab) snaps back to it. `__busker.song` in dev. The busker plugin sets `music.level` from
  distance (`EARSHOT` tiles, eased); `game.quiet` mutes it inside art scenes; mute respected.
- `src/game/crow.ts` — the snack crow (pure flight state, tested). Starts outside Les Schwab on
  Alaska; asks for snacks (choice → reply), then flies to the next perch in
  `src/content/crow.ts` (storefront regex + lat/lon fallback, lines per stop) and loops home,
  remembering how often you shared (its conversation: `Crow.act()`).
- `src/game/plugins/chicken.ts` — the chicken on California outside Greentree Animal Hospital: two questions with two answers
  each and her reply to each, then "Want to play my mini game?" (all lines in `src/content/chicken.ts`).
  Yes opens **Cone Catch** (catch falling ice cream cones; missed ones burst into flames on the grass —
  running into a burning fire or taking a rock costs one of three lives, {A} jumps the fires; lives sit in
  a 24 px Art Nouveau bar over the 160×120 field;
  `src/experiences/minigames/ConeCatch.tsx`, rules pure + tested in
  `src/game/coneCatch.ts`; best score in localStorage) via a `minigame` action (`Chicken.act()`), whose `then`
  gets `{ score, best }` back for her closing line. A new character mini game: same overlay, its own component.
- **The hidden house + Ham** (1918 45th Ave SW, Admiral): a nameless landmark (`craftsman-45th` in
  `content/landmarks.csv`, drawn in `render/landmarks.ts`) — no name, so it's never on the map's place
  list. The alley behind it is walkable via `ALLEYS` in `scripts/city/map-config.mjs` (listed alleys →
  concrete lanes, named "Alley"). Ham the cat (`src/game/plugins/ham.ts`, a Scottish Fold) wanders the
  street and alley within `HAM.leash` tiles of home, sits to look at a rabbit nearby, and says one set
  of lines per visit through the plain neighbor talk (words in `src/content/ham.ts`; movement pure +
  tested in `src/game/ham.ts`). After the lines Ham asks for pets (idea box #30): `hamPets` choices in `Ham.act()`, `Ham.pet()`
  floats hearts and purrs (`sounds.purr`). `__ham` in dev.
- `src/game/plugins/rowboat.ts` — **the rowboat at the end of 58th Ave SW** on Alki: at attach a 2-wide wooden dock is
  laid from where 58th meets Alki Ave west across the park and sand to the water (tiles turned walkable, street sign
  "58th Ave Dock"; laid once per map, so React's dev double start reuses it), the boat tied up at its end. {A}
  climbs in: the plugin sets `game.vehicle` (rows on water tiles only, `BOAT_SPEED`, the rabbit drawn in the boat);
  {A} where walkable ground is within `SHORE_REACH` (the dock, a pier — not the sand) climbs out, and the boat
  stays there until you're `BOAT_HOME` tiles off, then it's back at the dock. Rules pure + tested in
  `src/game/rowboat.ts`; sprites (`buildRowboat`, drawn round the rabbit's own frames) in `sprites.ts`; words in
  `src/content/rowboat.ts`.
- `src/game/plugins/bikeRace.ts` — **the Admiral-to-Alaska bike race**: seven animals on bikes (fox, bear, cat, raccoon,
  frog, duck, dog; names/jerseys/lines in `src/content/bikeRace.ts`) wait under a START banner on California at SW Admiral Way.
  {A} there puts you on the grid on your bike (`game.vehicle`, `riding: true` so other rabbits see the bike; no Shift needed),
  3-2-1-GO, then everyone races south to the FINISH banner at SW Alaska St (~2.2 km); your place and time show at the top;
  at the line the winner tells you how you did (`onFinish` → App's talk overlay). More than `OFF_COURSE` tiles off California
  and you've left the race; once you're well away, they're back on the line. Course (follows California's own run of road row
  by row, skipping crossings and lots beside it), riders' speeds and standings are pure + tested in `src/game/bikeRace.ts`;
  animal sprites (`ANIMAL_BIKE_GRIDS`, heads on the city bike's lower half) in `sprites.ts`.
- `src/game/plugins/pegasus.ts` — the pegasus in Pegasus Books (Junction, west side): come within `NOTICE`
  tiles and it walks out of the door (clipped at the shop front), says hello in a tiny-font bubble
  (`src/content/pegasus.ts`, one line per visit) with a whinny, then flies off north-east; home again once
  you're `HOME` tiles away. Pure + tested in `src/game/pegasus.ts`; 24×20 sprite built from parts in
  `sprites.ts`. A shop's slice of a Junction block face: `src/game/storefrontSlot.ts` (also the arcade door).
- `src/game/plugins/dinos.ts` — **toy dinosaurs** (from Mike's GIF) plodding west along the east–west streets
  ("SW … St"): a sighting, not a crowd: one at a time, the first 30–90 s into a visit (`FIRST`), then 2–5 min after the last
  one left (`BETWEEN`); it turns up just off the east edge of the screen on a street in view and walks west across it until
  its street ends or it's `FAR` behind. They're silent. Pure + tested: `src/game/dinos.ts`. Sprite:
  `node scripts/make-dino.mjs <dino.gif>` keys out the green backdrop, keeps a soft shadow, inks an outline →
  `public/sprites/dino-walk.png` + `src/game/dinoSheet.ts` (the GIF isn't kept: 5.8 MB).
- `src/game/plugins/arcadeDoor.ts` — the Duck Arcade's door target (the arcade itself:
  `src/experiences/CLAUDE.md`).
- **Luna Park** (1907–1913) on its pilings off Duwamish Head: `src/game/plugins/lunaPark.ts` turns the pier's
  water tiles walkable at attach (street name "Luna Park"), paints the boardwalk under everyone and draws the
  animated rides depth-sorted (gate, Great Figure Eight, Shoot-the-Chutes, Looff carousel, Giant Whirl,
  Natatorium, two booths, Pat the Educated Horse's hall after a photo — Pat taps out a sum if you ask). Uncle
  Hiram's Studebaker wagon, pulled by Betsy the Pig, drives back and forth along Alki Ave out front (`lunaWagon.route`,
  tested to stay on the street). Layout (tiles from the Head's tip) and sign text, with sources, in
  `src/content/lunaPark.ts`; signs (and the wagon) are targets of kind `luna`, `ask` adds a question. The Figure Eight's sign offers a ride: App's
  `ride` overlay → `src/experiences/luna/FigureEight.tsx` (three.js, first person at dusk; reduced motion
  watches from the boardwalk). Tested in `src/game/lunaPark.test.ts` (reachable from Alki Ave, signs walkable).
- `src/game/plugins/chickenBoxing.ts` — **giant chickens boxing in West Seattle Stadium**: a ring on the football field
  (its tiles made solid at attach, so you watch from the track), two ~5-tile-tall low-poly chickens in gloves and trunks
  (three.js, `src/game/boxing3d.ts`, lazy-loaded within `LOAD_NEAR` tiles, rendered at map-pixel size from the 3/4 view
  and drawn into the map depth-sorted). The fight runs on the wall clock (`boutAt`, pure + tested in
  `src/game/chickenBoxing.ts`: 3 rounds of punches on a beat, knockdowns with a count, rests in the corners), so every
  rabbit sees the same punch; feathers + a thud when one lands, the bell each round. Ringside {A}: the announcer
  (target kind `boxing`; names, colours, lines in `src/content/chickenBoxing.ts`). `__boxing` in dev.
- `src/game/look.ts` — **your rabbit's look** (idea box #38, #34): fur (5), scarf (8) and hat (8: beanie, top hat, party hat, crown,
  flower crown, bucket hat, ball cap) picked in the LOOK panel (`src/ui/LookPicker.tsx`), remembered in localStorage, sent as one
  number (`lookCode`) — the 7th field on the visitors wire; older clients ignore it. `dress()` recolours the fur and puts the hat on
  every frame wherever the head is (`headAnchor`), walking and on the bike; `CityGame.setPlayerSprites` swaps yours in. Pure + tested.
- `src/game/plugins/forestMaze.ts` — **the forest maze in Schmitz Preserve** (idea box #42): a seeded perfect maze (`makeMaze`, pure +
  tested in `src/game/maze.ts`) carved at attach through a 29×29 square of forest (tiles → walkable, street sign "Schmitz Preserve
  maze"; once per map), entered off the street on the west, dirt trails drawn along the paths and bushes in wall gaps. A fairy
  ring in the middle (target `maze`); while inside, a hint says {B} hops you out (back to the street by the way in). Words in
  `src/content/forestMaze.ts`.
- `src/game/plugins/garden.ts` — **the seasonal garden at Dragonfly Garden** (Delridge; idea box #12): the park's trees cleared at
  attach, gravel paths between soil beds, each bed a planting in flower this month by the real calendar (`inBloom`: coming up, full,
  fading at the end of its run — pure + tested in `src/game/garden.ts`); a sign by the street ({A}, target `garden`) says what's out.
  Plantings (months, shape, colour) and the sign in `src/content/garden.ts`.
- `src/game/plugins/ponies.ts` — **pastel ponies in Lincoln Park's meadow** (idea box #36 asked for My Little Pony G1; those are
  Hasbro's, so this is Bear Island's own herd): five graze and trot within `LEASH` tiles of `PONY_MEADOW`, on lawn or trail; {A} (target
  `pony`) and one stands still to say hi. Pure + tested in `src/game/ponies.ts`; 20×16 sprites in `src/game/ponySprites.ts`; names,
  colours, lines in `src/content/ponies.ts`.
- `src/game/plugins/mermaids.ts` — **mermaids off Alki** (idea box #37): three on rocks just offshore — Marina beside the 58th Ave
  rowboat dock (walk up; needs `Rowboat`, so it's listed after it), Coral and Pearl along the beach (row up). Within `SEE` tiles they
  call catch phrases in tiny-font bubbles (`callingAt`, punctuation dropped by `bubbleText`); {A} (target `mermaid`) and one chats.
  Rocks + calls pure + tested in `src/game/mermaids.ts`; sprite in `src/game/mermaidSprites.ts`; names/phrases in `src/content/mermaids.ts`.
- `src/game/plugins/squirrels.ts` — **squirrels** (idea box #30): two always near you on the ground by park trees; a person (a
  neighbor NPC, not `custom`) within `SCARE` tiles sends one up the nearest tree, where only its tail shows till nobody's within
  `CLEAR` for `CALM` s. Rabbits don't scare them. Pure + tested in `src/game/squirrels.ts`; sprites in `src/game/squirrelSprites.ts`.
- `src/game/plugins/flock.ts` — **crows and gulls** (idea box #43, #40): 3 crows on the streets and 3 gulls on the beach sand (`CROWS`, `GULLS`; they land around the edge of the view, `ARRIVE`) are
  always somewhere near you, pecking; come within `STARTLE` tiles and one flaps off away from you and lands `FLEE` tiles off
  (a caw / a gull's cry, `sounds.gull`); left `FAR` behind, it turns up again near you out of sight. Pure + tested in
  `src/game/flock.ts`; the gull sprite (`buildGull`) in `sprites.ts`.
- `src/game/plugins/viewfinders.ts` — **three coin-operated viewfinders on the Alki promenade** (green cast iron on a post): each
  stands on the water side of Alki Ave (`onPromenade`), {A} (target `viewfinder`) offers to drop in a quarter. The one at Duwamish
  Head opens the downtown panorama (a `view` action → `src/experiences/viewfinder/`); the Bainbridge/Olympics and Alki Point ones
  say what you see, with a little history. Words in `src/content/viewfinders.ts`; walked with `pick` in `src/game/viewfinders.test.ts`.
- `src/game/plugins/tideSign.ts` — **the neon tide sign over the Alki bathhouse** (on the `alki-pavilion` landmark): "HIGH/LOW TIDE IN
  2H 14M", the time and height under it, and an arrow for coming in / going out, in the tiny font with a pixel glow (brighter after
  dark, a flicker now and then). By NOAA's predictions for Seattle (station 9447130), saved by `npm run tides` into
  `src/content/tidesData.json` (2026–2028; the test fails once they run short). Next tide, countdown, height between turns and the
  day's table are pure + tested in `src/game/tides.ts` (Seattle time). At the door, {A} (target `tides`) reads today's tide table.

**Badges** (`src/game/badges.ts`, tested; the list and words in `src/content/badges.ts`, art in `tokens.ts`; the plan in
`docs/ideas/badges.md`): a plugin awards one from its own action with `earn('<id>')`, or `earnStep('<id>', '<step>')` for one
earned a piece at a time (the mermaids). It goes in the pocket as `badge:<id>`, "New badge!" pops up, and it's on the burrow's
shelf. A new badge: its entry in `src/content/badges.ts`, its art in `tokens.ts`, one `earn` call in the plugin that knows.
`badges.test.ts` reads the plugins' source and fails if a badge is awarded nowhere, or a plugin awards one that isn't listed.
So far: Fairy Ring (forest maze), Finisher (bike race), Cat Person (petting Ham), Mermaid Friend (all three mermaids).

**Switches in a plugin** (features on or off by date from /admin/): the plugin is `Switched` (`src/net/switches.ts`):
`setSwitches(switches)` decides again with `decide(key, itsDefault, switches, now(), location.search)` and says whether anything
the page shows changed. App hands every plugin the switches when they arrive and once a minute after (`applySwitches`,
`plugins/index.ts`), and the board is read again every 5 min, so dates pass on time in an open tab. Add the switch to
`KNOWN_SWITCHES` so /admin/ offers it. The hunt plugin is the worked example. Nothing to add to App.tsx.

## Other people, live (`plugins/visitors.ts`)

Everyone on the site shares one room
on the island's relay (`src/net/relay.ts` client; the Worker is `relay/`, its own npm project
deployed to the gardeninsound Cloudflare account — see `relay/README.md`; its ALLOWED_ORIGINS
must include this site's origin; `?relay=ws://127.0.0.1:8790` points the site at `npm run dev`). Each rabbit gets a
scarf from its id (or the look its player picked) and fades while its player is in a scene. The minimap shows them, and so does
"N OTHER RABBITS HERE". Your rabbit is sent only when it changes, at most 5×/s, because the free
relay is metered by messages sent (wire format and easing are pure and tested:
`src/game/visitors.ts`). `?solo` walks alone; dev-only `?island=<name>` uses a private room.
Each rabbit has a name from its id (scarf colour + West Seattle place, never sent), shown when
you're close on a dark tag under its feet (a 3×5 pixel font, `src/game/tinyFont.ts`, also used for
bubble text — so it never reads as a map place label) and in the list behind the "N OTHER RABBITS" button, where clicking a rabbit hops you beside it (`Visitors.where`), and which also has the remembered
"hide other rabbits" toggle. They talk only in **emotes** from the fixed list in
`src/content/emotes.ts` (SAY button, keys 1–9, or walk up to a rabbit — it's a `rabbit` target with
a lavender '…' bubble (`Target.bubbleColor`) — and {A} opens the picker, {B} closes it; after you
emote, rabbits stop being targets for `TALK_QUIET` s; append only, the wire sends the index), rate-limited
when sent and when shown (`RateLimit`), bubbles stacked clear of each other (`stackBubbles`). No free
text, and rabbits pass through each other on purpose.

**Watching from above**: /overview/ joins the same room with `&watch=1` (`Visitors`' `watch`): it's greeted and hears everyone, can say nothing,
takes no rabbit's place and isn't a visit. The relay tells rabbits how many watch (`Visitors.watching`), shown in the corner as "2 WATCHING FROM ABOVE".

**Presence** (`presence()` in `src/game/visitors.ts`, pure + tested): a hidden tab fades your rabbit at
once and leaves the room after 2 min; 10 min without input (keys, mouse, taps) fades, 30 min leaves;
showing the tab or any input rejoins as the same rabbit (`RelayRoom.pause/resume` keep the id).
Dev: `?presence=N` shortens those to N / 2N / 4N s. The relay sweeps sockets silent > 90 s (no
message, no ping) every 30 s via a Durable Object alarm, and the client replaces a socket that hears
no pong for ~a minute.
- `src/game/plugins/hunt.ts` — **hunts**: tokens hidden at real places (`src/content/hunts.ts`: each find sits `beside` another
  plugin's target (`place:<art spot>`, `race:start`, `luna:gate`…, placed a step away once those targets exist), at a landmark,
  or at a lat/lon, with its words and the hint to the next). One trail, in order: only the next find glints; {A} there puts it in
  **your pocket** (`src/game/pocket.ts`, localStorage, a mergeable set) and shows the story and the hint. Finishing gives the
  hunt's medal. Token and medal pixel art (16×16 grids) in `src/game/tokens.ts`, tested. Rules pure + tested in
  `src/game/hunt.ts`; each glint keeps `CLEAR` of anything else you can press {A} on (even the busker), `APART` from the hunt's
  other finds and within `NEAR` of its place (`clearSpot`). `npm run hunt:walk` plays a whole hunt. A hunt shows only with `ready: true` (and within its optional dates, `within`; a bare date is midnight in Seattle; with an `ends` date the pocket counts down, `endsWords`), or with `?hunt=<id>` in dev and previews (bare `?hunt`: the first). A **switch** on /admin/ (`hunt:<id>`, `src/net/switches.ts`) overrides `ready` and the dates without a deploy; `?on=hunt:spine` / `?off=` beat both. One hunt at a time: the first that's on wins, and /admin/ warns when two overlap (`clashes`). Every `beside`/`landmark` id is tested to exist.
  The pocket panel is POCKET in the rabbit corner (`src/ui/PocketPanel.tsx`); finished hunts' badges stay in your **burrow** (`src/game/burrow.ts`, `src/ui/BurrowPanel.tsx`; it goes by `__hunt.hunts`, the hunts with their switches applied). `__hunt` in dev; `?hunt&open=hunt` finds the next token.
