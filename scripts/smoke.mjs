/**
 * Smoke test of the built site in a real browser: does it boot, can you walk into the Duck
 * Arcade, does every playable cabinet open and close, does the bear hand you a licorice? Fails on any page error, console error
 * or failed request (a missing file is a 404). Also tries the ?open= links and opens /overview/, /story/ and /admin/ on made-up data. Runs in CI on every PR after `npm run build`.
 *
 * Also keeps a startup budget: the images and media loaded from the title until you're standing on the map must stay
 * under STARTUP_MEDIA_KB, so a phone on a slow connection isn't downloading art it won't see (CLAUDE.md, "Phones and page weight").
 *
 * Usage: npm run build && npm run smoke   (locally uses your installed Chrome; CI uses
 * Playwright's Chromium). Shots of a failure land in screenshots/smoke/.
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { preview } from 'vite';

// appType 'mpa': a missing file is a real 404, as on GitHub Pages (not index.html with a 200)
const server = await preview({ appType: 'mpa', preview: { port: 4173, strictPort: false }, logLevel: 'warn' });
const base = server.resolvedUrls.local[0];
const browser = await chromium.launch({
  ...(process.env.CI ? {} : { channel: 'chrome' }),
  args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });

const problems = [];
page.on('pageerror', (e) => problems.push(`page error: ${e.message}`));
page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
page.on('requestfailed', (r) => problems.push(`request failed: ${r.url()} (${r.failure()?.errorText})`));
page.on('response', (r) => r.status() >= 400 && problems.push(`HTTP ${r.status()}: ${r.url()}`));

/** images + media (not code) loaded from the title until you're standing on the map, at most this many KB */
const STARTUP_MEDIA_KB = 400;
const startup = { on: true, files: [] };
page.on('requestfinished', async (r) => {
  if (!startup.on || !['image', 'media'].includes(r.resourceType())) return;
  const size = (await r.sizes().catch(() => null))?.responseBodySize ?? 0;
  startup.files.push({ url: r.url().replace(base, '/'), kb: size / 1024 });
});

let step = '';
const check = (what) => {
  step = what;
  console.log(`· ${what}`);
};
const settle = (ms = 1500) => page.waitForTimeout(ms);
/** Space through a dialog box until it's gone (Space finishes a line, then moves on) */
const dismiss = async (sel) => {
  for (let i = 0; i < 16 && (await page.locator(sel).count()); i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(250);
  }
};
const assertClean = () => {
  if (problems.length) throw new Error(`${problems.length} problem(s):\n  ${problems.join('\n  ')}`);
};

/** after the first game the bear is right beside you, holding out its licorice: take one */
const meetTheBear = async () => {
  check('the bear and its licorice');
  // the bear's lines follow each other in the same box: Space only until this one is gone
  const says = async (text) => {
    const box = page.locator('.scene-dialog', { hasText: text });
    await box.waitFor({ timeout: 20_000 });
    for (let i = 0; i < 16 && (await box.count()); i++) {
      await page.keyboard.press('Space');
      await page.waitForTimeout(250);
    }
  };
  await says(/licorice/i);
  await page.locator('.arcade-take').waitFor();
  const bag = await page.evaluate(() => window.__arcade?.bagOnScreen());
  if (!bag) throw new Error('the bear is not holding out its licorice');
  await page.mouse.click(bag.x, bag.y);
  await says(/Thanks!/);
  await says(/Avocado Drop/);
};

try {
  check('title screen');
  // ?solo: walk alone, never join the live island from a test
  await page.goto(`${base}?solo`);
  await page.locator('.title-start').click();
  await page.locator('.hud-spots').waitFor();
  await settle();
  // Mike's hello is a bubble on the map, not a dialog: nothing to dismiss, the rabbit can walk
  if (await page.locator('.dialog').count()) throw new Error('a dialog is in the way after PRESS START');
  assertClean();

  check(`startup media under ${STARTUP_MEDIA_KB} KB`);
  startup.on = false;
  const startupKB = startup.files.reduce((n, f) => n + f.kb, 0);
  const heaviest = [...startup.files].sort((a, b) => b.kb - a.kb).slice(0, 5).map((f) => `${f.url} ${Math.round(f.kb)} KB`);
  console.log(`  ${Math.round(startupKB)} KB in ${startup.files.length} files (heaviest: ${heaviest.slice(0, 3).join(', ')})`);
  if (startupKB > STARTUP_MEDIA_KB) {
    throw new Error(`startup loads ${Math.round(startupKB)} KB of images and media (budget ${STARTUP_MEDIA_KB} KB): ${heaviest.join(', ')}. Shrink them or load them when they're needed (CLAUDE.md, "Phones and page weight").`);
  }

  // LOOK: your rabbit's picker opens, a hat goes on (drawn on a real canvas here), and it's remembered
  check('LOOK → a hat');
  await page.locator('.corner-look').click();
  await page.locator('.look-picker .look-hat[aria-label="Crown"]').click();
  await page.locator('.look-picker .look-hat[aria-label="Crown"][aria-pressed="true"]').waitFor({ timeout: 5_000 });
  if (!(await page.evaluate(() => Object.keys(localStorage).some((k) => /look/i.test(k)))))
    throw new Error('LOOK: the hat was not remembered');
  await page.locator('.corner-look').click();
  if (await page.locator('.look-picker').count()) throw new Error('LOOK: the picker did not close');
  assertClean();

  check('?at=arcade → the Duck Arcade door');
  await page.goto(`${base}?solo&at=arcade`);
  await page.locator('.hud-spots').waitFor();
  await settle();
  assertClean();

  check('walk in');
  // Space on a focused button would just press it again
  await page.evaluate(() => (document.activeElement instanceof HTMLElement ? document.activeElement.blur() : undefined));
  await page.waitForTimeout(300);
  await page.keyboard.press('Space');
  await page.locator('.arcade-scene').waitFor({ timeout: 10_000 });
  await dismiss('.scene-dialog'); // Mike's arcade intro
  await settle();
  assertClean();

  const titles = await page.evaluate(async () => {
    const open = () => [...document.querySelectorAll('.arcade-buttons button')].find((b) => b.textContent?.startsWith('GAMES'));
    open()?.click();
    await new Promise((r) => setTimeout(r, 200));
    return [...document.querySelectorAll('.arcade-menu li button')]
      .filter((b) => b.querySelector('.arcade-menu-tag')?.textContent === 'PLAY')
      .map((b) => b.querySelector('.arcade-menu-title')?.textContent ?? '');
  });
  if (!titles.length) throw new Error('no playable cabinets in the GAMES list');

  for (const title of titles) {
    check(`cabinet: ${title}`);
    if (!(await page.locator('.arcade-menu').count())) await page.getByRole('button', { name: /^GAMES/ }).click();
    await page.locator('.arcade-menu li button', { hasText: title }).click();
    await page.locator('.arcade-game').waitFor();
    await settle(2500);
    // SceneBoundary drops a crashed game back to the floor
    if (!(await page.locator('.arcade-game').count())) throw new Error(`${title} crashed on open`);
    assertClean();
    await page.keyboard.press('Escape');
    await page.locator('.arcade-game').waitFor({ state: 'detached', timeout: 5000 }).catch(async () => {
      await page.locator('.minigame-back').first().click();
      await page.locator('.arcade-game').waitFor({ state: 'detached', timeout: 5000 });
    });
    assertClean();
    if (title === titles[0]) {
      await meetTheBear();
      assertClean();
    } else {
      // only once a visit: after that it's busy with Avocado Drop
      await settle(500);
      if (await page.locator('.scene-dialog').count()) throw new Error('the bear came over again');
    }
  }

  // ?open= links (src/ui/openLink.ts): each kind opens what it should, with no errors
  for (const [link, sel] of [
    ['open=garden&time=2026-04-15', '.dialog'],
    ['open=sundrop', '.dialog'],
    ['open=scene:gas-station-wall', '.scene'],
    ['open=arcade:duck-on-the-moon', '.arcade-game'],
    ['open=minigame:cone-catch&seed=3', '.minigame-canvas'],
    ['open=ride:whirl', '.scene'],
    ['open=view:downtown', '.viewfinder-canvas'],
    // the hunt (behind ?hunt until it's ready): {A} at its first place finds the first thing
    ['hunt&open=hunt', '.dialog:has-text("You found")'],
  ]) {
    check(`?${link}`);
    await page.goto(`${base}?solo&${link}`);
    await page.locator(sel).first().waitFor({ timeout: 15_000 });
    await settle(1000);
    assertClean();
  }

  // a plugin's {A} as data (src/game/actions.ts): the Figure Eight's sign → "Ride it" → the ride
  check('Luna Park sign → ride');
  await page.goto(`${base}?solo&open=luna:figure8`);
  await page.locator('.dialog').waitFor({ timeout: 15_000 });
  for (let i = 0; i < 10 && !(await page.locator('.dialog button').count()); i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
  }
  await page.locator('.dialog button').first().click();
  await page.locator('.luna-ride').waitFor({ timeout: 15_000 });
  await settle(1000);
  assertClean();

  // a plugin's id (src/game/plugins/index.ts): ?open=crow is the snack crow (it offers a carrot), not a street crow
  check('?open=crow → the snack crow');
  await page.goto(`${base}?solo&open=crow`);
  await page.locator('.dialog').waitFor({ timeout: 15_000 });
  for (let i = 0; i < 10 && !(await page.locator('.dialog button', { hasText: 'Share a carrot' }).count()); i++) {
    await page.keyboard.press('Space');
    await page.waitForTimeout(300);
  }
  await page.locator('.dialog button', { hasText: 'Share a carrot' }).waitFor({ timeout: 5_000 });
  assertClean();

  // /overview/ (the whole island): the map draws, a piece opens its card, a layer switches off, and the link remembers
  check('/overview/ page');
  await page.goto(`${base}overview/?solo`);
  await page.getByText('THE ART').click();
  await page.getByRole('button', { name: 'The Big Cup' }).click();
  await page.getByRole('heading', { name: /The Big Cup/ }).waitFor();
  await page.getByLabel('Street names').uncheck();
  await page.waitForFunction(() => /spot=cup/.test(location.search) && /off=streets/.test(location.search));
  await settle();
  if (!(await page.getByRole('link', { name: 'WALK THERE' }).getAttribute('href')).includes('?at=47.')) throw new Error('/overview/: WALK THERE goes nowhere');
  assertClean();

  // /story/ (the story log page): fed a one-change log, so it doesn't depend on the story branch
  check('/story/ page');
  await page.route((u) => u.pathname.startsWith('/__story/'), (route) =>
    route.fulfill({
      contentType: 'application/json',
      body: JSON.stringify({
        schema: 1,
        changes: [
          {
            pr: 64, sha: 'abc1234', title: 'Pastel ponies', url: 'https://github.com/gardeninsound/map/pull/64',
            merged_at: '2026-11-15T00:24:24Z', dir: 'changes/x',
            ideas: [{ issue: 36, url: 'u', text: 'add my little ponys', name: null, street: '47th Ave SW', asked_at: '2026-11-05T04:44:46Z' }],
            summary: 'Five pastel ponies.', story: { askedVsMade: null, mike: null, note: null },
            authors: ['Mike'], files: 7, additions: 274, deletions: 2, areas: [], tags: ['wish', 'character'], shots: [],
            census: { spots: 15, plugins: 20, scenes: 11 },
          },
          {
            pr: 65, sha: 'def5678', title: 'A new road', url: 'https://github.com/gardeninsound/map/pull/65',
            merged_at: '2026-11-16T00:24:24Z', dir: 'changes/y', ideas: [], summary: 'A road.', story: { askedVsMade: null, mike: null, note: null },
            authors: ['Jim'], files: 2, additions: 20, deletions: 2, areas: [], tags: ['map'], shots: [], census: null,
          },
        ],
        wishes: [{ issue: 36, url: 'u', asked_at: '2026-11-05T04:44:46Z', text: 'add my little ponys', name: null, street: null, state: 'closed', answered_by: [{ pr: 64, sha: 'abc1234', merged_at: '2026-11-15T00:24:24Z' }] }],
      }),
    }),
  );
  await page.goto(`${base}story/?src=/__story/`);
  await page.locator('#pr-64 .story-wish', { hasText: 'add my little ponys' }).waitFor({ timeout: 10_000 });
  // a tag shows only its changes; again shows everything
  await page.locator('.story-tags button', { hasText: 'map' }).click();
  await page.locator('#pr-64').waitFor({ state: 'detached', timeout: 5_000 });
  await page.locator('#pr-65').waitFor({ timeout: 5_000 });
  await page.locator('#pr-65 .story-change-tags button', { hasText: 'map' }).click();
  await page.locator('#pr-64').waitFor({ timeout: 5_000 });
  assertClean();

  // /admin/: fed made-up counts and GitHub replies, so it doesn't depend on the relay or GitHub
  check('/admin/ page');
  const reply = (body) => (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(body) });
  await page.route((u) => u.pathname === '/__stats', reply({
    generated_at: '2026-11-19T20:00:00Z', today: '2026-11-19', now: 2,
    days: [{ day: '2026-11-19', visits: 5, peak: 3, opened: { crow: 2, 'scene:gas-station-wall': 1 } }],
  }));
  await page.route((u) => u.pathname === '/__traffic', reply({
    generated_at: '2026-11-19T20:00:00Z',
    zone: { days: [{ day: '2026-11-19', visitors: 40, pageViews: 120, requests: 900 }] },
    web: { days: [], referrers: [{ name: 'l.instagram.com', n: 12 }], pages: [], countries: [], devices: [] },
  }));
  await page.route((u) => u.pathname === '/__limits', reply({
    generated_at: '2026-11-19T20:00:00Z', day: '2026-11-19',
    limits: [
      { key: 'objects', name: 'Live room requests', unit: '', limit: 100_000, today: 74_000, busiest: { day: '2026-11-19', n: 74_000 } },
      { key: 'duration', name: 'Live room time', unit: 'GB-s', limit: 13_000, today: 1, busiest: { day: '2026-11-17', n: 117 } },
    ],
  }));
  await page.route((u) => u.pathname === '/__gh/pulls', reply([
    { number: 93, title: 'A pull request', html_url: 'https://github.com/gardeninsound/map/pull/93', user: { login: 'exit320-stack' }, created_at: '2026-11-18T00:00:00Z', head: { sha: 'abc' } },
  ]));
  await page.route((u) => u.pathname.startsWith('/__gh/commits/'), reply({ check_runs: [{ name: 'check', status: 'completed', conclusion: 'success' }] }));
  await page.route((u) => u.pathname === '/__gh/issues', reply([
    { number: 40, title: 'Idea: more dinosaurs', html_url: 'https://github.com/gardeninsound/map/issues/40', created_at: '2026-11-18T00:00:00Z', labels: [{ name: 'suggestion' }] },
  ]));
  const day = 86_400_000;
  await page.route((u) => u.pathname === '/__board', reply({
    notices: [{ id: 'low-tide', title: 'Low tide at Alki', body: 'Bring something yellow.', where: { label: 'Alki Beach', lat: 47.5793, lon: -122.4093 },
      starts: new Date(Date.now() - day).toISOString(), ends: new Date(Date.now() + day).toISOString() }],
    switches: [{ key: 'hunt:spine', on: true, starts: null, ends: new Date(Date.now() + 9 * day).toISOString() }],
    updated_at: '2026-12-08T00:00:00Z', by: 'jim',
  }));
  await page.route((u) => u.pathname === '/__wishes', reply({ waiting: [{ issue: 40, emails: ['sam@example.com'], since: '2026-12-01T00:00:00Z' }] }));
  await page.route((u) => u.pathname === '/__letter', reply({ list: [{ email: 'ana@example.com', at: '2026-12-02T00:00:00Z', source: 'title', consent: 1 }] }));
  await page.goto(`${base}admin/?stats=/__stats&traffic=/__traffic&limits=/__limits&gh=/__gh&board=/__board&wishes=/__wishes&letter=/__letter`);
  await page.locator('.admin-letter-count', { hasText: '1 on the list' }).waitFor({ timeout: 10_000 });
  await page.locator('.admin-waiters', { hasText: 'sam@example.com' }).waitFor({ timeout: 10_000 });
  await page.locator('.board-notice legend', { hasText: 'Low tide at Alki' }).waitFor({ timeout: 10_000 });
  await page.locator('.switches-editor legend', { hasText: 'on now · until' }).waitFor({ timeout: 10_000 });
  await page.locator('.admin-nav a', { hasText: 'Pull requests' }).click();
  await page.locator('.admin-nav a[aria-current]', { hasText: 'Pull requests' }).waitFor({ timeout: 5_000 });
  await page.locator('.admin-rank', { hasText: 'l.instagram.com' }).waitFor({ timeout: 10_000 });
  await page.locator('.admin-limits .is-close', { hasText: '74%' }).waitFor({ timeout: 10_000 });
  await page.locator('.admin-top:not(.admin-limits) th', { hasText: 'the snack crow' }).waitFor({ timeout: 10_000 });
  await page.locator('.admin-pulls', { hasText: 'Check passed' }).waitFor({ timeout: 10_000 });
  await page.locator('.admin-list', { hasText: 'more dinosaurs' }).waitFor({ timeout: 10_000 });
  assertClean();

  // /admin/design/: Mike's pieces, then every token, sprite and piece of UI, drawn by the map's own code
  check('/admin/design/ page');
  await page.locator('.pages-nav a', { hasText: 'Design' }).click();
  await page.locator('.pages-nav a[aria-current="page"]', { hasText: 'Design' }).waitFor({ timeout: 10_000 });
  await page.locator('section[aria-labelledby="ui"] .burrow').waitFor({ timeout: 10_000 });
  await page.locator('.design-cards.is-tokens .design-card', { hasText: 'catFace' }).waitFor({ timeout: 10_000 });
  await page.locator('.design-sprite', { hasText: 'The snack crow' }).waitFor({ timeout: 10_000 });
  await page.locator('.design-install.is-open', { hasText: 'The Big Cup' }).waitFor({ timeout: 10_000 });
  await page.locator('.design-play.is-ready', { hasText: 'DUCK SCROLLER' }).waitFor({ timeout: 10_000 });
  assertClean();

  // the notice board (net/board.ts): on the title screen, then the crier on the map; GO THERE hops to the place
  check('notice board → title card, crier');
  await page.goto(`${base}?solo&board=/__board`);
  await page.locator('.title-board', { hasText: 'Low tide at Alki' }).waitFor({ timeout: 10_000 });
  await page.locator('.title-start').click();
  await page.locator('.hud-spots').waitFor();
  if (await page.locator('.dialog').count()) await dismiss('.dialog'); // Mike's welcome, where it's still a dialog
  await page.locator('.crier button', { hasText: 'GO THERE' }).click({ timeout: 10_000 });
  if (await page.locator('.crier').count()) throw new Error('the crier is still up after GO THERE');
  // the board's switches turned the hunt on, with an end date: the pocket counts down
  await page.locator('.corner-pocket').click({ timeout: 10_000 });
  await page.locator('.pocket-ends', { hasText: 'ENDS IN' }).waitFor({ timeout: 10_000 });
  // the burrow's shelf shows the hunt that's on as an outline, until it's finished
  await page.locator('.corner-burrow').click();
  await page.locator('.burrow-shelf li.is-on', { hasText: 'UP THE SPINE' }).waitFor({ timeout: 10_000 });
  assertClean();

  // a wish this browser sent, since built (net/myWishes.ts): the map says so; GO SEE IT hops there
  check('your wish is built → the map says so');
  await page.route((u) => u.pathname.startsWith('/__built/'), reply({
    schema: 1,
    changes: [{ pr: 64, sha: 'abc1234', title: 'Gulls', url: 'u', merged_at: '2026-11-15T00:24:24Z', dir: 'x', ideas: [], story: {}, authors: [], files: 1, additions: 1, deletions: 0, areas: [], tags: [],
      shots: [{ query: 'at=47.5793,-122.4093', lat: 47.5793, lon: -122.4093, label: null, before: null, after: null, moving: null }], census: null }],
    wishes: [{ issue: 40, url: 'u', asked_at: '2026-11-05T00:00:00Z', text: 'Gulls on the beach', name: null, street: null, state: 'closed:completed', answered_by: [{ pr: 64, sha: 'abc1234', merged_at: '2026-11-15T00:24:24Z' }] }],
  }));
  await page.evaluate(() => localStorage.setItem('bearisland-my-wishes', JSON.stringify([{ issue: 40, text: 'Gulls on the beach', at: '2026-11-05T00:00:00Z' }])));
  await page.goto(`${base}?solo&src=/__built/`);
  await page.locator('.title-start').click();
  await page.locator('.hud-spots').waitFor();
  await page.locator('.crier-wish', { hasText: 'Gulls on the beach' }).waitFor({ timeout: 10_000 });
  await page.locator('.crier-wish button', { hasText: 'GO SEE IT' }).click();
  if (await page.locator('.crier-wish').count()) throw new Error('the wish card is still up after GO SEE IT');
  if (!(await page.evaluate(() => localStorage.getItem('bearisland-my-wishes') ?? '')).includes('"heard":true')) throw new Error('the wish should be marked heard');
  assertClean();

  // "join the list" on the title screen (ui/JoinList.tsx), with a stand-in captcha and Worker
  check('join the list from the title screen');
  await page.route((u) => u.hostname === 'challenges.cloudflare.com', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: "window.turnstile={render(el,o){setTimeout(()=>o.callback('tok'),10);return 'w'},reset(){},remove(){}};" }),
  );
  let joined = null;
  await page.route((u) => u.pathname === '/__wish/join', (route) => {
    joined = JSON.parse(route.request().postData() ?? '{}');
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true }) });
  });
  await page.goto(`${base}?solo&wish=/__wish`);
  await page.locator('.title-join').click();
  await page.locator('#join-email').fill('ana@example.com');
  await page.locator('.join button[type=submit]:not([disabled])').click();
  await page.locator('.join .idea-thanks').waitFor({ timeout: 10_000 });
  if (joined?.email !== 'ana@example.com' || joined?.consent !== 1 || joined?.token !== 'tok') throw new Error(`join sent ${JSON.stringify(joined)}`);
  await page.locator('.join .idea-thanks button').click();
  await page.locator('.title-start').waitFor();
  assertClean();

  console.log(`smoke ok: boots, LOOK, arcade, ${titles.length} cabinets, the bear, ?open= links, a sign's ride, the snack crow, /overview/, /story/, /admin/, /admin/design/, the notice board and a switch, a built wish, joining the list`);
} catch (e) {
  mkdirSync('screenshots/smoke', { recursive: true });
  await page.screenshot({ path: 'screenshots/smoke/failure.png' }).catch(() => {});
  console.error(`\nsmoke FAILED at "${step}": ${e.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
