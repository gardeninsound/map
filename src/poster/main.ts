/**
 * The island poster: the whole map at once, drawn by the map's own code (ground, houses, landmarks and
 * every character's own plugin), with the street names, numbered lemons, index and key laid over it.
 * Dev only: /poster/ isn't in the build. `npm run poster` (scripts/poster.mjs) saves it as files.
 */
import '@fontsource/press-start-2p/400.css';
import { CHUNK, CityGame, clockFromSearch, createWorld, groundShadow, INK, PAL, setClock, TS, type CityPlugin, type DrawContext, type DrawItem, type Vec } from '../city';
import { ChunkCache } from '../city/render/tileArt';
import { START } from '../content/locations';
import { createIsland, type PluginId } from '../game/plugins';
import { buildLemons } from '../game/sprites';
import { POSTER } from './config';
import { fit, spread, streetNames, wrap, type Box } from './layout';

const { mat, size, dpi, lemonScale, tag } = POSTER;
const font = (px: number) => `${px}px "Press Start 2P", sans-serif`;
const CREAM = PAL.wall;

async function draw() {
  setClock(clockFromSearch(POSTER.clock));
  await document.fonts.load(font(16));

  // the island, set up as the game does it (plugins change the ground when they attach) but never started
  const world = createWorld();
  const island = createIsland({ visitors: null });
  const plugins = Object.values(island).filter((p) => p !== null);
  const game = new CityGame(document.createElement('canvas'), world, { start: world.project(START.lat, START.lon), plugins });

  const W = world.w * TS, H = world.h * TS;
  const canvas = document.createElement('canvas');
  canvas.width = W + 2 * mat;
  canvas.height = H + 2 * mat;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = CREAM;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = INK;
  ctx.fillRect(mat - 16, mat - 16, W + 32, H + 32);
  ctx.save();
  ctx.translate(mat, mat);
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();

  // the ground; chunks are twice as fine as the poster, so they're averaged down
  const chunks = new ChunkCache(world);
  const span = CHUNK * TS;
  ctx.imageSmoothingQuality = 'high';
  for (let cy = 0; cy * CHUNK < world.h; cy++) {
    for (let cx = 0; cx * CHUNK < world.w; cx++) ctx.drawImage(chunks.get(cx, cy), cx * span, cy * span, span, span);
    await new Promise((r) => setTimeout(r)); // let the browser breathe
  }
  ctx.imageSmoothingEnabled = false;

  const write = (text: string, x: number, y: number, px: number, fill: string, stroke?: string, align: CanvasTextAlign = 'left') => {
    ctx.font = font(px);
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    if (stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(4, px / 4);
      ctx.strokeStyle = stroke;
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  };

  // street names, on the asphalt
  for (const s of streetNames(world.roadLines, (x, y) => world.streetAt(x, y), POSTER.streetRepeat)) {
    ctx.save();
    ctx.translate(Math.round(s.x * TS), Math.round(s.y * TS));
    ctx.rotate(s.angle);
    write(s.name.toUpperCase(), 0, 0, s.size, PAL.sidewalk, undefined, 'center');
    ctx.restore();
  }

  // everyone and everything on the map. The first pass has them fetch their pictures, the second draws
  const cast = Object.entries(island).flatMap(([id, p]) => (p && !POSTER.leaveOut.includes(id as PluginId) ? [p as CityPlugin] : []));
  const items: DrawItem[] = [];
  const pass = (to: CanvasRenderingContext2D) => {
    items.length = 0;
    const toScreen = (q: Vec) => ({ x: Math.round(q.x * TS), y: Math.round(q.y * TS) });
    const dc: DrawContext = {
      ctx: to, time: 1, cam: { x: 0, y: 0 }, view: { w: W, h: H }, toScreen,
      onScreen: (s, m = 32) => s.x > -m && s.y > -m && s.x < W + m && s.y < H + m,
      push: (item) => items.push(item),
    };
    for (const p of cast) {
      to.save();
      p.draw?.(dc, game);
      to.restore();
    }
  };
  pass(document.createElement('canvas').getContext('2d')!);
  await new Promise((r) => setTimeout(r, 2500));
  pass(ctx);
  for (const npc of game.npcs) {
    if (npc.custom || npc.inactive) continue;
    const x = Math.round(npc.pos.x * TS), y = Math.round(npc.pos.y * TS);
    items.push({
      y: npc.pos.y,
      draw: () => {
        groundShadow(ctx, x, y, 10);
        ctx.drawImage(npc.sprite[npc.facing][0], x - 8, y - 15);
      },
    });
  }
  for (const it of items.sort((a, b) => a.y - b.y)) {
    ctx.save();
    it.draw();
    ctx.restore();
  }

  // the lemons: a small one on the exact spot, a big numbered one as near as they all fit
  const lemon = buildLemons().ripe[0];
  const spots = island.art.places;
  const lw = lemon.width * lemonScale, lh = lemon.height * lemonScale;
  const pins = spots.map((p) => ({ x: p.x * TS, y: p.y * TS }));
  // the big one floats, so it has no shadow (the see-through pixels)
  const floating = document.createElement('canvas');
  floating.width = lemon.width;
  floating.height = lemon.height;
  const fx = floating.getContext('2d')!;
  fx.drawImage(lemon, 0, 0);
  const px = fx.getImageData(0, 0, lemon.width, lemon.height);
  for (let i = 3; i < px.data.length; i += 4) if (px.data[i] < 255) px.data[i] = 0;
  fx.putImageData(px, 0, 0);
  // each box holds the lemon and the number tag on its right side
  const big = spread(pins.map((p) => ({ x: p.x + tag / 2, y: p.y - lh * 0.8, w: lw + tag, h: lh })), { w: W, h: H }, 16, pins.map((p) => ({ ...p, w: lemon.width, h: lemon.height })));

  // names: neighborhoods, then parks and schools, biggest first, wherever they fit
  const labels = world.labels
    .filter((l) => l.kind === 'hood' || l.size >= (l.kind === 'park' ? POSTER.minPark : POSTER.minSchool))
    .sort((a, b) => Number(b.kind === 'hood') - Number(a.kind === 'hood') || b.size - a.size)
    .map((l) => {
      const px = l.kind === 'hood' ? size.hood : l.kind === 'school' ? 16 : l.size > 1500 ? 48 : l.size > 400 ? 32 : 24;
      // Lushootseed has no capital letters
      const lines = wrap(l.name, l.kind === 'hood' ? 9 : 16).map((t) => (/[ʷəʔ]/.test(l.name) || l.kind === 'school' ? t : t.toUpperCase()));
      const box: Box = { x: l.x * TS, y: l.y * TS, w: Math.max(...lines.map((t) => t.length)) * px, h: lines.length * px * 1.4 };
      // all of it on the map
      box.x = Math.max(box.w / 2 + 24, Math.min(W - box.w / 2 - 24, box.x));
      return { l, px, lines, box };
    });
  const placed = fit(labels.map((l) => l.box), big);
  labels.forEach(({ l, px, lines }, i) => {
    const b = placed[i];
    if (!b) return;
    const [fill, stroke] = l.kind === 'hood' ? ['#f2c14a', INK] : l.kind === 'park' ? ['#eef5e4', '#3d4a1c'] : [CREAM, INK];
    lines.forEach((t, n) => write(t, b.x, b.y + (n - (lines.length - 1) / 2) * px * 1.4, px, fill, stroke, 'center'));
  });

  const number = (n: number, x: number, y: number, px: number) => {
    const r = px * 1.15;
    ctx.fillStyle = INK;
    ctx.fillRect(x - r - 6, y - r - 6, 2 * r + 12, 2 * r + 12);
    ctx.fillStyle = CREAM;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    write(String(n), x + px * 0.06, y + px * 0.06, px, INK, undefined, 'center');
  };
  big.forEach((b, i) => {
    for (const [w, c] of [[14, INK], [6, '#ffe066']] as const) {
      ctx.lineWidth = w;
      ctx.strokeStyle = c;
      ctx.beginPath();
      ctx.moveTo(b.x - tag / 2, b.y);
      ctx.lineTo(pins[i].x, pins[i].y);
      ctx.stroke();
    }
    ctx.drawImage(lemon, Math.round(pins[i].x) - lemon.width / 2, Math.round(pins[i].y) - 14);
  });
  big.forEach((b, i) => {
    ctx.drawImage(floating, Math.round(b.x - b.w / 2), Math.round(b.y - lh / 2), lw, lh);
    number(i + 1, Math.round(b.x + b.w / 2 - 52), Math.round(b.y - lh * 0.07), 40);
  });

  // the words, out in the Sound
  const at = (k: keyof typeof POSTER.at) => ({ x: POSTER.at[k][0] * TS, y: POSTER.at[k][1] * TS });
  const t = at('title');
  POSTER.title.forEach((line, i) => write(line, t.x, t.y + size.title * (0.5 + i * 1.15), size.title, '#f2c14a', INK));
  const below = t.y + size.title * 1.15 * POSTER.title.length + size.subtitle;
  POSTER.subtitle.forEach((line, i) => write(line, t.x, below + i * size.subtitle * 1.6, size.subtitle, CREAM, INK));

  const ix = at('index');
  let y = ix.y;
  spots.forEach((s, i) => {
    number(i + 1, ix.x + size.index, y + size.index * 0.6, size.index * 0.7);
    write(s.name, ix.x + size.index * 2.6, y, size.index, CREAM, INK);
    const where = wrap(s.approx ? `${s.where} (${POSTER.approx})` : s.where, 50);
    where.forEach((w, n) => write(w, ix.x + size.index * 2.6, y + size.index * 1.2 + n * size.where * 1.4, size.where, PAL.foam, INK));
    y += size.index * 3.2 + (where.length - 1) * size.where * 1.4;
  });

  const k = at('key');
  const line = size.notes * 1.7;
  ctx.drawImage(lemon, k.x, k.y - 60, lemon.width * 5, lemon.height * 5);
  wrap(POSTER.legend, 26).forEach((w, i) => write(w, k.x + 150, k.y - 20 + i * line, size.notes, CREAM, INK));
  // the scale: half a mile and a kilometre, and the ratio at the poster's print size
  const mPerPx = world.tileMeters / TS;
  const bar = (m: number, label: string, y: number) => {
    const w = Math.round(m / mPerPx);
    ctx.fillStyle = INK;
    ctx.fillRect(k.x - 6, y - 6, w + 12, 36);
    for (let q = 0; q < 4; q++) {
      ctx.fillStyle = q % 2 ? PAL.roofs[1] : CREAM;
      ctx.fillRect(k.x + (w * q) / 4, y, w / 4, 24);
    }
    write(label, k.x + w + 32, y + 14, size.notes, CREAM, INK);
  };
  bar(804.672, 'half a mile', k.y + 170);
  bar(1000, '1 km', k.y + 250);
  const houses = world.houses.filter((_, i) => i % 6 === 5 && world.houses[i] === 0).length;
  const ratio = Math.round((mPerPx * dpi) / 0.0254 / 100) * 100;
  [
    `North is up. About 1:${ratio.toLocaleString('en-US')} in print.`,
    ...POSTER.notes,
    `${houses.toLocaleString('en-US')} houses.`,
    world.attribution,
  ].forEach((s, i) => write(s, k.x, k.y + 370 + i * line, i > POSTER.notes.length + 1 ? size.where : size.notes, CREAM, INK));

  ctx.restore();
  document.getElementById('status')!.remove();
  document.body.append(canvas);
  return {
    canvas,
    dpi,
    guesses: spots.filter((s) => s.approx).map((s) => s.name),
    unplaced: labels.filter((_, i) => !placed[i]).map(({ l }) => l.name),
  };
}

// for scripts/poster.mjs
(window as unknown as { __poster: Promise<unknown> }).__poster = draw();
