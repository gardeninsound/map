/**
 * Downtown Seattle from Duwamish Head, as a pixel panorama (the Alki viewfinder): the layout is
 * pure data, tested; `paintSkyline` draws it. Looking across Elliott Bay from north (left) to
 * south (right): Magnolia's bluff, Queen Anne Hill with its radio masts and the Space Needle in
 * front, Belltown, the Great Wheel on the waterfront, the downtown towers (Columbia Center the
 * tallest), Smith Tower, the two stadiums, the port's cranes, and Mount Rainier far off to the
 * south-east. Native pixels; the viewfinder scales it up.
 */

export const PANO_W = 1280;
export const PANO_H = 200;
/** where the water meets the shore */
export const HORIZON = 150;
/** seconds a quarter buys */
export const VIEW_SECONDS = 60;

export interface Landmark {
  name: string;
  /** its middle, px across the panorama */
  x: number;
}

/** what you can pick out, left to right (north to south) */
export const LANDMARKS: Landmark[] = [
  { name: 'Magnolia', x: 90 },
  { name: 'Queen Anne Hill', x: 300 },
  { name: 'Space Needle', x: 318 },
  { name: 'Great Wheel', x: 560 },
  { name: 'Columbia Center', x: 712 },
  { name: 'Smith Tower', x: 832 },
  { name: 'Lumen Field', x: 905 },
  { name: 'T-Mobile Park', x: 985 },
  { name: 'Port cranes', x: 1090 },
  { name: 'Mount Rainier', x: 1190 },
];

/** Keep the view on the panorama: `off` is the left edge of a `view`-wide window. */
export const clampPan = (off: number, view: number) => Math.max(0, Math.min(PANO_W - view, off));

/** The sky by the hour (local): day, dusk (and dawn), or night with the lights on. */
export function skyAt(hour: number): 'day' | 'dusk' | 'night' {
  if (hour >= 8 && hour < 17) return 'day';
  if ((hour >= 17 && hour < 19) || (hour >= 6 && hour < 8)) return 'dusk';
  return 'night';
}

type Ctx = CanvasRenderingContext2D;
const px = (ctx: Ctx, c: string, x: number, y: number, w = 1, h = 1) => {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
/** a repeatable 0..1 */
const rnd = (n: number) => {
  const s = Math.sin(n * 127.1) * 43758.5453;
  return s - Math.floor(s);
};

const SKY = {
  day: { top: '#7fb4e0', low: '#cfe4ef', far: '#9ab0c4', near: '#6d7f94', glass: '#a9c4dc', water: '#3f6f8a', lit: '#cfe4ef' },
  dusk: { top: '#4a4f8a', low: '#f3a86b', far: '#7a6a8a', near: '#4a4560', glass: '#f3c48a', water: '#4a5a7a', lit: '#ffd27a' },
  night: { top: '#0f1430', low: '#2a2f5a', far: '#2a2f48', near: '#1c2036', glass: '#2a3050', water: '#1a2440', lit: '#ffd27a' },
};

/**
 * Paint the panorama at clock `t` (seconds, for the ferry and the Wheel) and `hour` (the sky).
 */
export function paintSkyline(ctx: Ctx, hour: number, t: number) {
  const phase = skyAt(hour);
  const C = SKY[phase];
  const night = phase !== 'day';
  // sky: bands from the top colour down to the low one
  const top = parseInt(C.top.slice(1), 16), low = parseInt(C.low.slice(1), 16);
  for (let y = 0; y < HORIZON; y++) {
    const k = Math.min(1, y / HORIZON);
    const ch = (s: number) => Math.round(((top >> s) & 255) * (1 - k) + ((low >> s) & 255) * k);
    px(ctx, `rgb(${ch(16)},${ch(8)},${ch(0)})`, 0, y, PANO_W, 1);
  }
  if (phase === 'night') for (let i = 0; i < 70; i++) px(ctx, '#f3efe4', rnd(i) * PANO_W, rnd(i + 99) * 70, 1, 1);

  // Mount Rainier, far off, pale, with its snow
  const rx = 1190, rTop = HORIZON - 96;
  for (let y = rTop; y < HORIZON; y++) {
    const half = (y - rTop) * 1.9 + Math.sin(y * 0.3) * 2;
    px(ctx, y < rTop + 26 ? (night ? '#8a8fb0' : '#f3f5fa') : C.far, rx - half, y, half * 2, 1);
  }

  // Magnolia's bluff, Queen Anne Hill (houses and three radio masts)
  const hill = (x0: number, x1: number, h: number, color: string) => {
    for (let x = x0; x < x1; x++) {
      const k = (x - x0) / (x1 - x0);
      const hh = h * Math.sin(Math.PI * k) ** 0.6;
      px(ctx, color, x, HORIZON - hh, 1, hh);
    }
  };
  hill(-20, 200, 32, night ? '#1e2a2a' : '#4f7a5a');
  hill(170, 440, 58, night ? '#1a2428' : '#5a7a5e');
  for (let i = 0; i < 90; i++) {
    const x = 190 + rnd(i + 3) * 230, k = (x - 170) / 270;
    const y = HORIZON - 58 * Math.sin(Math.PI * k) ** 0.6 + 3 + rnd(i + 7) * 40;
    if (y < HORIZON - 2) px(ctx, night ? (rnd(i) < 0.5 ? C.lit : '#2a2a3a') : rnd(i) < 0.5 ? '#e8e0d0' : '#b85a4a', x, y, 2, 1);
  }
  for (const mx of [282, 300, 352]) {
    px(ctx, '#c84a3a', mx, HORIZON - 58 - 38, 1, 38);
    for (let y = HORIZON - 96; y < HORIZON - 58; y += 6) px(ctx, '#f3efe4', mx, y, 1, 3);
    if (night) px(ctx, '#ff4a4a', mx, HORIZON - 97, 1, 1);
  }

  // the downtown towers: filler blocks first, then the ones you can name
  const glassy = (x: number, w: number, h: number, body: string, seed: number) => {
    px(ctx, body, x, HORIZON - h, w, h);
    for (let y = HORIZON - h + 3; y < HORIZON - 2; y += 3)
      for (let xx = x + 1; xx < x + w - 1; xx += 2) {
        const on = rnd(seed + xx * 3.1 + y * 7.7) < (night ? 0.45 : 0.6);
        if (on) px(ctx, night ? C.lit : C.glass, xx, y, 1, 1);
      }
  };
  for (let i = 0; i < 46; i++) {
    const x = 430 + rnd(i + 11) * 450, w = 8 + rnd(i + 12) * 12, h = 20 + rnd(i + 13) * (x > 600 && x < 780 ? 70 : 40);
    glassy(x, w, h, rnd(i) < 0.5 ? C.near : C.far, i * 13);
  }
  // Belltown and the downtown core
  glassy(470, 14, 62, C.near, 501);
  glassy(605, 16, 92, '#5a6a7a', 502); // 1201 Third, with its crown
  px(ctx, C.near, 607, HORIZON - 98, 12, 6);
  px(ctx, C.near, 610, HORIZON - 103, 6, 5);
  glassy(640, 18, 104, '#4a5a6a', 503); // Rainier Square Tower, its base sloped in
  for (let y = 0; y < 30; y++) px(ctx, C.water, 640 + 9 - Math.round(y * 0.3), HORIZON - y, Math.round(y * 0.3) + 1, 1);
  glassy(668, 16, 84, '#6a7a8a', 504); // Two Union Square
  // Columbia Center: tallest, dark, three stepped lobes
  glassy(700, 24, 128, '#2a2f3a', 505);
  px(ctx, '#2a2f3a', 704, HORIZON - 138, 16, 10);
  px(ctx, '#2a2f3a', 708, HORIZON - 144, 8, 6);
  if (night) px(ctx, '#ff4a4a', 711, HORIZON - 145, 2, 1);
  glassy(732, 14, 70, C.near, 506);
  glassy(760, 18, 58, '#7a8a9a', 507);
  // Smith Tower: white, its little pyramid on top
  px(ctx, '#e8e4da', 826, HORIZON - 62, 12, 62);
  for (let y = HORIZON - 58; y < HORIZON - 2; y += 4) px(ctx, night ? C.lit : '#9aa0b0', 828, y, 8, 1);
  for (let y = 0; y < 14; y++) px(ctx, '#e8e4da', 832 - y * 0.4, HORIZON - 62 - 14 + y, 2 + y * 0.8, 1);
  px(ctx, '#e8e4da', 832, HORIZON - 80, 1, 4);

  // the Space Needle, in front of Queen Anne
  const nx = 318;
  for (let y = HORIZON - 108; y < HORIZON; y++) {
    const k = (y - (HORIZON - 108)) / 108;
    const spread = 1 + k * 5;
    px(ctx, night ? '#c8c8d8' : '#f3efe4', nx - spread, y, 1, 1);
    px(ctx, night ? '#c8c8d8' : '#f3efe4', nx + spread, y, 1, 1);
  }
  px(ctx, night ? '#c8c8d8' : '#f3efe4', nx - 1, HORIZON - 60, 3, 1);
  // the saucer
  px(ctx, '#2a2a3a', nx - 9, HORIZON - 112, 19, 2);
  px(ctx, night ? C.lit : '#e8a35a', nx - 8, HORIZON - 110, 17, 2);
  px(ctx, '#f3efe4', nx - 6, HORIZON - 108, 13, 1);
  px(ctx, '#f3efe4', nx, HORIZON - 124, 1, 12);
  if (night) px(ctx, '#ff4a4a', nx, HORIZON - 125, 1, 1);

  // the Great Wheel on its pier, slowly turning
  const wx = 560, wy = HORIZON - 24, wr = 17;
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    px(ctx, night ? (i % 2 ? C.lit : '#7ab8ff') : '#f3efe4', wx + Math.cos(a) * wr, wy + Math.sin(a) * wr, 1, 1);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + t * 0.15;
    for (let r = 2; r < wr; r += 2) px(ctx, '#c8c8d8', wx + Math.cos(a) * r, wy + Math.sin(a) * r, 1, 1);
    px(ctx, i % 2 ? '#e84a5f' : '#2f6fd8', wx + Math.cos(a) * wr - 1, wy + Math.sin(a) * wr, 3, 2);
  }
  px(ctx, '#8a8a9a', wx - 1, wy, 2, HORIZON - wy);
  px(ctx, '#6a5a4a', wx - 30, HORIZON - 4, 60, 4);

  // the stadiums: Lumen Field's two roof arcs, T-Mobile Park's roof
  for (const [cx, w, h] of [[892, 26, 14], [918, 26, 14]] as const) {
    for (let x = -w / 2; x < w / 2; x++) px(ctx, '#d8d8e0', cx + x, HORIZON - 10 - h * Math.cos((x / w) * Math.PI), 1, 2);
    px(ctx, C.near, cx - w / 2, HORIZON - 10, w, 10);
  }
  px(ctx, '#3a6a4a', 960, HORIZON - 26, 50, 26);
  for (let x = 0; x < 54; x++) px(ctx, '#8a8a9a', 958 + x, HORIZON - 26 - 10 * Math.sin((x / 54) * Math.PI), 1, 2);

  // the port's cranes, the colour of rust
  for (let i = 0; i < 5; i++) {
    const cx = 1040 + i * 26, ch = 46 + (i % 2) * 6;
    const red = '#c8502a';
    px(ctx, red, cx, HORIZON - ch, 2, ch);
    px(ctx, red, cx + 10, HORIZON - ch, 2, ch);
    px(ctx, red, cx - 14, HORIZON - ch, 34, 2);
    px(ctx, red, cx - 8, HORIZON - ch - 10, 2, 10);
    for (let k = 0; k < 10; k++) px(ctx, red, cx - 8 + k * 1.4, HORIZON - ch - 10 + k, 1, 1);
    if (night) px(ctx, '#ff4a4a', cx - 8, HORIZON - ch - 11, 1, 1);
  }

  // the shore, then Elliott Bay with its glints and a ferry going across
  px(ctx, night ? '#1a1a24' : '#5a5048', 0, HORIZON - 2, PANO_W, 3);
  px(ctx, C.water, 0, HORIZON + 1, PANO_W, PANO_H - HORIZON - 1);
  for (let i = 0; i < 260; i++) {
    const y = HORIZON + 3 + rnd(i + 500) * (PANO_H - HORIZON - 4);
    const x = (rnd(i + 600) * PANO_W + t * (2 + (y - HORIZON) * 0.1)) % PANO_W;
    px(ctx, night ? 'rgba(255,210,122,0.35)' : 'rgba(255,255,255,0.4)', x, y, 2 + rnd(i) * 4, 1);
  }
  const fx = ((t * 6) % (PANO_W + 200)) - 100, fy = HORIZON + 18;
  px(ctx, '#2a2a3a', fx, fy + 6, 46, 2);
  px(ctx, '#f3efe4', fx + 2, fy + 1, 42, 5);
  px(ctx, '#3a7a4a', fx + 2, fy + 5, 42, 2);
  px(ctx, '#f3efe4', fx + 12, fy - 3, 22, 4);
  px(ctx, '#2a2a3a', fx + 21, fy - 7, 3, 4);
  for (let x = fx + 4; x < fx + 42; x += 3) px(ctx, night ? C.lit : '#2a3a5a', x, fy + 2, 1, 1);
}
