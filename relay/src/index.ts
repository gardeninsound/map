import { DurableObject, WorkerEntrypoint } from 'cloudflare:workers';
import { Stats, type StatsReply } from './stats';
import { checkAccess, type AccessEnv } from './access';
import { readTraffic, TRAFFIC_TTL, type TrafficEnv } from './traffic';
import { LIMITS_TTL, readLimits, type Limits as LimitsReply } from './limits';
import { normalizeBoard, publicNotices } from './board';
import { normalizeSwitches } from './switches';
import { NoticeBoard } from './noticeBoard';
import { SavedPocket } from './savedPocket';
import { cleanLook, cleanPocket, CODE, makeCode, POCKET_LIMIT } from './saves';
export { Stats, NoticeBoard, SavedPocket };

/**
 * The arcade's relay: one Durable Object per room, holding a WebSocket per
 * player and forwarding each player's messages to the others. It knows
 * nothing about any game and stores nothing. The wire protocol is shared
 * with `packages/net/src/relay.ts`:
 *
 *   connect   wss://<host>/room/<appId>/<roomId>?id=<peerId>
 *   client →  {"t": type, "d": data, "to"?: peerId}   (or the text "ping")
 *   server →  {"k":"peers","ids":[...]}              once, on connect
 *             {"k":"join","id":...} / {"k":"leave","id":...}
 *             {"k":"msg","from":...,"t":...,"d":...}
 *
 * `&watch=1` on connect only watches (the /overview/ page): it hears everyone and can say nothing, takes no
 * player's place, and isn't a visit. Players hear it join, like anyone, so that they greet it with where they are.
 *
 * Sockets use the hibernation API, so a quiet room costs nothing, and
 * "ping" is answered by the runtime itself without waking the object.
 *
 * Counts (src/stats.ts, one Stats object per app), the only thing kept:
 *
 *   POST /count/<appId>            body: a key like `scene:gas-station-wall` (the game's beacon)
 *   GET  /board/<appId>            → {notices, switches}: the notice board, nothing that's over (src/board.ts), and
 *                                    the switches (src/switches.ts), cached a minute
 *
 * and for the admin page only, at gardeninsound.website/admin/api/ (a route on the site's zone, behind
 * Cloudflare Access; every request's Access token is checked again here, src/access.ts):
 *
 *   GET  /admin/api/stats/<appId>/<roomId>   → {now, days: [{day, visits, peak, opened: {key: n}}]}, ?days=30
 *   GET  /admin/api/traffic                  → the site's traffic from Cloudflare (src/traffic.ts), cached 10 minutes
 *   GET  /admin/api/limits                   → how close we are to Cloudflare's free limits (src/limits.ts), cached 5 minutes
 *   GET  /admin/api/board/<appId>            → the whole notice board, {notices, updated_at, by}
 *   PUT  /admin/api/board/<appId>            body {notices?, switches?}: replace either or both (checked by normalizeBoard
 *                                            and normalizeSwitches; 400 with {error} if not); what isn't sent is kept
 *
 * A room tells its app's Stats about each rabbit that joins from COUNT_ORIGINS (the live site). Numbers per day only; see stats.ts.
 *
 * Dead sockets are swept: while anyone is connected, an alarm every SWEEP_MS
 * closes sockets that have sent nothing (not even a "ping") for STALE_MS, and
 * tells everyone they left. That catches a laptop that slept or a phone whose
 * browser was killed, which never send a close. Live pages ping every 25 s.
 */

export interface Env extends TrafficEnv, AccessEnv {
  /** `open` skips the Access check: only ever `--var ACCESS_DEV:open` on wrangler dev, never in wrangler.jsonc */
  ACCESS_DEV?: string;
  ROOMS: DurableObjectNamespace<Room>;
  STATS: DurableObjectNamespace<Stats>;
  BOARD: DurableObjectNamespace<NoticeBoard>;
  SAVES: DurableObjectNamespace<SavedPocket>;
  /** Comma-separated allowed page origins, `*` as wildcard. Empty allows any. */
  ALLOWED_ORIGINS?: string;
  /** Comma-separated page origins whose rabbits count as visits (the live site; previews, dev and tests don't). Empty counts none. */
  COUNT_ORIGINS?: string;
  /** Most players in one room (default 64). */
  MAX_PEERS?: string;
  /** a socket silent this long (ms) is dropped (default 90 s) */
  STALE_MS?: string;
  /** how often to look (ms, default 30 s) */
  SWEEP_MS?: string;
}

/** Bigger messages are dropped: games send small state, not files. */
const MAX_MESSAGE = 16 * 1024;
/** Close codes the client understands (4000–4999 are free for apps). */
const CLOSE_REPLACED = 4000;
const CLOSE_FULL = 4001;
const CLOSE_STALE = 4002;
/** the tag on a socket that only watches (not a possible peer id) */
const WATCH = '!watch';
/** most watching one room */
const MAX_WATCHERS = 200;

const NAME = /^[A-Za-z0-9_-]{1,64}$/;
const PEER_ID = /^[A-Za-z0-9]{4,32}$/;

function originAllowed(origin: string | null, allowed: string | undefined): boolean {
  const patterns = (allowed ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (patterns.length === 0) return true;
  if (!origin) return false;
  return patterns.some((p) => {
    const re = new RegExp(`^${p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
    return re.test(origin);
  });
}

export default {
  async fetch(request, env, ctx): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/') return new Response('arcade relay\n');
    const counted = /^\/count\/([^/]+)$/.exec(url.pathname);
    if (counted) return countRequest(request, env, decodeURIComponent(counted[1]!));
    const board = /^\/board\/([^/]+)$/.exec(url.pathname);
    if (board) return boardRequest(request, env, decodeURIComponent(board[1]!));
    const save = /^\/save\/([^/]+)(?:\/([^/]+))?$/.exec(url.pathname);
    if (save) return saveRequest(request, env, decodeURIComponent(save[1]!), save[2] ? decodeURIComponent(save[2]) : null);
    if (url.pathname.startsWith('/admin/api/')) return adminRequest(request, env, ctx, url);
    const m = /^\/room\/([^/]+)\/([^/]+)$/.exec(url.pathname);
    const appId = m ? decodeURIComponent(m[1]!) : '';
    const roomId = m ? decodeURIComponent(m[2]!) : '';
    if (!NAME.test(appId) || !NAME.test(roomId)) return new Response('not found\n', { status: 404 });
    if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') {
      return new Response('expected a websocket\n', { status: 426 });
    }
    if (!originAllowed(request.headers.get('Origin'), env.ALLOWED_ORIGINS)) {
      return new Response('origin not allowed\n', { status: 403 });
    }
    if (!PEER_ID.test(url.searchParams.get('id') ?? '')) return new Response('bad peer id\n', { status: 400 });
    const stub = env.ROOMS.get(env.ROOMS.idFromName(`${appId}/${roomId}`));
    return stub.fetch(request);
  },
} satisfies ExportedHandler<Env>;

/**
 * For the idea box Worker's hourly check (its RELAY binding, wish/wrangler.jsonc). A named entrypoint has no
 * public address: only Workers in this account can call it, so it needs no Access check, and the token stays here.
 */
export class Limits extends WorkerEntrypoint<Env> {
  limits(): Promise<LimitsReply> {
    return readLimits(this.env);
  }
}

/** the admin page's numbers: for the signed-in browser only, never kept by anything in between */
const PRIVATE = { 'Cache-Control': 'private, no-store' };
/** `wrangler dev --var ACCESS_DEV:open` (the relay's tests, a local admin page) skips the check; never set it in wrangler.jsonc */
const devOpen = (env: Env) => env.ACCESS_DEV === 'open';

/** /admin/api/*: only for someone Cloudflare Access let in (src/access.ts) */
async function adminRequest(request: Request, env: Env, ctx: ExecutionContext, url: URL): Promise<Response> {
  const dev = devOpen(env);
  const headers: Record<string, string> = dev
    ? { ...PRIVATE, 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, PUT', 'Access-Control-Allow-Headers': 'Content-Type' }
    : PRIVATE;
  if (dev && request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  let email: string | null = dev ? 'dev' : null;
  if (!dev) {
    const who = await checkAccess(request, env);
    if (!who.ok) return Response.json({ error: who.why }, { status: 401, headers });
    email = who.email;
  }
  const edit = /^\/admin\/api\/board\/([^/]+)$/.exec(url.pathname);
  if (edit) return boardEdit(request, env, decodeURIComponent(edit[1]!), email, headers);
  if (url.pathname === '/admin/api/traffic') {
    return cachedRequest({ request, ctx, headers, name: 'traffic', ttl: TRAFFIC_TTL, read: () => readTraffic(env), bad: (t) => 'error' in t.zone || 'error' in t.web });
  }
  if (url.pathname === '/admin/api/limits') {
    return cachedRequest({ request, ctx, headers, name: 'limits', ttl: LIMITS_TTL, read: () => readLimits(env), bad: (l) => 'error' in l });
  }
  const asked = /^\/admin\/api\/stats\/([^/]+)\/([^/]+)$/.exec(url.pathname);
  if (asked) return statsRequest(env, decodeURIComponent(asked[1]!), decodeURIComponent(asked[2]!), url, headers);
  return Response.json({ error: 'not found' }, { status: 404, headers });
}

/** the notice board for the site: public, nothing that's over, cached a minute (pages and Cloudflare) */
async function boardRequest(request: Request, env: Env, appId: string): Promise<Response> {
  if (request.method !== 'GET') return new Response('expected a GET\n', { status: 405 });
  if (!NAME.test(appId)) return new Response('not found\n', { status: 404 });
  const origin = request.headers.get('Origin');
  const cors: Record<string, string> = origin && originAllowed(origin, env.ALLOWED_ORIGINS) ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' } : {};
  const board = await env.BOARD.get(env.BOARD.idFromName(appId)).read();
  return Response.json({ notices: publicNotices(board.notices, Date.now()), switches: board.switches }, { headers: { ...cors, 'Cache-Control': 'public, max-age=60' } });
}

/** /admin/api/board/<appId>: read the whole board, or replace it */
async function boardEdit(request: Request, env: Env, appId: string, email: string | null, headers: Record<string, string>): Promise<Response> {
  if (!NAME.test(appId)) return Response.json({ error: 'not found' }, { status: 404, headers });
  const store = env.BOARD.get(env.BOARD.idFromName(appId));
  if (request.method === 'GET') return Response.json(await store.read(), { headers });
  if (request.method !== 'PUT') return Response.json({ error: 'expected GET or PUT' }, { status: 405, headers });
  const body = await request.text();
  if (body.length > 64 * 1024) return Response.json({ error: 'too big' }, { status: 413, headers });
  let input: unknown;
  try {
    input = JSON.parse(body);
  } catch {
    return Response.json({ error: 'not JSON' }, { status: 400, headers });
  }
  // each editor on /admin/ sends its own part; what isn't sent stays as it was
  const sent = (input ?? {}) as { notices?: unknown; switches?: unknown };
  if (sent.notices === undefined && sent.switches === undefined) return Response.json({ error: 'expected { notices } or { switches }' }, { status: 400, headers });
  const was = await store.read();
  const checked = sent.notices === undefined ? { ok: true as const, notices: was.notices } : normalizeBoard(input);
  if (!checked.ok) return Response.json({ error: checked.why }, { status: 400, headers });
  const switches = sent.switches === undefined ? { ok: true as const, switches: was.switches } : normalizeSwitches(sent.switches);
  if (!switches.ok) return Response.json({ error: switches.why }, { status: 400, headers });
  return Response.json(await store.write(checked.notices, switches.switches, email), { headers });
}

/**
 * Save my rabbit (src/saves.ts): POST /save/<appId> {pocket, look?} starts a save and answers {code, pocket, look};
 * GET /save/<appId>/<code> reads one; PUT /save/<appId>/<code> {pocket, look?} merges them in and answers the whole save
 * (`look` is null until one is sent; the newest look wins).
 * From allowed pages only; never cached.
 */
async function saveRequest(request: Request, env: Env, appId: string, code: string | null): Promise<Response> {
  const origin = request.headers.get('Origin');
  const allowed = originAllowed(origin, env.ALLOWED_ORIGINS);
  const headers: Record<string, string> = {
    'Cache-Control': 'no-store',
    ...(origin && allowed ? { 'Access-Control-Allow-Origin': origin, Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET, POST, PUT', 'Access-Control-Allow-Headers': 'Content-Type' } : {}),
  };
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });
  if (!allowed) return Response.json({ error: 'origin not allowed' }, { status: 403, headers });
  if (!NAME.test(appId) || (code !== null && !CODE.test(code))) return Response.json({ error: 'not found' }, { status: 404, headers });
  const at = (c: string) => env.SAVES.get(env.SAVES.idFromName(`${appId}/${c}`));

  if (request.method === 'GET' && code) {
    const store = at(code);
    const pocket = await store.read();
    return pocket ? Response.json({ pocket, look: await store.look() }, { headers }) : Response.json({ error: 'no rabbit saved under that code' }, { status: 404, headers });
  }
  if (request.method !== (code ? 'PUT' : 'POST')) return Response.json({ error: code ? 'expected GET or PUT' : 'expected POST' }, { status: 405, headers });
  const body = await request.text();
  if (body.length > 64 * 1024) return Response.json({ error: 'too big' }, { status: 413, headers });
  let sent: unknown;
  try {
    sent = JSON.parse(body);
  } catch {
    return Response.json({ error: 'not JSON' }, { status: 400, headers });
  }
  const pocket = cleanPocket((sent as { pocket?: unknown } | null)?.pocket);
  const look = cleanLook((sent as { look?: unknown } | null)?.look);
  const cap = (p: Record<string, string>) => Object.fromEntries(Object.entries(p).slice(0, POCKET_LIMIT));

  if (code) {
    const store = at(code);
    if (!(await store.read())) return Response.json({ error: 'no rabbit saved under that code' }, { status: 404, headers });
    return Response.json({ pocket: cap(await store.merge(pocket)), look: await store.mergeLook(look) }, { headers });
  }
  // a new code nobody has yet (a few tries; there are 10 million)
  const rand = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
  for (let i = 0; i < 5; i++) {
    const fresh = makeCode(rand);
    const store = at(fresh);
    if (await store.read()) continue;
    return Response.json({ code: fresh, pocket: cap(await store.merge(pocket)), look: await store.mergeLook(look) }, { headers });
  }
  return Response.json({ error: 'try again' }, { status: 503, headers });
}

/** the game's beacon: one key, from an allowed page */
async function countRequest(request: Request, env: Env, appId: string): Promise<Response> {
  if (request.method !== 'POST') return new Response('expected a POST\n', { status: 405 });
  if (!NAME.test(appId)) return new Response('not found\n', { status: 404 });
  if (!originAllowed(request.headers.get('Origin'), env.ALLOWED_ORIGINS)) return new Response('origin not allowed\n', { status: 403 });
  const key = (await request.text()).trim().slice(0, 80);
  const ok = await env.STATS.get(env.STATS.idFromName(appId)).count(key);
  return new Response(null, { status: ok ? 204 : 400 });
}

/** something read from Cloudflare, asked at most every `ttl` seconds (the Workers cache) */
async function cachedRequest<T extends object>(o: { request: Request; ctx: ExecutionContext; headers: Record<string, string>; name: string; ttl: number; read: () => Promise<T>; bad: (body: T) => boolean }): Promise<Response> {
  // keyed on a URL nobody can ask for directly; only reached after the Access check
  const key = new Request(new URL(`/__${o.name}-cache`, o.request.url).toString());
  const cache = (caches as unknown as { default: Cache }).default;
  const hit = await cache.match(key);
  if (hit) return new Response(hit.body, { headers: { ...o.headers, 'Content-Type': 'application/json' } });
  const body = await o.read();
  // an answer with a problem in it is kept only a minute, so a fix (the token set) shows soon
  const ttl = o.bad(body) ? 60 : o.ttl;
  o.ctx.waitUntil(cache.put(key, Response.json(body, { headers: { 'Cache-Control': `public, max-age=${ttl}` } })));
  return Response.json(body, { headers: o.headers });
}

async function statsRequest(env: Env, appId: string, roomId: string, url: URL, headers: Record<string, string>): Promise<Response> {
  if (!NAME.test(appId) || !NAME.test(roomId)) return Response.json({ error: 'not found' }, { status: 404, headers });
  const days = Number(url.searchParams.get('days')) || 30;
  const [now, counts] = await Promise.all([
    env.ROOMS.get(env.ROOMS.idFromName(`${appId}/${roomId}`)).online(),
    env.STATS.get(env.STATS.idFromName(appId)).stats(days),
  ]);
  const body: StatsReply & { now: number } = { ...counts, now };
  return Response.json(body, { headers });
}

export class Room extends DurableObject<Env> {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    this.ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  /** how many rabbits are in the room now (for /stats) */
  online(): number {
    return this.peerIds().length;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const id = url.searchParams.get('id')!;
    const appId = decodeURIComponent(url.pathname.split('/')[2] ?? '');
    const { 0: client, 1: server } = new WebSocketPair();
    const watch = url.searchParams.get('watch') === '1';
    this.ctx.acceptWebSocket(server, watch ? [id, WATCH] : [id]);

    // The same peer reconnecting (after a network blip) replaces its old
    // socket. Everyone sees it leave and rejoin, which re-runs the hello
    // handshake that host election depends on.
    const stale = this.ctx.getWebSockets(id).filter((ws) => ws !== server);
    if (stale.length > 0) {
      for (const ws of stale) this.close(ws, CLOSE_REPLACED, 'replaced');
      this.broadcast({ k: 'leave', id }, server);
    }

    server.serializeAttachment({ seen: Date.now() });
    await this.sweepLater();

    const others = this.peerIds().filter((p) => p !== id);
    const watchers = this.watchers(server);
    const max = Number(this.env.MAX_PEERS) || 64;
    if (watch ? watchers.length >= MAX_WATCHERS : others.length >= max) {
      this.close(server, CLOSE_FULL, 'room full');
    } else if (watch) {
      server.send(JSON.stringify({ k: 'peers', ids: others }));
      const out = JSON.stringify({ k: 'join', id });
      for (const s of this.ctx.getWebSockets()) if (s !== server && !this.isWatch(s)) this.sendRaw(s, out);
    } else {
      // a player greets the watchers too, so they're in its list
      server.send(JSON.stringify({ k: 'peers', ids: [...others, ...watchers.map((w) => this.idOf(w))] }));
      this.broadcast({ k: 'join', id }, server);
      // counted for the day (stats.ts); a count that fails never stops a rabbit joining
      const live = !!this.env.COUNT_ORIGINS && originAllowed(request.headers.get('Origin'), this.env.COUNT_ORIGINS);
      if (stale.length === 0 && appId && live) {
        try {
          await this.env.STATS.get(this.env.STATS.idFromName(appId)).visit(id, others.length + 1);
        } catch {
          // best effort
        }
      }
    }
    return new Response(null, { status: 101, webSocket: client });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer): Promise<void> {
    // a socket the sweep already dropped (its owner may not have noticed yet) is ignored
    if (ws.readyState !== WebSocket.OPEN || typeof message !== 'string' || message.length > MAX_MESSAGE || this.isWatch(ws)) return;
    let msg: { t?: unknown; d?: unknown; to?: unknown };
    try {
      msg = JSON.parse(message);
    } catch {
      return;
    }
    if (typeof msg !== 'object' || msg === null || typeof msg.t !== 'string') return;
    ws.serializeAttachment({ seen: Date.now() });
    const out = JSON.stringify({ k: 'msg', from: this.idOf(ws), t: msg.t, d: msg.d ?? null });
    const targets = typeof msg.to === 'string' ? this.ctx.getWebSockets(msg.to) : this.ctx.getWebSockets();
    for (const s of targets) if (s !== ws) this.sendRaw(s, out);
  }

  async webSocketClose(ws: WebSocket, code: number, reason: string): Promise<void> {
    this.close(ws, code === 1005 || code === 1006 ? 1000 : code, reason);
    this.dropped(ws);
  }

  async webSocketError(ws: WebSocket): Promise<void> {
    this.dropped(ws);
  }

  /** Start the sweep if it isn't running. */
  private async sweepLater(): Promise<void> {
    if ((await this.ctx.storage.getAlarm()) === null) {
      await this.ctx.storage.setAlarm(Date.now() + (Number(this.env.SWEEP_MS) || 30_000));
    }
  }

  /** The sweep: drop sockets that have gone silent, and keep sweeping while anyone's here. */
  async alarm(): Promise<void> {
    const now = Date.now();
    const stale = Number(this.env.STALE_MS) || 90_000;
    let open = 0;
    for (const ws of this.ctx.getWebSockets()) {
      if (ws.readyState !== WebSocket.OPEN) continue;
      const msg = (ws.deserializeAttachment() as { seen?: number } | null)?.seen ?? 0;
      const ping = this.ctx.getWebSocketAutoResponseTimestamp(ws)?.getTime() ?? 0;
      if (now - Math.max(msg, ping) > stale) {
        this.close(ws, CLOSE_STALE, 'silent too long');
        this.dropped(ws);
      } else open++;
    }
    if (open > 0) await this.ctx.storage.setAlarm(now + (Number(this.env.SWEEP_MS) || 30_000));
  }

  /** A socket is gone: tell the others, unless the same peer is still connected on a newer one. */
  private dropped(ws: WebSocket): void {
    const id = this.idOf(ws);
    const stillHere = this.ctx.getWebSockets(id).some((s) => s !== ws && s.readyState === WebSocket.OPEN);
    if (!stillHere) this.broadcast({ k: 'leave', id }, ws);
  }

  private isWatch(ws: WebSocket): boolean {
    return this.ctx.getTags(ws).includes(WATCH);
  }

  /** the open sockets that only watch, but `except` */
  private watchers(except?: WebSocket): WebSocket[] {
    return this.ctx.getWebSockets(WATCH).filter((ws) => ws !== except && ws.readyState === WebSocket.OPEN);
  }

  private idOf(ws: WebSocket): string {
    return this.ctx.getTags(ws)[0] ?? '';
  }

  /** the players here (not those only watching) */
  private peerIds(): string[] {
    const ids = new Set<string>();
    for (const ws of this.ctx.getWebSockets()) if (ws.readyState === WebSocket.OPEN && !this.isWatch(ws)) ids.add(this.idOf(ws));
    return [...ids];
  }

  private broadcast(msg: object, except: WebSocket): void {
    const out = JSON.stringify(msg);
    for (const s of this.ctx.getWebSockets()) if (s !== except) this.sendRaw(s, out);
  }

  private sendRaw(ws: WebSocket, out: string): void {
    if (ws.readyState !== WebSocket.OPEN) return;
    try {
      ws.send(out);
    } catch {
      // Best effort: a socket closing underneath us is fine to skip.
    }
  }

  private close(ws: WebSocket, code: number, reason: string): void {
    try {
      ws.close(code, reason);
    } catch {
      // Already closed (or the runtime auto-replied to the close).
    }
  }
}
