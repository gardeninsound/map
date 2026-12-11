# src/ui — the app's React UI on top of the city

`MikeDialog` (the city's DialogBox with Mike as default speaker/portrait), title,
spots menu, scene boundary, `sounds` (city `sfx` + roll + caw). Styles: `src/city/ui/ui.css`
first, then `src/styles.css` (title, scenes, spots).

- **Idea box** (✿ IDEA in the HUD): "What would you love to add in the Garden in Sound?" —
  `src/ui/IdeaBox.tsx` (words in `src/content/ideas.ts`; an optional name, credited in the issue; a real
  form whose Tab order wraps inside the box) posts to the `wish/` Worker (how it files issues:
  `wish/CLAUDE.md`). `?wish=http://127.0.0.1:8791` points the site at `npm run dev` in wish/ (Turnstile's
  test key is used for a local Worker). Optional "tell me when it's built" email: kept privately by the Worker, never in the
  issue (`wish/CLAUDE.md`). The browser also remembers the wishes it sent (`src/net/myWishes.ts`, tested): once the story log
  says one is built (closed as completed), the map shows "YOUR IDEA IS ON THE ISLAND!" (`WishBuilt` in `Crier.tsx`, ahead
  of the crier's notices) with GO SEE IT to the change's first photographed place (or its `?open=` link, or the story page).
  Read from the story branch only when there's a wish not heard about yet; `?src=<base url>` feeds a log (the smoke test).
- **Notes at the spots** (✎ LEAVE A NOTE, after Mike's lines at every lemon; a `note` action from `ArtSpots.act()`): most of
  Mike's pieces aren't up anymore, so anyone who saw one can say so. The idea box's form with a `spot` (`IdeaBox.tsx`; App's `note`
  overlay): its own words (`src/content/notes.ts`), no email, filed by the same Worker as an issue labelled **`note`**, never
  `suggestion`, so nothing that reads ideas (the story log, "your idea is built", /admin/'s ideas) sees it. /admin/ lists them
  apart ("Notes left at the spots", `notesOf`).
- **The newsletter list**: "✉ JOIN THE LIST" on the title screen (`JoinList.tsx`) and a box under the idea box's email; both post
  to the idea box's Worker (`wish/CLAUDE.md`, "The newsletter list"). Words and the consent wording's versions in
  `src/content/letter.ts`. The captcha for both: `useTurnstile` / `wishEndpoint` in `turnstile.ts` (`?wish=` points elsewhere).
  **Asking at the right moment** (`ListAsk.tsx`, rules pure + tested in `src/net/listAsk.ts`): after you finish a hunt (the hunt
  plugin calls `askMoment('hunt')`) or earn a badge, once the map is clear, a card asks you to join; JOIN THE LIST opens the form
  (App's `join` overlay), and the idea box's thanks offers it too. Never once this browser joined, at most every 3 days, never after
  3 NOT NOWs. Words: `LETTER.ask*` in `src/content/letter.ts`.
- **The pelican** (`src/ui/Pelican.tsx`): once a session, 5 minutes after you join (`PELICAN_AFTER`, 300 s; it waits if a dialog or scene is open), it flies in over the map and lands
  beside your rabbit ("Anything you want to add, pumpkin?"), flies up onto the ✿ IDEA button ("Dream it out!"),
  then off the screen. Tap {A} (Space) while it's flying in or asking and it heads for the button right away
  (`skipAhead`; that press is the pelican's alone). It's HTML laid over map and HUD (no clicks taken), placed with `CityGame.screenPoint()` and
  drawn at `CityGame.scale`; flight + timing pure and tested in `src/game/pelican.ts`, words in
  `src/content/pelican.ts`, 24-wide sprite in `sprites.ts`. Opening anything ends its visit.
- **The notice board** (`Crier.tsx`; data and rules in `src/net/board.ts` + `relay/src/board.ts`, both tested; words in
  `src/content/board.ts`): what Mike and Jim post on /admin/ ("On the island now"). The title screen shows what's on now and
  starting within a week (`BoardCard`); on the map the crier calls out each notice that's on once per browser (`toCall`,
  remembered in localStorage), under the street sign, with GO THERE when it has a place. It never stops you walking. Read from
  the relay's public `/board` (cached a minute), never from a scripted browser unless `?board=<url>` (the smoke test feeds one).
  Nothing posted, nothing shows.
- **The rabbit corner** (`RabbitCorner.tsx`, bottom left): your rabbit's own buttons, kept apart from the map's (SPOTS, MAP, IDEA and
  sound stay in the top bar). LOOK (a picture of your rabbit as dressed), SAY and "N OTHER RABBITS HERE", one panel open at a time
  above them (App's `panel`). On touch screens it sits above the D-pad and SAY is a round ♥ above the A button. Tapping your own
  rabbit on the map opens LOOK (`hitsRabbit`, tested); tapping elsewhere puts the panel away.
- **The talking tools** (always on). **The SAY fan** (`SayFan.tsx`, layout pure + tested in `src/game/sayFan.ts`): Q, SAY or the touch ♥
  opens the emotes in a ring around your rabbit, each always in the same place; a direction says
  that one (two at once for a diagonal; the rabbit doesn't walk while it's open), {A} the ♥ on the rabbit, {B} or Q again
  puts it away, or tap one; 1–9 say one straight away.
  **Quick replies** (`QuickReply.tsx`, rules pure + tested in `src/game/quickReply.ts`, which answer goes with which in
  `REPLIES`, `src/content/emotes.ts`): a rabbit within `REPLY_RANGE` says something and a lavender chip under your rabbit offers the
  answer for `REPLY_TIME` s; tap it, or {A} when nothing but rabbits is nearby (a door or a lemon keeps {A}). No chip for an answer
  to what you just said, so two rabbits never get stuck saying HI! back and forth.
  **Who's talking** (`tagAlpha` in `src/game/visitors.ts`, tested; drawn by the Visitors plugin): a rabbit that says
  something shows its name tag for `TALK_NAME_TIME` s wherever it is on screen, not just within `NAME_RANGE`, fading at the end.
  **Off-screen arrows** (`edgeSpot` in `src/game/visitors.ts`, tested; `edgeBubble` in the Visitors plugin): a rabbit out
  of view, within `EDGE_RANGE` tiles, that says something gets its bubble and name tag at the screen's edge on the line toward it,
  with an ink arrowhead pointing the way, for the same `TALK_NAME_TIME` s.
- `LookPicker.tsx` — the LOOK panel: fur, scarf and hat for your rabbit (rules in `src/game/look.ts`), each hat previewed on your rabbit.
- **`?open=` links** (`openLink.ts`, pure + tested; App acts on them through the same paths {A} takes): `?open=crow` /
  `garden` / `sundrop` (walks up and presses {A}: a plugin's id from `src/game/plugins/index.ts` → that plugin's own target, else
  any target by kind, key or name), `scene:<spot id>`, `arcade`,
  `arcade:<cabinet id>`, `ride:figure8|whirl`, `view:downtown`, `minigame:cone-catch`, `idea`, `spots`. The smoke test tries one of each kind.
- **Your pocket**: POCKET in the rabbit corner while a hunt is on (`PocketPanel.tsx`): what you've found, the rest as ???, and the
  hint to the next place (hunts: `src/game/CLAUDE.md`).
- **Your burrow**: BURROW in the rabbit corner (`BurrowPanel.tsx`), a dirt room with a shelf per kind. HUNTS: a badge for every
  hunt you finished (each hunt's `badge`), kept after the hunt ends, with outlines for the one that's on and ones you missed
  (`shelf`, `src/game/burrow.ts`). PLACES and DOINGS: every other badge, an outline with its hint and progress ("0/3") until
  earned (`badgeShelf`, `src/game/badges.ts`). All worked out from the pocket. Words in `src/content/burrow.ts` and
  `src/content/badges.ts`. **"New badge!"** (`BadgeToast.tsx`) pops up under the top bar for `TOAST_FOR` when a plugin calls
  `earn()`; clicking it opens the burrow. **Save my rabbit** at the bottom of the burrow (`SaveBox.tsx`, `useSave.ts`): GET A SAVE CODE (with COPY), or I HAVE A CODE for another device's; with a code, every pocket change
  and every look you pick is merged into the save and back (the look picked last wins: `pickLook` / `lookFromSave`, `src/game/look.ts`,
  tested in `lookSave.test.ts`) (`src/net/saves.ts`; the relay side, `relay/src/saves.ts`). Words: `SAVE` in `src/content/burrow.ts`.
- **App.tsx's helpers**: `FullScreen.tsx` (every screen that takes over the map: lazy, "Loading…", back to the map if it
  breaks), `HudButtons.tsx` (SPOTS, MAP, IDEA, sound), `usePelican.ts`, `mapLandmarks.ts` (tested); the relay's data as
  hooks in `src/net/useBoard.ts` (`useBoard`, `useBuiltWishes`); `?at=` is `startFromSearch` in `openLink.ts` (tested).
