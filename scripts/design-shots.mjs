/**
 * npm run design:shots [-- <id> …] — with `npm run dev` up (set MAP_URL if Vite isn't on 5173): a still of every game
 * and ride on /admin/design/ ("Games & rides") and every installation's scene (`spot-<id>`), taken through its own
 * `?open=` link in Chrome, so the design page can show what each looks like in the game. Writes public/design/<id>.jpg
 * and src/admin/design/shots.json (id → date). Commit both. Give ids to retake just those (`-- spot-cup`).
 * Before the shot it reads through any intro (presses {A} while a dialog is up), then Home, which takes a scene with
 * versions back to its first, so the still shows the scene itself, the same each time.
 * A card that can be shot has `data-shot="<id>"` and its link `data-shoot` (DesignPage.tsx).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';

const { chromium } = await import(`${homedir()}/code/games/arcade/node_modules/playwright-core/index.mjs`);
const BASE = process.env.MAP_URL ?? 'http://localhost:5173/';
const only = process.argv.slice(2);
/** long enough for a three.js scene to load and settle */
const SETTLE_MS = 6000;
const SHOTS = 'src/admin/design/shots.json';

const b = await chromium.launch({ channel: 'chrome' });
const page = await b.newPage({ viewport: { width: 960, height: 600 } });
// everything the design page can open, read off the page itself
await page.goto(new URL('admin/design/', BASE).href);
await page.locator('[data-shot]').first().waitFor();
const games = await page.$$eval('[data-shot]', (cards) =>
  cards.map((c) => ({ id: c.dataset.shot, href: c.querySelector('a[data-shoot]')?.getAttribute('href') ?? null })).filter((g) => g.href),
);

mkdirSync('public/design', { recursive: true });
const taken = JSON.parse(readFileSync(SHOTS, 'utf8'));
const today = new Date().toISOString().slice(0, 10);
for (const g of games) {
  if (only.length && !only.includes(g.id)) continue;
  // pinned clock and chance, so a retake looks the same (midday: the rides and viewfinder in daylight)
  const url = new URL(g.href, BASE);
  url.searchParams.set('time', '2026-07-15T13:00');
  url.searchParams.set('seed', '7');
  url.searchParams.set('solo', '');
  const p = await b.newPage({ viewport: { width: 960, height: 600 } });
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  await p.goto(url.href);
  await p.waitForTimeout(SETTLE_MS);
  // read through the intro: one press finishes typing a line, the next goes on
  for (let i = 0; i < 16 && (await p.locator('.dialog').count()); i++) {
    await p.keyboard.press('Space');
    await p.waitForTimeout(250);
  }
  await p.keyboard.press('Home');
  await p.waitForTimeout(800);
  await p.screenshot({ path: `public/design/${g.id}.jpg`, type: 'jpeg', quality: 72 });
  await p.close();
  taken[g.id] = today;
  console.log(`${g.id}: public/design/${g.id}.jpg${errors.length ? `  (page errors: ${errors.join('; ')})` : ''}`);
}
writeFileSync(SHOTS, JSON.stringify(Object.fromEntries(Object.entries(taken).sort()), null, 2) + '\n');
await b.close();
