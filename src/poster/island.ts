/** The island set up as the game does it, but never started: for the poster and the /overview/ page to draw. */
import { CityGame, createWorld, groundShadow, TS, type CityPlugin, type DrawContext, type DrawItem, type Vec } from '../city';
import { START } from '../content/locations';
import { createIsland, type PluginId } from '../game/plugins';
import { POSTER } from './config';

export interface CastView { cam: Vec; view: { w: number; h: number }; time: number }

export function setUpIsland() {
  const world = createWorld();
  const island = createIsland({ visitors: null });
  // every plugin attaches (some change the ground), though not all are drawn
  const plugins = Object.values(island).filter((p) => p !== null);
  const game = new CityGame(document.createElement('canvas'), world, { start: world.project(START.lat, START.lon), plugins });
  const cast = Object.entries(island).flatMap(([id, p]) => (p && !POSTER.leaveOut.includes(id as PluginId) ? [p as CityPlugin] : []));

  /** everyone and everything on the map within view (or just `who`), back to front; `ctx` is in map pixels from `cam` */
  const drawCast = (ctx: CanvasRenderingContext2D, { cam, view, time }: CastView, who = cast, neighbors = true) => {
    const items: DrawItem[] = [];
    const toScreen = (q: Vec) => ({ x: Math.round(q.x * TS - cam.x), y: Math.round(q.y * TS - cam.y) });
    const dc: DrawContext = {
      ctx, time, cam, view, toScreen,
      onScreen: (s, m = 32) => s.x > -m && s.y > -m && s.x < view.w + m && s.y < view.h + m,
      push: (item) => items.push(item),
    };
    for (const p of who) {
      ctx.save();
      p.draw?.(dc, game);
      ctx.restore();
    }
    for (const npc of neighbors ? game.npcs : []) {
      if (npc.custom || npc.inactive) continue;
      const s = toScreen(npc.pos);
      if (!dc.onScreen(s, 16)) continue;
      const step = npc.walkT ? Math.floor(npc.walkT * 6) % 2 : 0;
      items.push({
        y: npc.pos.y,
        draw: () => {
          groundShadow(ctx, s.x, s.y, 10);
          ctx.drawImage(npc.sprite[npc.facing][step], s.x - 8, s.y - 15);
        },
      });
    }
    for (const it of items.sort((a, b) => a.y - b.y)) {
      ctx.save();
      it.draw();
      ctx.restore();
    }
  };
  return { world, island, game, cast, drawCast };
}

/** A copy of a sprite without its see-through pixels (its ground shadow), for one that floats. */
export function withoutShadow(sprite: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = sprite.width;
  c.height = sprite.height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(sprite, 0, 0);
  const px = ctx.getImageData(0, 0, c.width, c.height);
  for (let i = 3; i < px.data.length; i += 4) if (px.data[i] < 255) px.data[i] = 0;
  ctx.putImageData(px, 0, 0);
  return c;
}
