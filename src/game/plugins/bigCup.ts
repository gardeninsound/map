import { INK, type CityPlugin, type DrawContext } from '../../city';
import { cupVersions } from '../../content/cupVersions';
import type { ArtSpots } from './artSpots';

type Ctx = CanvasRenderingContext2D;
const px = (ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

/** The leaping hare stenciled on the mug, 7×4. */
const HARE = [
  '......#',
  '.#####.',
  '######.',
  '#..##..',
];

const W = 36;
const H = 48;
/** where the pole meets the ground in the sprite */
const FOOT = { x: 4, y: 46 };
/** the mug's middle, for its shadow */
const MUG_X = 24;

/**
 * Lulu's big cup, as it stands on California Ave: a white pole, and the giant mug held off its
 * side by two arms, one at the rim and one bolted to the base. Right way up (open end on top),
 * leaning a touch, its top toward the handle and the street (Mike's photos, public/art/cup/).
 * Painted in its latest coat from src/content/cupVersions.ts (body, dashed frame, hare).
 */
function drawBigCup(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  const coat = cupVersions[cupVersions.length - 1];
  const white = '#f3f0ea';
  const shade = '#c9c4bd';

  const top = 11;
  const bottom = 28;
  /** leaning a touch: the top a pixel or two toward the handle (east, the street) */
  const lean = (y: number) => Math.round((bottom - y) * 0.1);

  // pole and its base plate
  px(ctx, INK, 2, top - 3, 4, FOOT.y - top + 4);
  px(ctx, white, 3, top - 2, 2, FOOT.y - top + 2);
  px(ctx, shade, 4, top, 1, FOOT.y - top - 1);
  px(ctx, INK, 0, FOOT.y - 1, 8, 3);
  px(ctx, '#9a948e', 1, FOOT.y, 6, 1);
  // two arms off its side: one to the mug's wall near the rim, one bolted under the base
  for (const [y, reach] of [
    [top + 2, MUG_X - 8 + lean(top + 2)],
    [bottom + 1, MUG_X - 4 + lean(bottom)],
  ] as const) {
    px(ctx, INK, 5, y - 1, reach - 4, 3);
    px(ctx, white, 5, y, reach - 5, 1);
  }

  // the mug, right way up: the rim on top, a little wider than the base, leaning a touch
  for (let y = top; y <= bottom; y++) {
    const half = Math.round(8 - ((y - top) / (bottom - top)) * 1.5);
    const x0 = MUG_X - half + lean(y);
    px(ctx, INK, x0 - 1, y, half * 2 + 2, 1);
    if (y === top || y === bottom) continue;
    px(ctx, coat.body, x0, y, half * 2, 1);
    px(ctx, 'rgba(255,255,255,0.35)', x0 + 1, y, 1, 1);
    px(ctx, 'rgba(0,0,0,0.12)', x0 + half * 2 - 2, y, 2, 1);
  }
  // the base, a shade darker underneath
  px(ctx, INK, MUG_X - 6 + lean(bottom), bottom + 1, 13, 1);
  px(ctx, shade, MUG_X - 5 + lean(bottom), bottom - 1, 11, 1);
  // the rim, and a glimpse of the dark inside
  const rx = MUG_X - 8 + lean(top);
  px(ctx, INK, rx, top - 1, 16, 1);
  px(ctx, white, rx, top + 1, 16, 1);
  px(ctx, '#3a3346', rx + 2, top, 12, 1);

  // the handle, on the street side, from just under the rim
  const hx = MUG_X + 7 + lean(18);
  px(ctx, INK, hx, 13, 5, 10);
  px(ctx, coat.body, hx + 1, 14, 3, 8);
  px(ctx, INK, hx, 15, 2, 6);

  // the dashed frame and the hare inside it
  const fx = MUG_X - 5 + lean(19);
  const fy = 15;
  const fw = 11;
  const fh = 9;
  if (coat.frame) {
    if (coat.frame.style === 'dashes' && coat.frame.fill) px(ctx, coat.frame.fill, fx, fy, fw, fh);
    const step = coat.frame.style === 'dots' ? 2 : 3;
    for (let i = 0; i < fw; i++) if (i % step < step - 1) {
      px(ctx, coat.frame.color, fx + i, fy);
      px(ctx, coat.frame.color, fx + i, fy + fh - 1);
    }
    for (let j = 0; j < fh; j++) if (j % step < step - 1) {
      px(ctx, coat.frame.color, fx, fy + j);
      px(ctx, coat.frame.color, fx + fw - 1, fy + j);
    }
  }
  if (coat.rabbit) {
    HARE.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && px(ctx, coat.rabbit!, fx + 2 + i, fy + 3 + j)));
  } else {
    // a word-only coat: a couple of stencil strokes in its first line's color
    const color = coat.lines?.[0]?.color ?? INK;
    for (let j = 0; j < 2; j++) px(ctx, color, fx + 2, fy + 3 + j * 3, fw - 4, 1);
  }
  return c;
}

/**
 * Lulu's big cup on the map, beside the Big Cup lemon: the pole set back from California a
 * tile behind the lemon and a tile north, the mug hanging out toward the street (east).
 */
export class BigCup implements CityPlugin {
  private sprite: HTMLCanvasElement | null = null;

  constructor(private art: ArtSpots, private spotId = 'cup') {}

  draw(d: DrawContext) {
    const spot = this.art.places.find((p) => p.id === this.spotId);
    if (!spot) return;
    const foot = { x: spot.x - 1.1, y: spot.y - 1.1 };
    const s = d.toScreen(foot);
    if (!d.onScreen(s)) return;
    this.sprite ??= drawBigCup();
    const sprite = this.sprite;
    const { ctx } = d;
    d.push({
      y: foot.y,
      draw: () => {
        // the mug's shadow on the street below it
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(s.x + MUG_X - FOOT.x - 7, s.y - 1, 15, 3);
        ctx.fillRect(s.x + MUG_X - FOOT.x - 5, s.y - 2, 11, 5);
        ctx.drawImage(sprite, s.x - FOOT.x, s.y - FOOT.y);
      },
    });
  }
}
