/**
 * The map's idea box: "What would you love to add in the Garden in Sound?" With a `spot`, a note left at an art spot
 * instead ("Did you see it when it was up?"): labelled `note`, not `suggestion`, so it's never taken for an idea.
 *
 *   POST /   {"text": "...", "token": "<Turnstile token>", "name"?: "Sam", "street"?: "California Ave SW", "email"?: "sam@…",
 *             "spot"?: {"id": "rush-hour", "name": "Rush Hour"}}
 *         →  200 {"ok": true, "issue": 12}  |  4xx/5xx {"ok": false, "error": "..."}
 *
 * "Tell me when it's built": an email, if given, never goes into the (public) issue. It's kept in the
 * Waiting Durable Object (waiting.ts) after the issue is filed. Every hour (the cron trigger) the Worker
 * asks GitHub about each wish someone's waiting on; once one is closed as completed it emails Mike and
 * Jim who asked (notify.ts) and deletes the addresses. For /admin/ only (gardeninsound.website, behind
 * Cloudflare Access, checked again here with the relay's access.ts):
 *
 *   GET    /admin/api/wishes                       → {waiting: [{issue, emails, since}]}
 *   DELETE /admin/api/wishes?email=…[&issue=12]    forget an address (on one wish, or all)
 *
 * The newsletter list (letter.ts), until there's a newsletter to import it into: the idea box's
 * "letter" box (with an email), or the title screen's form, which checks the same way as the idea box:
 *
 *   POST /join  {"email": "...", "consent": 1, "token": "<Turnstile token>"}  →  200 {"ok": true}
 *   GET    /admin/api/letter                → {list: [{email, at, source, consent}]}
 *   DELETE /admin/api/letter?email=…        forget an address
 *
 * Checks the page's origin, the Turnstile token (a person filled this in) and a per-address
 * rate limit, then files the idea as a GitHub issue labelled `suggestion`, signed in as the
 * Garden in Sound Wishes GitHub App (so the author is `garden-in-sound-wishes[bot]`; the app can only touch
 * issues). Nothing here runs the text.
 */
import { EmailMessage } from 'cloudflare:email';
import { checkAccess, type AccessEnv } from '../../relay/src/access';
import { installationToken } from './githubApp';
import { check, issueFor, noteFor, previewOf } from './issue';
import { toTell, type Limits } from '../../relay/src/limits';
import { limitsMail } from './limitsMail';
import { decide, notifyMail, type GhIssueState } from './notify';
import { Waiting } from './waiting';
import { checkJoin } from './letter';
import { Letter } from './letterStore';
export { Waiting, Letter };

interface Env extends AccessEnv {
  ALLOWED_ORIGINS: string;
  GITHUB_REPO: string;
  GITHUB_APP_ID: string;
  GITHUB_INSTALLATION_ID: string;
  /** the app's private key, PKCS#8 PEM (secret) */
  GITHUB_APP_KEY: string;
  TURNSTILE_SECRET: string;
  /** tests point this at a local fake */
  GITHUB_API?: string;
  LIMIT?: { limit(o: { key: string }): Promise<{ success: boolean }> };
  WAITING: DurableObjectNamespace<Waiting>;
  LETTER: DurableObjectNamespace<Letter>;
  /** Cloudflare's send_email binding (free plan: only to addresses verified in the account) */
  NOTIFY?: SendEmail;
  /** who hears when a wish is built: comma-separated, each verified in Cloudflare Email Routing (a secret: never in git) */
  NOTIFY_TO?: string;
  /** the address it comes from, on a domain with Email Routing */
  NOTIFY_FROM?: string;
  /** the relay's `Limits` entrypoint (relay/src/index.ts): how close we are to Cloudflare's free limits */
  RELAY?: { limits(): Promise<Limits> };
  /** `open` skips the Access check: only ever `--var ACCESS_DEV:open` on wrangler dev (tests), never in wrangler.jsonc */
  ACCESS_DEV?: string;
}

const waiting = (env: Env) => env.WAITING.get(env.WAITING.idFromName('idea-box'));
const letter = (env: Env) => env.LETTER.get(env.LETTER.idFromName('list'));

/** Turnstile: a person filled this in */
async function human(env: Env, token: unknown, ip: string): Promise<boolean> {
  const verify = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body: new URLSearchParams({ secret: env.TURNSTILE_SECRET, response: typeof token === 'string' ? token : '', remoteip: ip }),
  });
  return !!((await verify.json().catch(() => ({}))) as { success?: boolean }).success;
}
const ghHeaders = (token: string) => ({ Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json', 'User-Agent': 'garden-wish' });
const appToken = (env: Env, api: string) => installationToken({ api, appId: env.GITHUB_APP_ID, installationId: env.GITHUB_INSTALLATION_ID, key: env.GITHUB_APP_KEY });

function originAllowed(origin: string | null, allowed: string): boolean {
  if (!origin) return false;
  return allowed.split(',').map((s) => s.trim()).filter(Boolean).some((p) => {
    const re = new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '[^/]*') + '$');
    return re.test(origin);
  });
}

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const path = new URL(req.url).pathname;
    if (path.startsWith('/admin/api/wishes') || path.startsWith('/admin/api/letter')) return adminRequest(req, env, path);
    if (path === '/__check' && env.ACCESS_DEV === 'open') {
      await Promise.all([checkWaiting(env), checkLimits(env)]); // tests run the hourly check on demand
      return new Response('checked\n');
    }
    const origin = req.headers.get('Origin');
    const ok = originAllowed(origin, env.ALLOWED_ORIGINS);
    const cors: Record<string, string> = ok ? { 'Access-Control-Allow-Origin': origin!, Vary: 'Origin' } : {};
    const reply = (status: number, data: object) =>
      new Response(JSON.stringify(data), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

    if (req.method === 'OPTIONS') {
      return new Response(null, {
        status: ok ? 204 : 403,
        headers: { ...cors, 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400' },
      });
    }
    if (req.method !== 'POST') return reply(405, { ok: false, error: 'POST only.' });
    if (!ok) return reply(403, { ok: false, error: 'Not from the map.' });

    let body: { token?: unknown };
    try {
      body = await req.json();
    } catch {
      return reply(400, { ok: false, error: 'Something went wrong sending that.' });
    }
    const ip = req.headers.get('CF-Connecting-IP') ?? 'unknown';

    // the title screen's "join the list"
    if (path === '/join') {
      const join = checkJoin(body);
      if (!join.ok) return reply(400, { ok: false, error: join.error });
      if (env.LIMIT && !(await env.LIMIT.limit({ key: ip })).success) return reply(429, { ok: false, error: 'That was a lot at once. Try again in a minute.' });
      if (!(await human(env, body.token, ip))) return reply(403, { ok: false, error: "We couldn't check you're a person. Try again." });
      // a PR preview (preview/) shares this Worker: its test sign-ups don't go on the real list
      if (previewOf(origin)) return reply(200, { ok: true, preview: true });
      try {
        await letter(env).add(join.email, 'title', join.consent);
      } catch (e) {
        console.log('letter', (e as Error).message);
        return reply(502, { ok: false, error: "The list is stuck right now. Try again later." });
      }
      return reply(200, { ok: true });
    }

    const idea = check(body);
    if (!idea.ok) return reply(400, { ok: false, error: idea.error });

    // Only well-formed ideas count, so fixing a too-short one doesn't use up your tries.
    if (env.LIMIT && !(await env.LIMIT.limit({ key: ip })).success) {
      return reply(429, { ok: false, error: 'That was a lot of ideas at once. Try again in a minute.' });
    }

    if (!(await human(env, body.token, ip))) return reply(403, { ok: false, error: "We couldn't check you're a person. Try again." });

    const api = env.GITHUB_API ?? 'https://api.github.com';
    let token: string;
    try {
      token = await installationToken({ api, appId: env.GITHUB_APP_ID, installationId: env.GITHUB_INSTALLATION_ID, key: env.GITHUB_APP_KEY });
    } catch (e) {
      console.log('github app', (e as Error).message);
      return reply(502, { ok: false, error: 'The idea box is stuck right now. Try again later.' });
    }
    const res = await fetch(`${api}/repos/${env.GITHUB_REPO}/issues`, {
      method: 'POST',
      headers: { ...ghHeaders(token), 'Content-Type': 'application/json' },
      body: JSON.stringify(idea.spot ? noteFor(idea.text, idea.spot, idea.name, previewOf(origin)) : issueFor(idea.text, idea.street, idea.name, previewOf(origin))),
    });
    if (!res.ok) {
      console.log('github', res.status, await res.text().catch(() => ''));
      return reply(502, { ok: false, error: "The idea box is stuck right now. Try again later." });
    }
    const issue = (await res.json()) as { number: number };
    // only now, with the issue filed, is the email kept: in the Durable Object, never on GitHub (an idea's: a note isn't "built")
    if (idea.email && !idea.spot) {
      try {
        await waiting(env).add(issue.number, idea.email);
      } catch (e) {
        console.log('waiting', (e as Error).message); // the idea is in; hearing back is a nicety
      }
      if (idea.letter && !previewOf(origin)) {
        try {
          await letter(env).add(idea.email, 'idea-box', idea.letter);
        } catch (e) {
          console.log('letter', (e as Error).message);
        }
      }
    }
    return reply(200, { ok: true, issue: issue.number });
  },

  /** every hour: has a wish someone's waiting on been built? are we close to one of Cloudflare's limits? */
  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil(checkWaiting(env));
    ctx.waitUntil(checkLimits(env));
  },
};

/** ask GitHub about each wish someone's waiting on; built → tell Mike and Jim, then forget the addresses */
async function checkWaiting(env: Env): Promise<void> {
  const store = waiting(env);
  const list = await store.list();
  if (!list.length) return;
  const api = env.GITHUB_API ?? 'https://api.github.com';
  const token = await appToken(env, api);
  for (const w of list.slice(0, 40)) {
    const r = await fetch(`${api}/repos/${env.GITHUB_REPO}/issues/${w.issue}`, { headers: ghHeaders(token) });
    const issue = r.ok ? ((await r.json()) as GhIssueState) : null;
    const what = decide(issue);
    if (what === 'dropped') await store.drop(w.issue);
    if (what !== 'built' || !issue) continue;
    if (await tellBuilt(env, w.issue, issue, w.emails)) await store.drop(w.issue);
  }
}

/** close to one of Cloudflare's free limits (relay/src/limits.ts)? tell Mike and Jim, once a day for each */
async function checkLimits(env: Env): Promise<void> {
  if (!env.RELAY) return;
  try {
    const now = await env.RELAY.limits();
    if ('error' in now) return console.log('limits', now.error);
    if (!toTell(now.limits, []).length) return;
    const store = waiting(env);
    // past a limit the store itself can fail: better the same email twice than none
    const told = await store.toldLimits(now.day).catch(() => [] as string[]);
    const over = toTell(now.limits, told);
    if (!over.length) return;
    if (await tell(env, 'close to a Cloudflare limit', (from, to) => limitsMail({ over, from, to }))) await store.tellLimits(now.day, over.map((l) => l.key));
  } catch (e) {
    console.log('limits', (e as Error).message);
  }
}

/** a built wish: who asked to hear (if it doesn't go through, the addresses wait for the next try) */
const tellBuilt = (env: Env, n: number, issue: GhIssueState, emails: string[]) =>
  tell(env, `wish #${n} built; ${emails.length} waiting`, (from, to) => notifyMail({ issue: n, title: issue.title, url: issue.html_url, emails, from, to }));

/** one email to each of NOTIFY_TO; true if it went to all of them. `what` is for the log */
async function tell(env: Env, what: string, mail: (from: string, to: string) => { raw: string }): Promise<boolean> {
  const to = (env.NOTIFY_TO ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  const from = env.NOTIFY_FROM ?? 'wishes@gardeninsound.website';
  if (!env.NOTIFY || !to.length) {
    console.log(`${what}, but NOTIFY / NOTIFY_TO aren't set up (wish/CLAUDE.md)`);
    return false;
  }
  try {
    for (const t of to) {
      await env.NOTIFY.send(new EmailMessage(from, t, mail(from, t).raw));
    }
    return true;
  } catch (e) {
    console.log('notify', (e as Error).message);
    return false;
  }
}

/** /admin/api/wishes (who's waiting to hear back) and /admin/api/letter (the newsletter list), for Mike and Jim only */
async function adminRequest(req: Request, env: Env, path: string): Promise<Response> {
  const dev = env.ACCESS_DEV === 'open';
  const headers: Record<string, string> = { 'Cache-Control': 'private, no-store', ...(dev ? { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, DELETE' } : {}) };
  if (dev && req.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (!dev) {
    const who = await checkAccess(req, env);
    if (!who.ok) return Response.json({ error: who.why }, { status: 401, headers });
  }
  if (path.startsWith('/admin/api/letter')) {
    const list = letter(env);
    if (req.method === 'DELETE') {
      const email = (new URL(req.url).searchParams.get('email') ?? '').trim().toLowerCase();
      if (!email) return Response.json({ error: 'which email?' }, { status: 400, headers });
      await list.forget(email);
    } else if (req.method !== 'GET') return Response.json({ error: 'expected GET or DELETE' }, { status: 405, headers });
    return Response.json({ list: await list.list() }, { headers });
  }
  const store = waiting(env);
  if (req.method === 'GET') return Response.json({ waiting: await store.list() }, { headers });
  if (req.method === 'DELETE') {
    const q = new URL(req.url).searchParams;
    const email = (q.get('email') ?? '').trim().toLowerCase();
    if (!email) return Response.json({ error: 'which email?' }, { status: 400, headers });
    const issue = q.get('issue') ? Number(q.get('issue')) : null;
    await store.forget(email, Number.isInteger(issue) ? issue : null);
    return Response.json({ waiting: await store.list() }, { headers });
  }
  return Response.json({ error: 'expected GET or DELETE' }, { status: 405, headers });
}
