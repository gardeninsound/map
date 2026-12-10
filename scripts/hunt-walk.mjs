/**
 * npm run hunt:walk [-- <hunt id>] — with `npm run dev` up (set MAP_URL if Vite isn't on 5173): plays the hunt that
 * `?hunt=<id>` shows (no id: the first hunt) from start to finish in Chrome, the way a visitor would: stands at each glint, checks the card
 * says "Something glints here", presses {A}, reads every line, and checks the pocket counts up. Prints each find
 * with the gap to the last one and anything else within reach that could win {A} instead, then the burrow.
 * Shots of each glint: screenshots/hunt-walk/. Exits non-zero if a find can't be found or the page errors.
 * Run it before switching a new hunt on.
 */
import { mkdirSync } from 'node:fs';
import { homedir } from 'node:os';

const { chromium } = await import(`${homedir()}/code/games/arcade/node_modules/playwright-core/index.mjs`);
const BASE = process.env.MAP_URL ?? 'http://localhost:5173/';
const OUT = 'screenshots/hunt-walk';
const ID = process.argv[2] ?? '';
mkdirSync(OUT, { recursive: true });

const b = await chromium.launch({ channel: 'chrome' });
const p = await (await b.newContext({ viewport: { width: 900, height: 640 } })).newPage();
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
let failed = false;
const fail = (why) => {
  failed = true;
  console.log(`  ✗ ${why}`);
};

await p.goto(`${BASE}?solo&hunt${ID ? `=${encodeURIComponent(ID)}` : ''}&time=2026-12-09T12:00&seed=1&at=47.5612,-122.3870`);
await p.evaluate(() => localStorage.removeItem('bearisland-pocket'));
await p.reload();
await p.locator('.corner-pocket').waitFor({ timeout: 15_000 });
await p.waitForTimeout(1500);
const total = Number((await p.locator('.corner-pocket').innerText()).split('/')[1]);
console.log(`${await p.evaluate(() => window.__hunt?.hunt?.title)}: ${total} finds\n`);

let prev = null;
for (let i = 0; i < total; i++) {
  const t = await p.evaluate(() => {
    const g = window.__game;
    const t = g.allTargets().find((x) => x.kind === 'hunt');
    if (!t) return null;
    const crowd = g
      .allTargets()
      .filter((o) => o.key !== t.key && Math.hypot(o.x - t.x, o.y - t.y) < 2.2)
      .map((o) => `${o.label?.name ?? o.key} (${Math.hypot(o.x - t.x, o.y - t.y).toFixed(1)})`);
    return { key: t.key, x: t.x, y: t.y, crowd };
  });
  if (!t) {
    fail(`find ${i + 1}: no glint anywhere`);
    break;
  }
  const gap = prev ? Math.hypot(t.x - prev.x, t.y - prev.y).toFixed(0) : '-';
  await p.evaluate(({ x, y }) => window.__game.teleport({ x, y }), t);
  await p.waitForTimeout(700);
  const card = (await p.locator('[class*=nearby]').first().innerText().catch(() => '')).replace(/\s+/g, ' ');
  await p.screenshot({ path: `${OUT}/${i + 1}-${t.key.split(':')[1]}.png`, clip: { x: 300, y: 200, width: 300, height: 240 } });
  console.log(`${i + 1}. ${t.key.split(':')[1]} at (${t.x.toFixed(1)}, ${t.y.toFixed(1)}), ${gap} tiles from the last`);
  if (t.crowd.length) console.log(`   within reach too: ${t.crowd.join(', ')}`);
  if (!card.includes('Something glints here')) fail(`standing on it, the card says "${card}"`);
  await p.keyboard.press('Space');
  await p.waitForTimeout(400);
  const lines = new Set();
  for (let k = 0; k < 10 && (await p.locator('.dialog').count()); k++) {
    await p.keyboard.press('Space'); // finish the typewriter
    await p.waitForTimeout(150);
    lines.add((await p.locator('.dialog').innerText().catch(() => '')).replace(/\s+/g, ' ').replace(/ ▼$/, ''));
    await p.keyboard.press('Space');
    await p.waitForTimeout(250);
  }
  for (const l of lines) console.log(`   ${l}`);
  const count = Number((await p.locator('.corner-pocket').innerText()).match(/(\d+)\//)?.[1]);
  if (count !== i + 1) fail(`the pocket says ${count}, not ${i + 1}`);
  prev = t;
}

await p.locator('.corner-burrow').click();
await p.waitForTimeout(300);
console.log(`\nburrow: ${(await p.locator('.burrow-shelf').innerText()).replace(/\s+/g, ' ')}`);
if (errors.length) fail(`page errors: ${errors.join(' | ')}`);
console.log(failed ? '\nhunt walk: FAILED' : '\nhunt walk ok');
await b.close();
process.exit(failed ? 1 : 0);
