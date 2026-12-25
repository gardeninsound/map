# bearisland-relay

The island's multiplayer relay: a Cloudflare Worker with one Durable Object per room. Each
rabbit keeps one WebSocket open to it, and it forwards messages to everyone else in the room.
It knows nothing about the game, and the rooms store nothing. The one thing kept is counts
(`src/stats.ts`, below). The wire protocol is documented at the top
of `src/net/relay.ts`.

Copied from the arcade's relay (github.com/vlandham/arcade `packages/relay`) in November 2026
and maintained here on its own, like `src/city/`. It runs in the gardeninsound Cloudflare
account (the one that holds gardeninsound.website), not the arcade's.

```
cd relay
npm install
npm run dev        # ws://127.0.0.1:8790 — open the site with ?relay=ws://127.0.0.1:8790
npm test           # protocol + origin checks against a real local workerd
npm run typecheck
npm run deploy     # to the account pinned by account_id in wrangler.jsonc
```

`ALLOWED_ORIGINS` in `wrangler.jsonc` lists the pages that may connect, so other sites can't
spend the free quota (the browser sets `Origin`; scripts can fake it, so it's a quota guard, not
authentication). On the free plan the limit that matters is Durable Object requests, about
100,000 a day; each incoming message counts 1/20. Rabbits send at most 5×/s and only while
moving, so that's roughly 100+ rabbit-hours of walking a day.

## Counts

A `Stats` Durable Object per app (`src/stats.ts`) keeps numbers per Seattle day, for the admin page:

- **visits**: rabbits from the live site (`COUNT_ORIGINS`; previews, dev and tests share the room but don't count)
  that joined the room that day, each once (a rabbit that steps out and back in,
  or reconnects, is the same visit). The random peer ids are held for the current day only, to
  tell them apart, and deleted when the day turns.
- **peak**: the most rabbits in the room at once that day.
- **opened**: how often each thing was opened, by key (`scene:gas-station-wall`, `crow`,
  `arcade:duck-scroller`), from the game's beacon (`src/net/counts.ts`: the live site only, once
  per thing per page load, never from a scripted browser).

```
POST /count/<appId>                       body: the key; allowed origins only; 204, or 400 for a bad key / a full day
GET  /admin/api/stats/<appId>/<roomId>    → { now, today, days: [{ day, visits, peak, opened: { key: n } }] }  (?days=30;
                                            Mike and Jim only, see "Admin access")
```

No names, no ids, no addresses are kept: a key and a count per day. Keys are `[a-z0-9:_-]{1,64}` and a
day holds at most `MAX_KEYS`, so made-up keys can't grow it. Counts older than `KEEP_DAYS` are dropped.
`npm test` checks visits, the peak, opened counts and the guards against a local workerd.

## Notice board

`src/board.ts` (pure, tested from the root `npm test`) and `src/noticeBoard.ts` (one `NoticeBoard` Durable Object per app):
the notices Mike and Jim post on /admin/ ("On the island now"), each with a headline, a few words, an optional place in
West Seattle and when it runs.

```
GET  /board/<appId>                 → {notices, switches}: no notice that's over; allowed origins; cached a minute. What the site reads.
GET  /admin/api/board/<appId>       → {notices, switches, updated_at, by}   (Mike and Jim only, see "Admin access")
PUT  /admin/api/board/<appId>       body {notices?, switches?}: replaces either or both, keeps what isn't sent; checked by
                                    normalizeBoard / normalizeSwitches (400 + {error} in words)
```

At most 30 notices. The admin copy records who saved it last (their Access email); the public copy never does.

**Switches** live beside the notices (`src/switches.ts`, pure and tested): features turned on or off by date from
/admin/ without a deploy. Each is `{key, on, starts, ends}`; `on` between its dates (either open), or off. Once a
feature has a switch it decides instead of the feature's code; `?on=key` / `?off=key` on the site beat both. At most
40. The site's side, and which features have one: `src/net/switches.ts`.

## Traffic

`GET /admin/api/traffic` returns Cloudflare's own numbers for the whole site, for the admin page: everyone who loads
gardeninsound.website (it goes through Cloudflare), including people who never press start. `src/traffic.ts`
asks Cloudflare's GraphQL Analytics API for two datasets:

- **the zone**: unique visitors, page views and requests per day for 30 days (Cloudflare's UTC days).
- **Web Analytics** (Cloudflare's cookie-free page beacon): over the last 7 days, the top referring sites,
  pages, countries and devices, by visits.

The answer is cached 10 minutes (1 minute while something's wrong), so Cloudflare gets asked a few times an
hour at most. Until it's set up, each half says what's missing. To set it up:

1. **Turn on Web Analytics**: Cloudflare dashboard → Web Analytics → Add a site → gardeninsound.website.
   Since the site goes through Cloudflare, pick the automatic setup; no code change. Copy its **site tag**.
2. Put the site tag in `wrangler.jsonc` as `CF_SITE_TAG` (`CF_ACCOUNT_ID` and `CF_ZONE_ID` are already there; the
   zone ID is on the dashboard's gardeninsound.website → Overview page).
3. **Make a token**: My Profile → API Tokens → Create Token → Custom, with **Account › Account Analytics › Read**
   and **Zone › Analytics › Read** (the gardeninsound account and zone only). Then, in `relay/`:
   `npx wrangler secret put CF_API_TOKEN` and paste it. It lives in Cloudflare only, never in git.
4. `npm run deploy`, then open https://gardeninsound.website/admin/.

## Limits

`GET /admin/api/limits`: how much of Cloudflare's free plan the whole account has used today (UTC), and the busiest of
the last 7 days, for the "Cloudflare limits" card on /admin/: Durable Object requests, time and rows, and Worker requests.
`src/limits.ts` (tested) holds the limits (`FREE`) and reads the use with the same token as the traffic; cached 5 minutes.
The idea box Worker asks for the same numbers every hour, over the `Limits` entrypoint (only Workers in the account can
call it), and emails Mike and Jim when one passes `WARN_AT` (90%). On Workers Paid, change `FREE`.

## Save my rabbit

A visitor's pocket (hunt finds, badges) kept under a **save code** like `FERN-ALKI-4821`, so it follows them to another
device. No accounts: the code is the key, and anyone with it can read and add to that pocket (finds and badges only,
nothing personal). Rules in `src/saves.ts` (pure, tested, shared with the site); one `SavedPocket` Durable Object per
code (`src/savedPocket.ts`, migration v4).

    POST /save/<appId>          body {pocket, look?}  → {code, pocket, look}: a new save
    GET  /save/<appId>/<code>                         → {pocket, look}, or 404
    PUT  /save/<appId>/<code>   body {pocket, look?}  → {pocket, look}: merged in (everything in either, each at its
                                                         first finding; the look picked last wins)

`look` is `{code, at}`: the rabbit's look as one number (`lookCode`, `src/game/look.ts`) and when it was picked;
null until one is sent.

From `ALLOWED_ORIGINS` only, never cached, at most 1000 things and 64 KB. The site shows it at the bottom of the burrow.
Deploy relay changes before the site that needs them (`npm run deploy`). `npm test` here covers it end to end.

## Admin access

The admin page and its numbers are for Mike and Jim only. **Cloudflare Access** (Zero Trust, free for up to
50 people) puts a login in front of `gardeninsound.website/admin/`: you type your email, and if it's on the
list Cloudflare sends a one-time code. The numbers are served at `gardeninsound.website/admin/api/*` (a route
of this Worker on the site's zone, `wrangler.jsonc`), so the same login covers them, and `src/access.ts`
checks every request's signed Access token again (`Cf-Access-Jwt-Assertion`: the team's key, this
application, not expired). Until `ACCESS_TEAM` and `ACCESS_AUD` are set, `/admin/api/` answers "locked".
There's no public `/stats` or `/traffic`; the game's `POST /count` stays open.

To set it up (or add someone):
1. Cloudflare dashboard → **Zero Trust** (first time: pick a team name and the Free plan).
2. Access → Applications → **Add an application** → Self-hosted. Domain `gardeninsound.website`, path `admin`.
3. A policy: Action **Allow**, Include → **Emails** → Mike's and Jim's. Login method: One-time PIN.
4. Copy the application's **Audience (AUD) tag** (its Overview) and the team domain (`<team>.cloudflareaccess.com`,
   Settings → Custom pages) into `ACCESS_AUD` and `ACCESS_TEAM`, then `npm run deploy`.

To try the page locally with a local relay: `npx wrangler dev --var ACCESS_DEV:open`, then open
`/admin/?stats=http://127.0.0.1:8790/admin/api/stats/bearisland/island&traffic=http://127.0.0.1:8790/admin/api/traffic`.
Never put `ACCESS_DEV` in `wrangler.jsonc` (`src/access.test.ts` fails if you do).
