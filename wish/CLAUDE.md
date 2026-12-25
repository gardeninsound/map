# wish/ — the idea box's Worker

The site's ✿ IDEA box (`src/ui/IdeaBox.tsx`) posts here
(wish.gardeninsound.website, gardeninsound Cloudflare account). The Worker checks origin + a
Cloudflare Turnstile token + 3 ideas/min per address, then files a GitHub issue labelled
`suggestion` on the public repo (mentions defused; formatting pure + tested in
`wish/src/issue.ts`, run by the root `npm test`; `cd wish && npm test` runs the Worker against a
fake GitHub). Issues are filed by the org's **Garden in Sound Wishes GitHub App**
(github.com/apps/garden-in-sound-wishes, Issues: write only) so they show as `garden-in-sound-wishes[bot]`:
`wish/src/githubApp.ts` signs a JWT with the app key and caches an installation token. App and
installation ids are vars in `wish/wrangler.jsonc`; secrets: `TURNSTILE_SECRET`, `GITHUB_APP_KEY`
(PKCS#8 PEM). `?wish=http://127.0.0.1:8791` points the site at `npm run dev` in wish/ (Turnstile's
test key is used for a local Worker).

## Notes at the spots

The same `POST /` with a `spot` (`{id, name}`) is a note left at an art spot ("Did you see it when it was up?", the map's
✎ LEAVE A NOTE): filed as `Note at <spot>: …`, labelled **`note`** (not `suggestion`), the spot's id kept in the body as
`<!-- spot: <id> -->` (`noteFor`, `src/issue.ts`, tested). No email is kept for a note. The label must exist on the repo.

## "Tell me when it's built"

The idea box has an optional email field. The address **never goes into the issue** (the repo is public; `issue.test.ts`
and `test.mjs` check it): after the issue is filed, the Worker keeps `issue → email` in the `Waiting` Durable Object
(`src/waiting.ts`). Every hour (cron `17 * * * *`) it asks GitHub about each wish someone's waiting on (`decide` in
`src/notify.ts`): closed as **completed** → it emails Mike and Jim who asked (`notifyMail`), with a "Write to them" link for each that opens
the note to them ready to send (`replyFor`, its words), and deletes those addresses;
closed any other way → deleted quietly; open → waits (at most `KEEP_DAYS`). Mike and Jim see the list, and can forget an
address, on /admin/ (under each wish in "Wishes waiting in the idea box"), served at `gardeninsound.website/admin/api/wishes` behind Cloudflare Access
(checked again with `relay/src/access.ts`).

Cloudflare's free plan sends email only to addresses verified in the account, so the email goes to Mike and Jim, who write
to the wishers themselves. (On Workers Paid, `notifyMail` could go to the wishers directly.) The site also tells the wisher on
their next visit, with no email at all: the browser remembers its wishes and reads the story log (`src/net/myWishes.ts`).

To set up the email (once; until then addresses wait and show on /admin/, and the log says what's missing):
1. Cloudflare dashboard → gardeninsound.website → **Email → Email Routing**. If the domain already receives mail somewhere
   else, check first: turning on Email Routing sets its MX records.
2. **Destination addresses** → add Mike's and Jim's; each clicks the link Cloudflare sends.
3. `cd wish && npx wrangler secret put NOTIFY_TO` → both addresses, comma-separated (a secret, so they stay out of git).
4. `npm run deploy`. `NOTIFY_FROM` (`wishes@gardeninsound.website`) is in `wrangler.jsonc`.

`npm test` here runs the whole loop locally (`ACCESS_DEV=open`, a fake GitHub, wrangler's local email); `/__check` runs the
hourly check on demand, only when `ACCESS_DEV=open`.

## Close to a Cloudflare limit

The same hourly check asks the relay how much of Cloudflare's free plan we've used today (the `RELAY` service binding →
`relay/src/limits.ts`), and emails Mike and Jim (`NOTIFY_TO`) when a limit passes 90%, once a day for each (`checkLimits` in
`src/index.ts`; words in `src/limitsMail.ts`, tested). Deploy the relay before this Worker: the binding needs its `Limits` entrypoint.

## The newsletter list

"Tell me when the next weird thing happens": addresses kept here until there's a newsletter (Substack, Buttondown…) to import
them into. People join from the title screen (`src/ui/JoinList.tsx`, `POST /join`, Turnstile and the rate limit as for ideas) or
with the box under the idea box's email (`letter` in the idea's POST). Kept in the `Letter` Durable Object (`src/letterStore.ts`;
rules in `src/letter.ts`, tested), never in an issue or a log. Each address keeps its consent record: when, where (`title` /
`idea-box`) and the version of the words they saw (`CONSENT` in `src/content/letter.ts`: a wording, once live, never changes; a
new one is a new version). Sign-ups from a PR preview say ok and keep nothing. /admin/ ("The list", served at
`gardeninsound.website/admin/api/letter`, behind Access) shows the count, the addresses with forget, and **download CSV**
(email, joined, where, consent version and words) to import. After importing, forget them here so the list lives in one place.
"Tell me when it's built" addresses are not on the list unless the box was ticked.
