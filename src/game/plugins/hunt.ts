import { now, type CityGame, type CityPlugin, type DrawContext, type Target } from '../../city';
import { HUNTS, type Hunt, type HuntPlace } from '../../content/hunts';
import { foundLines, huntOn, progress } from '../hunt';
import { addToPocket, myPocket, thingId } from '../pocket';
import { talk, type Action, type Actor } from '../actions';
import { huntsWithSwitches, type Switch } from '../../net/switches';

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
  private game: CityGame | null = null;
  /** finds placed beside another plugin's target wait until those targets exist (after every plugin's attach) */
  private pending: string[] = [];

  constructor(private hunts: Hunt[] = HUNTS) {}

  attach(game: CityGame) {
    this.game = game;
    this.pick([]);
  }

  /**
   * The switches from /admin/ have arrived (src/net/switches.ts, read with the notice board): pick the
   * hunt again. Returns whether that changed anything, so the page can redraw the pocket button.
   */
  useSwitches(switches: Switch[]): boolean {
    const before = this.hunt;
    this.pick(switches);
    return this.hunt?.id !== before?.id || this.hunt?.ends !== before?.ends;
  }

  private pick(switches: Switch[]) {
    const game = this.game;
    this.spots.clear();
    this.pending = [];
    this.hunt = huntOn(huntsWithSwitches(this.hunts, switches, location.search), now(), location.search);
    if (!this.hunt || !game) return;
    for (const f of this.hunt.finds) {
      if ('beside' in f.place) this.pending.push(f.id);
      else {
        const p = this.place(game, f.place);
        if (p) this.spots.set(f.id, p);
      }
    }
  }

  /** place the finds that sit beside other targets: a step to the side of each, on walkable ground */
  private placeBeside() {
    const game = this.game;
    if (!game || !this.hunt || !this.pending.length) return;
    const others = game.plugins.filter((pl) => pl !== this).flatMap((pl) => pl.targets?.(game) ?? []);
    this.pending = this.pending.filter((id) => {
      const f = this.hunt!.finds.find((x) => x.id === id)!;
      const t = 'beside' in f.place ? others.find((o) => o.key === (f.place as { beside: string }).beside) : undefined;
      if (!t) return true; // not there yet (some appear only once their plugin has loaded)
      const w = game.world;
      const p = [w.nearestWalkable(t.x + 1.6, t.y), w.nearestWalkable(t.x - 1.6, t.y), w.nearestWalkable(t.x, t.y + 1.6)].find(
        (q) => Math.hypot(q.x - t.x, q.y - t.y) > 1,
      );
      this.spots.set(id, p ?? w.nearestWalkable(t.x + 1.6, t.y));
      return false;
    });
  }

  /** a landmark's front door (on its street side, else below it), or a lat/lon, on the nearest walkable ground */
  private place(game: CityGame, at: HuntPlace): Pt | null {
    const w = game.world;
    if ('beside' in at) return null;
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
    this.placeBeside();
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
