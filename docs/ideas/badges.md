# Badges

A plan for badges beyond hunts: for places you've been and things you've done on the island. Each badge is a
thing in your pocket, shown on your burrow's shelf, earned by the plugin that knows you did it.

**Step 1 is built** (Dec 2026): `src/game/badges.ts`, `src/content/badges.ts`, the burrow's rows and "New badge!", with
Fairy Ring, Finisher, Cat Person and Mermaid Friend. Explorer waits for tiers. **Step 2, save my rabbit, is built**
too, behind the `save` switch until the relay is deployed with `/save` (relay/README.md, "Save my rabbit"). The rest of
this page is still the plan.

We start with what exists, then look at what NYT Games does, the plan itself, the first badges, and what we still
need to decide.

## What we have now

- **The pocket** (`src/game/pocket.ts`): a set of `<kind>:<id>` entries, each with when it was found, kept in this
  browser. Two pockets merge by combining them (`mergePockets`), which was built with "save my rabbit" in mind.
- **The burrow** (`src/game/burrow.ts`, `src/ui/BurrowPanel.tsx`): a shelf with one badge per hunt, worked out from
  the pocket. A hunt's badge is earned when all 9 finds are in it, and stays for keeps.
- **Counts** (`src/net/counts.ts`): anonymous, per day, of what people open. /admin/ shows them.

So a badge for something other than a hunt needs very little new. It needs a way to put it in the pocket, a list of
the badges, and a row for them on the shelf.

## What NYT Games does

NYT added badges to Wordle, Connections, Spelling Bee and Strands. The parts worth copying:

- **Awarded automatically.** There's no claiming step: you play, and a badge shows up.
- **Earned and unearned side by side.** Unearned badges show progress as a fraction ("3/5").
- **Tiers.** Streak badges run from 7 days to 750. Only your highest tier shows by default.
- **Permanent once earned.** Losing a streak doesn't take a badge back.
- **Event badges** for holidays and special puzzles.

Their badges live in a NYT account, which is why they follow you between devices. We don't have accounts and don't
want them (see "Keeping them" below).

Sources: [NYT help center](https://thenewyorktimeshelpcenter.helpjuice.com/360011158491-New-York-Times-Games/games-badges),
[Beebom's Wordle list](https://beebom.com/puzzle/wordle-badges-list/),
[Digital Trends](https://www.digitaltrends.com/gaming/you-can-now-flex-your-logophile-skills-with-achivement-badges-in-wordle/?rand=7105).

## The plan

### A badge is data

Every badge is listed in `src/content/badges.ts` (Mike's area), like hunts are:

```ts
{
  id: 'fairy-ring',              // stable: the pocket remembers it (never rename one that's live)
  kind: 'doing',                 // 'place' | 'doing' | 'event' (its row on the shelf)
  name: 'Fairy Ring',
  hint: 'Something waits in the middle of the woods.',  // shown while it's unearned
  earned: 'You found the middle of the Schmitz Preserve maze.',
  token: 'fairyRing',            // its 16×16 art in src/game/tokens.ts
  tiers?: [5, 10, 'all'],        // for a badge that grows (see Tiers)
  starts?: '…', ends?: '…',      // an event badge: earnable only between these (or by its switch)
}
```

### Earning one

The plugin that knows you did something awards the badge, inside its own `act()`, the same rule as {A}
(convention 7):

```ts
earn('fairy-ring')   // puts badge:fairy-ring in the pocket, once, and shows "New badge!"
```

App never hears about it. Some badges can be worked out from what's already saved instead, the way a hunt's badge
is worked out from its finds. Those get a rule in `src/game/badges.ts` and no `earn()` call.

### The badge API in code

`src/game/badges.ts` is the one front door, pure and tested:

- `earn(id)`: award a badge (once; the first time is kept).
- `badges(pocket, now)`: every badge with its state (earned, unearned with its progress, or hidden) and, for a
  tiered one, its tier.
- `progress(id, pocket)`: "7/12" for a badge that counts something.

This is an API inside the code, not a server. Plugins, the shelf and the tests all go through it.

### The moment

Earning a badge shows a short card under the top bar with its art, its name and the `earned` line, for a few
seconds (`BadgeToast.tsx`). It doesn't stop play, so it works the same whether the badge came with a dialog (the
maze) or mid-ride (the race). Clicking it opens BURROW.

### The shelf

BURROW gets a row per kind: Hunts, Places, Doings, Events.

- Earned badges show their art and the month ("FOUND DEC 2026"), as hunt badges do now.
- Unearned **place** and **doing** badges show as dark outlines with their hint and progress ("7/12"). That's a
  reason to go exploring.
- **Hunt** and **event** badges stay hidden until they're out, so nothing is spoiled. A hunt or event you missed
  shows "MISSED THIS ONE", as now.

### Tiers

One badge with levels instead of piles of badges: "Explorer" at 5 art spots, 10, then all of them. The shelf shows
the highest tier you've reached. Each tier is its own pocket entry (`badge:explorer-1`, `-2`, `-3`), so merging
pockets still works. One piece of art can serve every tier, with a border that changes color per tier: bronze,
silver, gold.

### Event badges

They use the same dates as hunts: written in the badge, or set by a switch on /admin/ (`badge:<id>`), with
`within()` deciding. An event badge pairs with a notice on the board ("Junction art walk this Saturday: there's a
badge for it").

### Keeping them

Badges live in the browser, like the pocket. Clearing site data, or a new phone, loses them. The more badges
there are, the more that matters, so badges and "save my rabbit" go together:

- The relay stores a pocket under a **save code** ("RABBIT-FERN-4821"), one small endpoint beside the notice board
  (same storage, no login).
- On a new device you type the code, and the two pockets merge (`mergePockets`).
- There are no accounts, emails or passwords. Anyone with your code can add to your pocket, which is harmless.

Nobody can be stopped from awarding themselves a badge, since the browser decides. With nothing at stake, that's
fine.

### How many earned each one

Earning a badge also sends an anonymous count (`badge:<id>`) like everything else people open. /admin/ can then
show what share of visitors earned each badge, and a badge card could say "12% of rabbits found this one". That's
the one network piece that comes almost free.

## The first badges

A small set to prove the idea. Each one needs Mike's art and a line, and that's the real cost.

| Badge | Kind | Earned by | Plugin |
|---|---|---|---|
| Explorer (3 tiers) | place | art spots visited: 5, 10, all | `artSpots` (it keeps visited spots in memory only, so they'd go in the pocket instead) |
| Fairy Ring | doing | reaching the middle of the forest maze | `forestMaze` |
| Finisher | doing | finishing the bike race (a second badge for the podium?) | `bikeRace` |
| Mermaid Friend | doing | talking to all three mermaids, 1/3 → 3/3 | `mermaids` |
| Cat Person | doing | petting Ham | `ham` |

Other ideas for later: all three viewfinders, Luna Park's gate, a Cone Catch score, the garden in all four
seasons (a gentle stand-in for streaks, which suit a daily word puzzle more than an art map).

## Still to decide

- **Show unearned outlines?** The plan shows them for places and doings, not for hunts and events. Mike may prefer
  everything to be a surprise.
- **The words.** "Badge", or something more Bear Island (a pin, a patch)?
- **Where your progress shows.** On the shelf only, or also a small "7/12" when you're near what counts?
- **Other rabbits seeing them.** A badge count or your best badge on your name tag needs a field on the visitors
  wire. Easy to add later, so not in the first version.

## Order of work

1. `src/game/badges.ts` + `src/content/badges.ts` with 3–4 badges, the "New badge!" card, rows on the shelf,
   and a test that every badge has art and words and something awards it.
2. Save my rabbit (the save code on the relay).
3. Badge counts on /admin/ and "N% of rabbits" on the card.
4. Tiers and event badges, once the basics have been out a while.
