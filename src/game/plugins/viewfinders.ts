import { gridToCanvas, INK, Tile, type CityGame, type CityPlugin, type DrawContext, type Target, type Vec } from '../../city';
import { PROMENADE, viewfinderAsk, viewfinders, type Viewfinder } from '../../content/viewfinders';
import { close, talk, type Action, type Actor } from '../actions';

/**
 * Where a viewfinder stands: on the promenade's water side. From the nearest stretch of Alki Ave,
 * step out toward the nearest water to the edge of the walk, and stand there beside the road.
 */
export function onPromenade(game: Pick<CityGame, 'world' | 'besideRoad'>, p: Vec): Vec {
  const w = game.world;
  let road: Vec | null = null, best = Infinity;
  for (let dy = -16; dy <= 16; dy++)
    for (let dx = -16; dx <= 16; dx++) {
      const x = Math.floor(p.x) + dx + 0.5, y = Math.floor(p.y) + dy + 0.5;
      const d = Math.hypot(dx, dy);
      if (d < best && w.isWalkable(x, y) && PROMENADE.test(w.streetAt(x, y) ?? '')) [road, best] = [{ x, y }, d];
    }
  if (!road) return game.besideRoad(p);
  let water: Vec | null = null;
  best = Infinity;
  for (let dy = -20; dy <= 20; dy++)
    for (let dx = -20; dx <= 20; dx++) {
      const d = Math.hypot(dx, dy);
      if (d < best && w.tileAt(Math.floor(road.x) + dx, Math.floor(road.y) + dy) === Tile.Water) [water, best] = [{ x: road.x + dx, y: road.y + dy }, d];
    }
  if (!water) return game.besideRoad(road);
  const ux = (water.x - road.x) / best, uy = (water.y - road.y) / best;
  let q = road;
  for (let i = 0; i < 16 && w.isWalkable(q.x + ux * 0.5, q.y + uy * 0.5); i++) q = { x: q.x + ux * 0.5, y: q.y + uy * 0.5 };
  return game.besideRoad({ x: q.x + ux, y: q.y + uy });
}

/** its face for the dialog box: the head of a viewfinder, close up */
function viewfinderFace(): string | undefined {
  const g = ['................', '................', '..kkkkkkkkkkkk..', '.kllllllllllllk.', '.kggggggggggggk.', '.kgkkkggggkkkgk.', '.kgkbkggggkbkgk.', '.kgkkkggggkkkgk.', '.kggggggggggggk.', '..kkkggggggkkk..', '....kggyggk.....', '....kggggggk....', '.....kkggkk.....', '.......kk.......', '.......kk.......', '......kkkk......'];
  try {
    return gridToCanvas(g, { k: INK, l: '#5a8a6a', g: '#3e6a52', b: '#7ab8ff', y: '#e8c25a' }).toDataURL();
  } catch {
    return undefined; // no canvas (tests): the dialog shows its default face
  }
}

export interface PlacedViewfinder {
  v: Viewfinder;
  at: Vec;
}

/**
 * Three old coin-operated viewfinders along the Alki promenade (words in content/viewfinders.ts):
 * green cast iron on a post, the binocular head turned to the water. {A} (target `viewfinder`):
 * drop in a quarter. The one at Duwamish Head opens the downtown panorama (a `view` action →
 * src/experiences/viewfinder/); the others tell you what's out there.
 */
export class Viewfinders implements CityPlugin, Actor {
  placed: PlacedViewfinder[] = [];
  private face: string | undefined;

  attach(game: CityGame) {
    this.placed = viewfinders.map((v) => ({ v, at: onPromenade(game, game.world.project(v.at.lat, v.at.lon)) }));
  }

  targets(): Target[] {
    return this.placed.map((p) => ({
      key: `viewfinder:${p.v.id}`,
      kind: 'viewfinder',
      x: p.at.x,
      y: p.at.y,
      label: { name: p.v.name, where: p.v.where, verb: 'look' },
      data: p,
    }));
  }

  /** {A}: a quarter? Then the view. */
  act(t: Target): Action | null {
    if (t.kind !== 'viewfinder') return null;
    const { v } = t.data as PlacedViewfinder;
    const portrait = (this.face ??= viewfinderFace());
    const look: Action = v.view === 'downtown' ? { kind: 'view', view: 'downtown' } : talk(v.name, v.view, portrait ? { portrait } : {});
    return talk(v.name, viewfinderAsk.lines, {
      ...(portrait ? { portrait } : {}),
      choices: [
        { label: viewfinderAsk.yes, next: look },
        { label: viewfinderAsk.no, next: close },
      ],
    });
  }

  draw(d: DrawContext) {
    const { ctx } = d;
    for (const p of this.placed) {
      const s = d.toScreen(p.at);
      if (!d.onScreen(s, 20)) continue;
      const x = Math.round(s.x), y = Math.round(s.y);
      d.push({
        y: p.at.y,
        draw: () => {
          const green = '#3e6a52', light = '#5a8a6a', dark = '#2a4a3a';
          ctx.fillStyle = 'rgba(0,0,0,0.22)';
          ctx.fillRect(x - 4, y, 9, 2);
          // the foot and the post
          ctx.fillStyle = INK;
          ctx.fillRect(x - 3, y - 2, 7, 3);
          ctx.fillRect(x - 1, y - 10, 3, 9);
          ctx.fillStyle = dark;
          ctx.fillRect(x - 2, y - 1, 5, 1);
          ctx.fillStyle = green;
          ctx.fillRect(x, y - 9, 1, 8);
          // the coin box and the binocular head, turned to the water (north, away from you)
          ctx.fillStyle = INK;
          ctx.fillRect(x - 3, y - 15, 7, 6);
          ctx.fillRect(x - 5, y - 20, 11, 6);
          ctx.fillStyle = green;
          ctx.fillRect(x - 2, y - 14, 5, 4);
          ctx.fillRect(x - 4, y - 19, 9, 4);
          ctx.fillStyle = light;
          ctx.fillRect(x - 4, y - 19, 9, 1);
          ctx.fillStyle = '#e8c25a';
          ctx.fillRect(x, y - 13, 1, 2);
          // the two eyepieces
          ctx.fillStyle = INK;
          ctx.fillRect(x - 3, y - 16, 2, 2);
          ctx.fillRect(x + 2, y - 16, 2, 2);
        },
      });
    }
  }
}
