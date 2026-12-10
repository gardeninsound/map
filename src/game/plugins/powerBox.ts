import { INK, type CityPlugin, type DrawContext } from '../../city';
import { MAP_FACE, boxFrames } from '../../content/powerBox';
import { faceAt } from '../powerBox';
import type { ArtSpots } from './artSpots';

type Ctx = CanvasRenderingContext2D;
const px = (ctx: Ctx, color: string, x: number, y: number, w = 1, h = 1) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};

const W = 14;
const H = 20;
/** the middle of the concrete base, where it meets the ground */
const FOOT = { x: 7, y: 19 };
/** where the poster sits on the box's front */
const FACE = { x: 2, y: 4 };

/** The box itself: a grey lid a little wider than the body, the body, and its concrete base. Its front is left for the poster. */
function drawBox(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d')!;
  // the lid
  px(ctx, INK, 0, 0, W, 4);
  px(ctx, '#a9adb3', 1, 1, W - 2, 2);
  px(ctx, '#d4d7db', 1, 1, W - 2, 1);
  // the body, a sliver of its side in shade
  px(ctx, INK, 1, 3, W - 2, 15);
  px(ctx, '#7d8188', W - 3, 4, 1, 13);
  // the concrete base
  px(ctx, INK, 0, 17, W, 3);
  px(ctx, '#bdb7ab', 1, 17, W - 2, 2);
  px(ctx, '#d6d1c6', 1, 17, W - 2, 1);
  return c;
}

/**
 * The Power Box on the map, on the corner beside its lemon (Fauntleroy Way SW, by LA Fitness): a little utility
 * box whose front shows Mike's posters, one after another, oldest to newest (`faceAt`, src/game/powerBox.ts),
 * shrunk from the scene's own frames (MAP_FACE, made by `npm run power-box`). Just for looking: {A} is the lemon's.
 */
export class PowerBox implements CityPlugin {
  private box: HTMLCanvasElement | null = null;
  private faces: HTMLImageElement | null = null;
  private still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  constructor(private art: ArtSpots, private spotId = 'power-box') {}

  draw(d: DrawContext) {
    const spot = this.art.places.find((p) => p.id === this.spotId);
    if (!spot) return;
    // a tile east of the lemon, a touch south, on the corner's grass
    const foot = { x: spot.x + 1.15, y: spot.y + 0.2 };
    const s = d.toScreen(foot);
    if (!d.onScreen(s)) return;
    this.box ??= drawBox();
    if (!this.faces) {
      this.faces = new Image();
      this.faces.src = `${import.meta.env.BASE_URL}${MAP_FACE.sheet}`;
    }
    const { box, faces } = this;
    const face = faceAt(d.time, boxFrames.length, this.still);
    const { ctx } = d;
    d.push({
      y: foot.y,
      draw: () => {
        const x = Math.round(s.x - FOOT.x);
        const y = Math.round(s.y - FOOT.y);
        ctx.fillStyle = 'rgba(0,0,0,0.18)';
        ctx.fillRect(x + 1, y + H - 1, W, 2);
        ctx.drawImage(box, x, y);
        if (faces.complete && faces.naturalWidth) {
          ctx.drawImage(faces, face * MAP_FACE.w, 0, MAP_FACE.w, MAP_FACE.h, x + FACE.x, y + FACE.y, MAP_FACE.w, MAP_FACE.h);
        } else {
          px(ctx, '#e9e2d0', x + FACE.x, y + FACE.y, MAP_FACE.w, MAP_FACE.h);
        }
      },
    });
  }
}
