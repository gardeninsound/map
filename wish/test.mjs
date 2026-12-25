// End-to-end check of the idea box: runs the real Worker in `wrangler dev` (local workerd)
// against a fake GitHub API, with Cloudflare's always-pass Turnstile test secret.
// Run with `npm test` in wish/.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { createVerify, generateKeyPairSync } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const PORT = 8798;
const GH_PORT = 8797;
const RELAY_PORT = 8796;
const ORIGIN = 'http://localhost:5173';
// Cloudflare's documented Turnstile test values: this secret accepts the dummy token.
const PASS_SECRET = '1x0000000000000000000000000000000AA';
const DUMMY_TOKEN = 'XXXX.DUMMY.TOKEN.XXXX';

// fresh local state each run, so the rate limit starts at zero
const STATE = mkdtempSync(join(tmpdir(), 'garden-wish-test-'));
const assert = (c, m) => { if (!c) throw new Error(m); };

// A throwaway key for a pretend GitHub App; the fake GitHub only accepts JWTs it signed.
const APP_ID = '777';
const INSTALLATION = '4242';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const APP_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();

const issues = [];
/** what the fake GitHub says about an issue when asked (GET), by number */
const states = new Map();
let tokenRequests = 0;
/** Durable Object requests today, says the fake Cloudflare */
let used = 120;
const github = createServer((req, res) => {
  let data = '';
  req.on('data', (c) => (data += c));
  req.on('end', () => {
    const auth = req.headers.authorization ?? '';
    const send = (status, body) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
    // the relay asks Cloudflare here how much of the free limits we've used
    if (req.url === '/graphql') {
      const date = new Date().toISOString().slice(0, 10);
      return send(200, { data: { viewer: { accounts: [{ calls: [{ sum: { requests: used }, dimensions: { date, type: 'jsrpc' } }], periods: [], workers: [] }] } } });
    }
    if (req.url === `/app/installations/${INSTALLATION}/access_tokens`) {
      tokenRequests++;
      const [h, p, sig] = auth.replace(/^Bearer /, '').split('.');
      const claims = p ? JSON.parse(Buffer.from(p, 'base64url').toString()) : {};
      const signed = sig && createVerify('RSA-SHA256').update(`${h}.${p}`).verify(publicKey, sig, 'base64url');
      const now = Date.now() / 1000;
      if (!signed || claims.iss !== APP_ID || !(claims.exp > now && claims.iat <= now)) return send(401, { message: 'Bad JWT' });
      return send(201, { token: 'ghs_installation', expires_at: new Date(Date.now() + 3600_000).toISOString() });
    }
    if (auth !== 'Bearer ghs_installation') return send(401, { message: 'Bad credentials' });
    const asked = /^\/repos\/gardeninsound\/map\/issues\/(\d+)$/.exec(req.url ?? '');
    if (req.method === 'GET' && asked) {
      const n = Number(asked[1]);
      return send(200, { number: n, title: issues[n - 1]?.body.title ?? 'Idea: ?', html_url: `https://github.com/gardeninsound/map/issues/${n}`, ...(states.get(n) ?? { state: 'open', state_reason: null }) });
    }
    issues.push({ url: req.url, body: JSON.parse(data || '{}') });
    send(201, { number: issues.length });
  });
});
await new Promise((r) => github.listen(GH_PORT, '127.0.0.1', r));

/** everything both Workers print: wrangler's local email is written there */
let log = '';

/** the relay beside it, for the RELAY binding (wrangler finds it by name) */
const startRelay = () => start(new URL('../relay/', import.meta.url), RELAY_PORT, { CF_API_TOKEN: 't', CF_GRAPHQL_URL: `http://127.0.0.1:${GH_PORT}/graphql` });

function startWrangler() {
  const vars = {
    GITHUB_API: `http://127.0.0.1:${GH_PORT}`, TURNSTILE_SECRET: PASS_SECRET,
    GITHUB_APP_ID: APP_ID, GITHUB_INSTALLATION_ID: INSTALLATION,
    GITHUB_APP_KEY: APP_KEY.replace(/\n/g, '\\n'), // one line on the command line
    ACCESS_DEV: 'open', NOTIFY_TO: 'mike@example.com,jim@example.com',
  };
  return start(new URL('.', import.meta.url), PORT, vars);
}

function start(dir, port, vars) {
  const bin = fileURLToPath(new URL('./node_modules/.bin/wrangler', import.meta.url));
  const child = spawn(bin, ['dev', '--port', String(port), '--ip', '127.0.0.1', '--show-interactive-dev-session=false', '--persist-to', STATE,
    ...Object.entries(vars).flatMap(([k, v]) => ['--var', `${k}:${v}`])], {
    cwd: fileURLToPath(dir), env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let own = '';
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`wrangler dev didn't start:\n${own}`)), 60_000);
    const onData = (b) => { own += b; log += b; if (/Ready on/.test(own)) { clearTimeout(timer); resolve(child); } };
    child.stdout.on('data', onData);
    child.stderr.on('data', onData);
    child.on('exit', (code) => reject(new Error(`wrangler dev exited (${code}):\n${own}`)));
  });
}

const send = (body, origin = ORIGIN) =>
  fetch(`http://127.0.0.1:${PORT}/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(origin ? { Origin: origin } : {}) },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  }).then(async (r) => ({ status: r.status, cors: r.headers.get('access-control-allow-origin'), data: await r.json().catch(() => null) }));

const relay = await startRelay();
const wrangler = await startWrangler();
try {
  console.log('Verifying the idea box...');

  const pre = await fetch(`http://127.0.0.1:${PORT}/`, { method: 'OPTIONS', headers: { Origin: ORIGIN } });
  assert(pre.status === 204 && pre.headers.get('access-control-allow-origin') === ORIGIN, `preflight: ${pre.status}`);
  const badPre = await fetch(`http://127.0.0.1:${PORT}/`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } });
  assert(badPre.status === 403 && !badPre.headers.get('access-control-allow-origin'), 'preflight from elsewhere refused');
  console.log(' CORS: the map may send, other sites may not ✓');

  for (const origin of ['https://evil.example', 'https://gardeninsound.website.evil.example', null]) {
    const r = await send({ text: 'A koi pond', token: DUMMY_TOKEN }, origin);
    assert(r.status === 403, `origin ${origin} should be refused, got ${r.status}`);
  }
  console.log(' posts from other origins are refused ✓');

  let r = await send('not json');
  assert(r.status === 400, `bad json → ${r.status}`);
  r = await send({ text: 'hi', token: DUMMY_TOKEN });
  assert(r.status === 400 && r.data.error, `short → ${r.status}`);
  console.log(' malformed and too-short ideas get a 400 with a message ✓');

  r = await send({ text: 'A koi pond by the seal' });
  assert(r.status === 403, `no captcha token → ${r.status}`);
  assert(issues.length === 0, 'nothing reached GitHub yet');
  console.log(' no Turnstile token, no issue ✓');

  r = await send({ text: 'A koi pond, ask @vlandham', token: DUMMY_TOKEN, street: 'California Ave SW', name: 'Sam from Delridge' });
  assert(r.status === 200 && r.data.ok && r.data.issue === 1 && r.cors === ORIGIN, `good idea → ${r.status} ${JSON.stringify(r.data)}`);
  const [issue] = issues;
  assert(issue.url === '/repos/gardeninsound/map/issues', `issue url ${issue.url}`);
  assert(issue.body.labels[0] === 'suggestion', 'labelled suggestion');
  assert(issue.body.body.includes('@​vlandham') && !/@vlandham/.test(issue.body.body), 'mention defused');
  assert(issue.body.body.includes('California Ave SW'), 'street included');
  assert(issue.body.body.includes('by **Sam from Delridge**'), 'name credited');
  console.log(' a good idea becomes a labelled issue, mentions defused ✓');
  console.log(' filed as the GitHub App: signed JWT → installation token → issue ✓');

  // 3 well-formed ideas a minute per address: the token-less one and the good one count
  // a note at an art spot: its own label, never an idea, and its email isn't kept waiting for a "built"
  const waitingBefore = await (await fetch(`http://127.0.0.1:${PORT}/admin/api/wishes`)).text();
  r = await send({ text: 'I walked past it every morning', token: DUMMY_TOKEN, spot: { id: 'rush-hour', name: 'Rush Hour' }, email: 'note@example.com' });
  assert(r.status === 200, `a note → ${r.status} ${JSON.stringify(r.data)}`);
  assert(issues[1].body.labels[0] === 'note' && issues[1].body.title.startsWith('Note at Rush Hour: '), `labelled note: ${JSON.stringify(issues[1].body)}`);
  assert(issues[1].body.body.includes('<!-- spot: rush-hour -->'), 'the spot kept in the body');
  assert((await (await fetch(`http://127.0.0.1:${PORT}/admin/api/wishes`)).text()) === waitingBefore, "a note's email isn't kept waiting");
  console.log(' a note at a spot is filed under the note label, not as an idea ✓');
  r = await send({ text: 'And one more idea', token: DUMMY_TOKEN });
  assert(r.status === 429 && issues.length === 2, `rate limit → ${r.status}, ${issues.length} issues`);
  assert(tokenRequests === 1, `installation token reused across ideas (asked ${tokenRequests}×)`);
  console.log(' more than 3 a minute from one address gets a 429 ✓');

  // "tell me when it's built" (a fresh address: the rate limit above is spent)
  const ADMIN = `http://127.0.0.1:${PORT}/admin/api/wishes`;
  const sendFrom = (body, ip) => fetch(`http://127.0.0.1:${PORT}/`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: ORIGIN, 'CF-Connecting-IP': ip }, body: JSON.stringify(body),
  }).then(async (res) => ({ status: res.status, data: await res.json().catch(() => null) }));
  r = await sendFrom({ text: 'A koi pond by the seal', token: DUMMY_TOKEN, email: 'Sam@Example.com', name: 'Sam' }, '10.0.0.2');
  assert(r.status === 200, `idea with an email → ${r.status} ${JSON.stringify(r.data)}`);
  const wish = r.data.issue;
  assert(!JSON.stringify(issues[wish - 1].body).includes('example.com'), 'the email is not in the public issue');
  r = await sendFrom({ text: 'Another koi', token: DUMMY_TOKEN, email: 'not an email' }, '10.0.0.2');
  assert(r.status === 400 && /email/.test(r.data.error), 'a bad email gets a message');
  let w = await (await fetch(ADMIN)).json();
  assert(w.waiting.length === 1 && w.waiting[0].issue === wish && w.waiting[0].emails[0] === 'sam@example.com', `waiting list: ${JSON.stringify(w)}`);
  console.log(' an email waits privately for its wish, never in the issue ✓');

  await fetch(`http://127.0.0.1:${PORT}/__check`);
  w = await (await fetch(ADMIN)).json();
  assert(w.waiting.length === 1, 'still open: still waiting');
  states.set(wish, { state: 'closed', state_reason: 'completed' });
  await fetch(`http://127.0.0.1:${PORT}/__check`);
  w = await (await fetch(ADMIN)).json();
  assert(w.waiting.length === 0, `built: Mike and Jim told, addresses deleted (${JSON.stringify(w)})`);
  console.log(' once the wish is closed as done, Mike and Jim get an email and the address is deleted ✓');

  r = await sendFrom({ text: 'A third koi pond', token: DUMMY_TOKEN, email: 'kim@example.com' }, '10.0.0.3');
  await fetch(`${ADMIN}?email=kim@example.com`, { method: 'DELETE' });
  w = await (await fetch(ADMIN)).json();
  assert(w.waiting.length === 0, 'forgotten on request');
  console.log(' an address can be forgotten from the admin page ✓');

  // the newsletter list: from the idea box's box (with an email) and from the title screen's form
  const LETTER = `http://127.0.0.1:${PORT}/admin/api/letter`;
  const join = (body, ip, origin = ORIGIN) => fetch(`http://127.0.0.1:${PORT}/join`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': ip }, body: JSON.stringify(body),
  }).then(async (res) => ({ status: res.status, data: await res.json().catch(() => null) }));
  r = await sendFrom({ text: 'A tiny parade', token: DUMMY_TOKEN, email: 'Lee@Example.com', letter: 1 }, '10.0.0.4');
  assert(r.status === 200, `idea + list → ${r.status}`);
  assert(!JSON.stringify(issues[r.data.issue - 1].body).includes('example.com'), 'not in the issue either');
  r = await join({ email: 'Ana@Example.com', consent: 1, token: DUMMY_TOKEN }, '10.0.0.5');
  assert(r.status === 200 && r.data.ok, `join → ${r.status} ${JSON.stringify(r.data)}`);
  r = await join({ email: 'ana@example.com', consent: 2, token: DUMMY_TOKEN }, '10.0.0.5');
  assert(r.status === 200, 'joining twice is fine');
  r = await join({ email: 'nope', consent: 1, token: DUMMY_TOKEN }, '10.0.0.5');
  assert(r.status === 400, 'a bad email gets a 400');
  r = await join({ email: 'ana@example.com', consent: 1 }, '10.0.0.6');
  assert(r.status === 403, 'no Turnstile token, no joining');
  r = await join({ email: 'ana@example.com', consent: 1, token: DUMMY_TOKEN }, '10.0.0.7', 'https://evil.example');
  assert(r.status === 403, 'other sites may not');
  r = await join({ email: 'tester@example.com', consent: 1, token: DUMMY_TOKEN }, '10.0.0.8', 'https://pr-12-garden-preview.gardeninsound.workers.dev');
  assert(r.status === 200 && r.data.preview, 'a preview says ok but keeps nothing');
  let l = await (await fetch(LETTER)).json();
  assert(l.list.length === 2, `two on the list: ${JSON.stringify(l)}`);
  assert(l.list[0].email === 'lee@example.com' && l.list[0].source === 'idea-box' && l.list[0].consent === 1, 'from the idea box, with its wording');
  assert(l.list[1].email === 'ana@example.com' && l.list[1].source === 'title' && l.list[1].consent === 1, 'the first yes is kept');
  console.log(' the newsletter list: joined from the idea box or the title screen, with the consent each saw ✓');
  await fetch(`${LETTER}?email=ana@example.com`, { method: 'DELETE' });
  l = await (await fetch(LETTER)).json();
  assert(l.list.length === 1, 'forgotten on request');
  console.log(' and forgotten on request ✓');

  // close to one of Cloudflare's free limits: asked of the real relay Worker, one email each, once a day
  const mails = () => (log.match(/send_email binding called/g) ?? []).length;
  const checked = async () => { await fetch(`http://127.0.0.1:${PORT}/__check`); await new Promise((r) => setTimeout(r, 500)); };
  const before = mails();
  await checked();
  assert(mails() === before, 'a quiet day: no email');
  used = 72_000;
  await checked();
  assert(mails() === before + 2, `72%: one email each to Mike and Jim (${mails() - before})\n${log.slice(-1500)}`);
  used = 80_000;
  await checked();
  assert(mails() === before + 2, 'told once a day, not every hour');
  console.log(" past 70% of a Cloudflare limit, Mike and Jim get one email that day ✓");

  console.log('Idea box OK');
} finally {
  wrangler.kill();
  relay.kill();
  github.close();
  rmSync(STATE, { recursive: true, force: true });
}
