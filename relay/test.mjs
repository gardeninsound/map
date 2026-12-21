// End-to-end check of the relay protocol: starts `wrangler dev` (a real
// local workerd running the Durable Object) and drives it with plain Node
// WebSockets. Run with `npm test (in relay/)`.
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// never hang a CI run or a terminal
setTimeout(() => {
  console.error('relay test timed out');
  process.exit(1);
}, 120_000).unref();

const PORT = 8799;
const BASE = `ws://127.0.0.1:${PORT}`;
const here = fileURLToPath(new URL('.', import.meta.url));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/** Starts wrangler directly (not via npm, which wouldn't pass the kill on to it). */
function startWrangler(port = PORT, vars = {}) {
  const bin = fileURLToPath(new URL('./node_modules/.bin/wrangler', import.meta.url));
  const extra = Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`]);
  const child = spawn(bin, ['dev', '--port', String(port), '--ip', '127.0.0.1', '--show-interactive-dev-session=false', ...extra], {
    cwd: here,
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`wrangler dev didn't start:\n${log}`)), 60_000);
    const onData = (buf) => {
      log += buf;
      if (/Ready on/.test(log)) {
        clearTimeout(timer);
        resolve(child);
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('exit', (code) => reject(new Error(`wrangler dev exited (${code}):\n${log}`)));
  });
}

/** A test client: a socket plus every message it has received, and a way to wait for one. */
// Browsers always send an Origin, and the relay refuses sockets from origins
// outside ALLOWED_ORIGINS (wrangler.jsonc), so the test sends one too.
const ORIGIN = 'http://localhost:5173';

function client(room, id, { app = 'test', origin = ORIGIN, base = BASE, watch = false } = {}) {
  const headers = origin ? { Origin: origin } : {};
  const ws = new WebSocket(`${base}/room/${app}/${room}?id=${id}${watch ? '&watch=1' : ''}`, { headers });
  const got = [];
  const waiters = [];
  ws.onmessage = (e) => {
    const msg = e.data === 'pong' ? { k: 'pong' } : JSON.parse(e.data);
    got.push(msg);
    for (const w of [...waiters]) if (w.match(msg)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(msg); }
  };
  const closed = new Promise((resolve) => (ws.onclose = (e) => resolve(e.code)));
  return {
    id,
    ws,
    got,
    closed,
    opened: new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; }),
    send: (t, d, to) => ws.send(JSON.stringify(to ? { t, d, to } : { t, d })),
    /** Resolves with the first message (already received or future) matching `match`. */
    next(match, label = 'message', timeoutMs = 3000) {
      const seen = got.find(match);
      if (seen) { got.splice(got.indexOf(seen), 1); return Promise.resolve(seen); }
      return new Promise((resolve, reject) => {
        const w = { match, resolve: (m) => { clearTimeout(t); got.splice(got.indexOf(m), 1); resolve(m); } };
        const t = setTimeout(() => reject(new Error(`${id}: timed out waiting for ${label}; got ${JSON.stringify(got)}`)), timeoutMs);
        waiters.push(w);
      });
    },
  };
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function run() {
  console.log('Verifying relay...');

  // Origins: allowed ones connect (the test's own sockets below); others are refused.
  for (const origin of ['https://evil.example', 'https://gardeninsound.website.evil.example', 'https://vallandingham.me', null]) {
    const r = client('ROOM', 'zzzz9', { origin });
    const refused = await r.opened.then(() => false, () => true);
    if (!refused) r.ws.close();
    assert(refused, `expected origin ${origin} to be refused`);
  }
  for (const origin of ['https://gardeninsound.website', 'https://www.gardeninsound.website']) {
    const r = client('ORIGINS', 'yyyy8', { origin });
    await r.opened;
    r.ws.close();
  }
  console.log(' sockets from origins outside the allowlist are refused ✓');

  const a = client('ROOM', 'aaaa1');
  await a.opened;
  const first = await a.next((m) => m.k === 'peers', 'peer list');
  assert(first.ids.length === 0, `expected an empty room, got ${first.ids}`);
  const b = client('ROOM', 'bbbb2');
  const bPeers = await b.next((m) => m.k === 'peers', 'peer list');
  assert(bPeers.ids.join() === 'aaaa1', `expected B to see A already there, got ${bPeers.ids}`);
  await a.next((m) => m.k === 'join' && m.id === 'bbbb2', 'B joining');
  console.log(' joining: newcomer gets the peer list, others get a join ✓');

  a.send('pos', [1, 2]);
  const pos = await b.next((m) => m.k === 'msg', 'broadcast');
  assert(pos.from === 'aaaa1' && pos.t === 'pos' && JSON.stringify(pos.d) === '[1,2]', `bad broadcast ${JSON.stringify(pos)}`);
  await sleep(150);
  assert(!a.got.some((m) => m.k === 'msg'), 'sender should not get its own broadcast back');
  console.log(' broadcast reaches others, not the sender ✓');

  const c = client('ROOM', 'cccc3');
  await c.next((m) => m.k === 'peers', 'peer list');
  await a.next((m) => m.k === 'join' && m.id === 'cccc3', 'C joining');
  await b.next((m) => m.k === 'join' && m.id === 'cccc3', 'C joining');
  a.send('dm', 'hi b', 'bbbb2');
  const dm = await b.next((m) => m.k === 'msg' && m.t === 'dm', 'direct message');
  assert(dm.d === 'hi b', `bad dm ${JSON.stringify(dm)}`);
  await sleep(150);
  assert(!c.got.some((m) => m.k === 'msg'), 'a direct message should reach only its target');
  console.log(' direct messages reach only their target ✓');

  const other = client('OTHER', 'dddd4');
  await other.next((m) => m.k === 'peers', 'peer list');
  a.send('pos', [3, 4]);
  await b.next((m) => m.k === 'msg' && m.d[0] === 3, 'second broadcast');
  await sleep(150);
  assert(!other.got.some((m) => m.k === 'msg' || m.k === 'join'), 'rooms should be isolated');
  console.log(' rooms are isolated from each other ✓');

  b.ws.send('x'.repeat(20_000));
  b.ws.send('not json');
  b.ws.send(JSON.stringify({ nope: 1 }));
  b.ws.send('ping');
  await b.next((m) => m.k === 'pong', 'pong');
  await sleep(150);
  assert(!a.got.some((m) => m.k === 'msg'), 'oversize/garbage messages should be dropped');
  console.log(' ping answered; oversize and malformed messages dropped ✓');

  // C reconnects with the same id (a network blip): the old socket is
  // replaced and everyone sees C leave and come back.
  const c2 = client('ROOM', 'cccc3');
  const c2Peers = await c2.next((m) => m.k === 'peers', 'peer list');
  assert(c2Peers.ids.sort().join() === 'aaaa1,bbbb2', `expected the rejoining C to see A and B, got ${c2Peers.ids}`);
  assert((await c.closed) === 4000, 'expected the stale socket to close as replaced');
  await a.next((m) => m.k === 'leave' && m.id === 'cccc3', 'C leaving (replaced)');
  await a.next((m) => m.k === 'join' && m.id === 'cccc3', 'C rejoining');
  await sleep(200);
  assert(!a.got.some((m) => m.k === 'leave' && m.id === 'cccc3'), 'the replaced socket closing should not announce a second leave');
  console.log(' reconnecting with the same id replaces the old socket ✓');

  c2.ws.close();
  await a.next((m) => m.k === 'leave' && m.id === 'cccc3', 'C leaving');
  await b.next((m) => m.k === 'leave' && m.id === 'cccc3', 'C leaving');
  console.log(' closing announces a leave to everyone ✓');

  for (const s of [a, b, other]) s.ws.close();
}

/**
 * The sweep, on its own relay with short timings: a socket that goes silent without
 * closing (a laptop that slept) is dropped and everyone hears it leave; one that keeps
 * pinging stays.
 */
async function sweep() {
  const base = `ws://127.0.0.1:${PORT + 1}`;
  const alive = client('SWEEP', 'aaaa1', { base });
  const silent = client('SWEEP', 'bbbb2', { base });
  const watcher = client('SWEEP', 'cccc3', { base });
  await Promise.all([alive.opened, silent.opened, watcher.opened]);
  const keepAlive = setInterval(() => {
    alive.ws.send('ping');
    watcher.ws.send('ping');
  }, 500);
  try {
    const left = await watcher.next((m) => m.k === 'leave', 'the silent one to be swept', 8000);
    assert(left.id === 'bbbb2', `expected bbbb2 swept, got ${left.id}`);
    // (whether the dropped client hears its close depends on the runtime; it may be dead anyway)
    silent.send('hi', 1);
    await sleep(1500);
    assert(!watcher.got.some((m) => m.k === 'msg' && m.from === 'bbbb2'), 'a swept socket is not heard any more');
    assert(alive.ws.readyState === WebSocket.OPEN, 'a pinging socket stays');
    assert(!watcher.got.some((m) => m.k === 'leave' && m.id === 'aaaa1'), 'nobody saw the live one leave');
  } finally {
    clearInterval(keepAlive);
    for (const s of [alive, silent, watcher]) s.ws.close();
  }
  console.log(' silent sockets are swept (everyone hears them leave); pinging ones stay ✓');
}

/** Counts: visits (once per rabbit per day), the peak, opened things, and the guards on /count. */
async function counts() {
  const HTTP = BASE.replace('ws:', 'http:');
  // a fresh app each run: wrangler dev keeps Durable Object storage between runs
  const app = `stats${Date.now().toString(36)}`;
  const get = async () => (await fetch(`${HTTP}/admin/api/stats/${app}/isle`)).json();
  const count = (key, origin = ORIGIN) => fetch(`${HTTP}/count/${app}`, { method: 'POST', body: key, headers: origin ? { Origin: origin } : {} });

  // a rabbit from dev (or a preview, or a test) is in the room but isn't a visit
  const dev = client('isle', 'visit0', { app });
  await dev.next((m) => m.k === 'peers', 'peer list');
  let s = await get();
  assert(s.now === 1 && s.days.length === 0, `expected a dev rabbit online but no visit, got ${JSON.stringify(s)}`);
  dev.ws.close();
  await sleep(200);
  s = await get();
  assert(s.now === 0 && s.days.length === 0, `expected nothing yet, got ${JSON.stringify(s)}`);
  const live = { app, origin: 'https://gardeninsound.website' };
  const a = client('isle', 'visit1', live);
  await a.next((m) => m.k === 'peers', 'peer list');
  const b = client('isle', 'visit2', live);
  await b.next((m) => m.k === 'peers', 'peer list');
  // b steps out and back in (away, then back): the same rabbit, not a second visit
  b.ws.close();
  await a.next((m) => m.k === 'leave', 'B leaving');
  const b2 = client('isle', 'visit2', live);
  await b2.next((m) => m.k === 'peers', 'peer list');
  s = await get();
  assert(s.now === 2, `expected 2 online, got ${s.now}`);
  assert(s.days.length === 1 && s.days[0].day === s.today, `expected today only, got ${JSON.stringify(s.days)}`);
  assert(s.days[0].visits === 2 && s.days[0].peak === 2, `expected 2 visits and a peak of 2, got ${JSON.stringify(s.days[0])}`);
  console.log(' visits: live-site rabbits only, once per rabbit per day, stepping out and back in included; the peak ✓');

  for (const key of ['scene:gas-station-wall', 'scene:gas-station-wall', 'crow']) assert((await count(key)).status === 204, `count ${key}`);
  assert((await count('Bad Key!')).status === 400, 'a bad key is refused');
  assert((await count('crow', 'https://evil.example')).status === 403, 'another site is refused');
  assert((await count('crow', null)).status === 403, 'no origin is refused');
  assert((await fetch(`${HTTP}/count/${app}`)).status === 405, 'only POST counts');
  s = await get();
  assert(JSON.stringify(s.days[0].opened) === JSON.stringify({ 'scene:gas-station-wall': 2, crow: 1 }), `opened: ${JSON.stringify(s.days[0].opened)}`);
  console.log(' opened things counted by key, most first; bad keys, other sites and GETs refused ✓');

  for (const w of [a, b2]) w.ws.close();
  await sleep(200);
  assert((await get()).now === 0, 'nobody online after they leave');
  console.log(' online now drops when they leave ✓');

  // /admin/api/traffic without a Cloudflare token: says what's missing
  const tj = await (await fetch(`${HTTP}/admin/api/traffic`)).json();
  assert(/CF_API_TOKEN/.test(tj.zone.error) && /CF_API_TOKEN/.test(tj.web.error), `expected "not set up yet", got ${JSON.stringify(tj)}`);
  console.log(' /admin/api/traffic says what is missing until the token is set ✓');

  // the old public addresses are gone
  assert((await fetch(`${HTTP}/stats/${app}/isle`)).status === 404, 'no public /stats');
  assert((await fetch(`${HTTP}/traffic`)).status === 404, 'no public /traffic');
  console.log(' no public /stats or /traffic ✓');
}

/** only watching (/overview/): hears and is greeted, says nothing, isn't a visit or a player */
async function watching() {
  const HTTP = BASE.replace('ws:', 'http:');
  const app = `watch${Date.now().toString(36)}`;
  const live = { app, origin: 'https://gardeninsound.website' };
  const a = client('isle', 'play1', live);
  await a.next((m) => m.k === 'peers', 'peer list');
  const w = client('isle', 'watch1', { ...live, watch: true });
  assert((await w.next((m) => m.k === 'peers', 'peer list')).ids.join() === 'play1', 'a watcher sees who is playing');
  await a.next((m) => m.k === 'join' && m.id === 'watch1', 'the watcher, to greet');
  assert((await a.next((m) => m.k === 'watching', 'how many watch')).n === 1, 'one watching');
  a.send('r', [1, 2], 'watch1');
  await w.next((m) => m.k === 'msg' && m.from === 'play1', 'the greeting');
  // a player who comes later greets the watcher too, and hears that it's watched
  const b = client('isle', 'play2', live);
  assert((await b.next((m) => m.k === 'peers', 'peer list')).ids.sort().join() === 'play1,watch1', 'a new player knows whom to greet');
  assert((await b.next((m) => m.k === 'watching', 'how many watch')).n === 1, 'a new player hears how many watch');
  await w.next((m) => m.k === 'join' && m.id === 'play2', 'the new player');
  // it can say nothing
  w.send('e', 1);
  await sleep(200);
  assert(![...a.got, ...b.got].some((m) => m.k === 'msg'), 'a watcher is never heard');
  const s = await (await fetch(`${HTTP}/admin/api/stats/${app}/isle`)).json();
  assert(s.now === 2 && s.days[0].visits === 2 && s.days[0].peak === 2, `a watcher counts as nobody, got ${JSON.stringify(s)}`);
  a.ws.close();
  await w.next((m) => m.k === 'leave' && m.id === 'play1', 'a player leaving');
  b.got.length = 0;
  w.ws.close();
  assert((await b.next((m) => m.k === 'watching', 'the watcher leaving')).n === 0, 'nobody watching any more');
  b.ws.close();
  console.log(' watching: greeted, hears everyone, is never heard, counts as nobody; players hear how many ✓');
}

/** the notice board: Mike and Jim write it at /admin/api/board, the site reads /board */
async function board() {
  const HTTP = BASE.replace('ws:', 'http:');
  const app = `board${Date.now()}`;
  const empty = await (await fetch(`${HTTP}/board/${app}`, { headers: { Origin: ORIGIN } })).json();
  assert(Array.isArray(empty.notices) && empty.notices.length === 0, 'a new board is empty');
  const day = 86_400_000;
  const iso = (ms) => new Date(Date.now() + ms).toISOString();
  const notices = [
    { id: 'on', title: 'Low tide party', body: 'Alki', where: { label: 'Alki', lat: 47.579, lon: -122.409 }, starts: iso(-day), ends: iso(day) },
    { id: 'over', title: 'Last week', body: '', where: null, starts: iso(-9 * day), ends: iso(-8 * day) },
  ];
  const put = await fetch(`${HTTP}/admin/api/board/${app}`, { method: 'PUT', body: JSON.stringify({ notices }) });
  assert(put.ok, `saving the board: HTTP ${put.status}`);
  const saved = await put.json();
  assert(saved.notices.length === 2 && saved.by === 'dev' && saved.updated_at, 'the admin copy keeps everything, and who saved it');
  const pub = await fetch(`${HTTP}/board/${app}`, { headers: { Origin: ORIGIN } });
  const pj = await pub.json();
  assert(pj.notices.map((n) => n.id).join() === 'on', `the public board leaves out what is over, got ${JSON.stringify(pj)}`);
  assert(pub.headers.get('access-control-allow-origin') === ORIGIN, 'the site may read it');
  assert(!('by' in pj), 'the public board never says who saved it');
  const bad = await fetch(`${HTTP}/admin/api/board/${app}`, { method: 'PUT', body: JSON.stringify({ notices: [{ ...notices[0], title: '' }] }) });
  assert(bad.status === 400 && /headline/.test((await bad.json()).error), 'a bad notice is refused, in words');
  assert((await fetch(`${HTTP}/board/${app}`, { method: 'POST' })).status === 405, 'the public board is read-only');
  console.log(' notice board: saved from admin, public copy leaves out what is over, bad notices refused ✓');

  // switches, kept beside the notices (src/switches.ts)
  const sw = [{ key: 'hunt:spine', on: true, starts: iso(-day), ends: null }];
  const put2 = await fetch(`${HTTP}/admin/api/board/${app}`, { method: 'PUT', body: JSON.stringify({ notices, switches: sw }) });
  assert(put2.ok && (await put2.json()).switches[0].key === 'hunt:spine', 'switches are saved with the board');
  const keep = await fetch(`${HTTP}/admin/api/board/${app}`, { method: 'PUT', body: JSON.stringify({ notices }) });
  assert((await keep.json()).switches.length === 1, 'saving only the notices keeps the switches');
  const pub2 = await (await fetch(`${HTTP}/board/${app}`, { headers: { Origin: ORIGIN } })).json();
  assert(pub2.switches?.[0]?.on === true, `the site reads the switches, got ${JSON.stringify(pub2)}`);
  const badSw = await fetch(`${HTTP}/admin/api/board/${app}`, { method: 'PUT', body: JSON.stringify({ notices, switches: [{ key: 'Bad Key', on: true }] }) });
  assert(badSw.status === 400 && /key/.test((await badSw.json()).error), 'a bad switch is refused, in words');
  const only = await fetch(`${HTTP}/admin/api/board/${app}`, { method: 'PUT', body: JSON.stringify({ switches: [] }) });
  const oj = await only.json();
  assert(only.ok && oj.switches.length === 0 && oj.notices.length === 2, 'saving only the switches keeps the notices');
  console.log(' switches: saved beside the notices, each saved without touching the other, public, bad ones refused ✓');
}

/** save my rabbit (src/saves.ts): a pocket kept under a save code, merged from every device */
async function saves() {
  const HTTP = `http://127.0.0.1:${PORT}`;
  const app = `save${Date.now()}`;
  const send = (method, path, body, origin = ORIGIN) =>
    fetch(`${HTTP}/save/${app}${path}`, { method, headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) }, body: body && JSON.stringify(body) });
  const made = await send('POST', '', { pocket: { 'spine:record': '2026-12-10T00:00:00Z', junk: 'x' } });
  assert(made.ok, `starting a save: HTTP ${made.status}`);
  const { code, pocket } = await made.json();
  assert(/^[A-Z]+-[A-Z]+-\d{4}$/.test(code), `a save code like FERN-ALKI-4821, got ${code}`);
  assert(JSON.stringify(pocket) === '{"spine:record":"2026-12-10T00:00:00Z"}', `odd things left out, got ${JSON.stringify(pocket)}`);
  assert(made.headers.get('access-control-allow-origin') === ORIGIN, 'the site may read the answer');
  // another device: merges in, gets both back
  const merged = await (await send('PUT', `/${code}`, { pocket: { 'badge:fairy-ring': '2026-12-11T00:00:00Z', 'spine:record': '2026-12-12T00:00:00Z' } })).json();
  assert(merged.pocket['badge:fairy-ring'] && merged.pocket['spine:record'] === '2026-12-10T00:00:00Z', `merged, each at its first finding, got ${JSON.stringify(merged)}`);
  const read = await (await send('GET', `/${code}`)).json();
  assert(Object.keys(read.pocket).length === 2, 'reading it back has both');
  assert(read.look === null, 'no look until one is sent');
  // the look: the one picked last wins, an older one doesn't undo it, an odd one is left out
  const l1 = await (await send('PUT', `/${code}`, { pocket: {}, look: { code: 273, at: '2026-12-11T09:00:00Z' } })).json();
  assert(l1.look?.code === 273, `the look is kept, got ${JSON.stringify(l1.look)}`);
  const l2 = await (await send('PUT', `/${code}`, { pocket: {}, look: { code: 5, at: '2026-12-01T00:00:00Z' } })).json();
  assert(l2.look.code === 273, 'an older look does not replace a newer one');
  const l3 = await (await send('PUT', `/${code}`, { pocket: {}, look: { code: 'hat', at: 'soon' } })).json();
  assert(l3.look.code === 273, 'an odd look is left out');
  assert((await (await send('GET', `/${code}`)).json()).look.code === 273, 'reading it back has the look');
  assert((await send('PUT', '/FERN-ALKI-0001', { pocket: {} })).status === 404, 'a code nobody saved is not found');
  assert((await send('GET', '/not-a-code')).status === 404, 'a malformed code is not found');
  assert((await send('POST', '', { pocket: {} }, 'https://elsewhere.example')).status === 403, 'other sites are refused');
  assert((await send('OPTIONS', `/${code}`)).status === 204, 'the browser may ask first (CORS)');
  console.log(' save my rabbit: a code, merged from two devices, the newest look, unknown codes and other sites refused ✓');
}

let failed = false;
let wrangler = await startWrangler(PORT, { ACCESS_DEV: 'open' });
try {
  await run();
  // each has its own app and rooms, so they can share the relay
  await Promise.all([counts(), watching(), board(), saves()]);
  wrangler.kill();
  wrangler = await startWrangler(PORT + 1, { STALE_MS: 2000, SWEEP_MS: 1000 });
  await sweep();
  // without ACCESS_DEV (as deployed): the admin numbers are locked to anyone Access didn't let in
  const locked = await fetch(`http://127.0.0.1:${PORT + 1}/admin/api/stats/x/y`);
  assert(locked.status === 401 && /not set up|not signed in/.test((await locked.json()).error), 'admin numbers locked without Access');
  const forged = await fetch(`http://127.0.0.1:${PORT + 1}/admin/api/traffic`, { headers: { 'Cf-Access-Jwt-Assertion': 'a.b.c' } });
  assert(forged.status === 401, 'a made-up token is refused');
  console.log(' admin numbers locked without a real Access sign-in ✓');
  const lockedBoard = await fetch(`http://127.0.0.1:${PORT + 1}/admin/api/board/x`, { method: 'PUT', body: '{"notices":[]}' });
  assert(lockedBoard.status === 401, 'nobody edits the board without Access');
  console.log(' the board can only be edited through Access ✓');
  console.log('Relay OK');
} catch (err) {
  failed = true;
  console.error(err);
} finally {
  wrangler.kill();
}
process.exit(failed ? 1 : 0);
