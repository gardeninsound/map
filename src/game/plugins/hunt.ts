import { now, type CityGame, type CityPlugin, type DrawContext, type Target } from '../../city';
import { HUNTS, type Hunt, type HuntPlace } from '../../content/hunts';
import { foundLines, huntOn, progress } from '../hunt';
import { addToPocket, myPocket, thingId } from '../pocket';
import { talk, type Action, type Actor } from '../actions';

type Pt = { x: number; y: number };

/**
 * The hunt that's on (src/content/hunts.ts; rules in src/game/hunt.ts): its next find waits at its
 * place, with a little glint. Walk up and {A}: the thing goes in your pocket (src/game/pocket.ts) and
 * you read the hint to the next place. Nothing else to find until then; nothing at all when no hunt is on.
 */
export class HuntPlugin implements CityPlugin, Actor {
  hunt: Hunt | null = null;
  /** where each find of the hunt is, on walkable ground */
  spots = new Map<string, Pt>();
  private still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  constructor(private hunts: Hunt[] = HUNTS) {}

  attach(game: CityGame) {
    this.hunt = huntOn(this.hunts, now(), location.search);
    if (!this.hunt) return;
    for (const f of this.hunt.finds) {
      const p = this.place(game, f.place);
      if (p) this.spots.set(f.id, p);
    }
  }

  /** a landmark's front door (on its street side, else below it), or a lat/lon, on the nearest walkable ground */
  private place(game: CityGame, at: HuntPlace): Pt | null {
    const w = game.world;
    if ('lat' in at) {
      const p = w.project(at.lat, at.lon);
      return w.nearestWalkable(p.x, p.y);
    }
    const lm = w.landmarks.find((l) => l.id === at.landmark);
    if (!lm) return null;
    const mid = lm.y + lm.h / 2;
    if (lm.street === 'E') return w.nearestWalkable(lm.x + lm.w + 0.3, mid);
    if (lm.street === 'W') return w.nearestWalkable(lm.x - 0.3, mid);
    return w.nearestWalkable(lm.x + lm.w / 2, lm.y + lm.h + 0.5);
  }

  /** the next find and where it is, if there's one to find */
  private nextSpot() {
    if (!this.hunt) return null;
    const next = progress(this.hunt, myPocket()).next;
    const at = next && this.spots.get(next.id);
    return next && at ? { next, at } : null;
  }

  targets(): Target[] {
    const s = this.nextSpot();
    if (!s) return [];
    return [{ key: `hunt:${s.next.id}`, kind: 'hunt', x: s.at.x, y: s.at.y, label: { name: 'Something glints here', verb: 'look' }, bubble: '?' }];
  }

  /** {A} at the glint: it's yours, and where to look next */
  act(t: Target): Action | null {
    const hunt = this.hunt;
    const s = this.nextSpot();
    if (t.kind !== 'hunt' || !hunt || !s || t.key !== `hunt:${s.next.id}`) return null;
    return { kind: 'do', run: () => addToPocket(thingId(hunt.id, s.next.id)), then: talk(hunt.title, foundLines(hunt, s.next)) };
  }

  /** the glint: a little four-pointed star, twinkling (still with reduced motion) */
  draw(d: DrawContext) {
    const s = this.nextSpot();
    if (!s) return;
    const p = d.toScreen(s.at);
    if (!d.onScreen(p, 16)) return;
    const { ctx, time } = d;
    const big = this.still || Math.floor(time * 3) % 3 !== 0;
    const x = Math.round(p.x), y = Math.round(p.y - 5);
    d.push({
      y: s.at.y,
      draw: () => {
        ctx.fillStyle = '#fff6a8';
        ctx.fillRect(x, y - (big ? 3 : 2), 1, big ? 7 : 5);
        ctx.fillRect(x - (big ? 3 : 2), y, big ? 7 : 5, 1);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, y, 1, 1);
      },
    });
  }
}
