import { now, type CityGame, type CityPlugin, type DrawContext, type Target } from '../../city';
import { askMoment } from '../../net/listAsk';
import { HUNTS, type Hunt, type HuntPlace } from '../../content/hunts';
import { around, clearSpot, foundLines, huntOn, progress } from '../hunt';
import { addToPocket, myPocket, thingId } from '../pocket';
import { talk, type Action, type Actor } from '../actions';
import { huntsWithSwitches, type Switch, type Switched } from '../../net/switches';

type Pt = { x: number; y: number };

/**
 * The hunt that's on (src/content/hunts.ts; rules in src/game/hunt.ts): its next find waits at its
 * place, with a little glint. Walk up and {A}: the thing goes in your pocket (src/game/pocket.ts) and
 * you read the hint to the next place. Nothing else to find until then; nothing at all when no hunt is on.
 */
export class HuntPlugin implements CityPlugin, Actor, Switched {
  /** the hunt that's on now, if any */
  hunt: Hunt | null = null;
  /** every hunt, as the switches have them (the burrow's shelf goes by these too) */
  hunts: Hunt[];
  /** where each find of the hunt is, on walkable ground */
  spots = new Map<string, Pt>();
  private still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
  private game: CityGame | null = null;
  /** finds placed beside another plugin's target wait until those targets exist (after every plugin's attach) */
  private pending: string[] = [];

  constructor(private written: Hunt[] = HUNTS) {
    this.hunts = written;
  }

  attach(game: CityGame) {
    this.game = game;
    this.pick([]);
  }

  /**
   * The switches from /admin/ (src/net/switches.ts; App hands them over when they arrive and once a minute,
   * so a hunt also starts and ends on time): pick the hunt again. True when the pocket or the burrow should
   * redraw.
   */
  setSwitches(switches: Switch[]): boolean {
    const before = { hunt: this.hunt, dates: this.dates() };
    this.pick(switches);
    return this.hunt?.id !== before.hunt?.id || this.dates() !== before.dates;
  }

  /** each hunt's switched state, as one string to compare */
  private dates() {
    return JSON.stringify(this.hunts.map((h) => [h.id, h.ready, h.starts, h.ends]));
  }

  private pick(switches: Switch[]) {
    const game = this.game;
    const was = this.hunt?.id;
    this.hunts = huntsWithSwitches(this.written, switches, location.search);
    this.hunt = huntOn(this.hunts, now(), location.search);
    if (this.hunt?.id === was && this.spots.size + this.pending.length) return; // same hunt: its finds stay where they are
    this.spots.clear();
    this.pending = [];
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
    const others = this.othersTargets(game);
    this.pending = this.pending.filter((id) => {
      const f = this.hunt!.finds.find((x) => x.id === id)!;
      const t = 'beside' in f.place ? others.find((o) => o.key === (f.place as { beside: string }).beside) : undefined;
      if (!t) return true; // not there yet (some appear only once their plugin has loaded)
      const w = game.world;
      // a step to the side of it (not on it), clear of everything else and of the other finds
      const candidates = around(t, 1.6).map((q) => w.nearestWalkable(q.x, q.y)).filter((q) => Math.hypot(q.x - t.x, q.y - t.y) > 1);
      const p = clearSpot(candidates, this.fixed(game).filter((o) => o !== t), [...this.spots.values()], t);
      this.spots.set(id, p ?? w.nearestWalkable(t.x + 1.6, t.y));
      return false;
    });
  }

  /** every other plugin's targets (not ours: asking for those would ask us again) */
  private othersTargets(game: CityGame): Target[] {
    return game.plugins.filter((pl) => pl !== this).flatMap((pl) => pl.targets?.(game) ?? []);
  }

  /** what a glint keeps clear of: other plugins' targets and the neighbors who stay put (the busker); wanderers move on */
  private fixed(game: CityGame): (Target | { x: number; y: number })[] {
    return [...this.othersTargets(game), ...game.npcs.filter((n) => n.still).map((n) => n.pos)];
  }

  /** a landmark's front door (on its street side, else below it), or a lat/lon: on walkable ground, clear of what's there */
  private place(game: CityGame, at: HuntPlace): Pt | null {
    const w = game.world;
    if ('beside' in at) return null;
    let p: Pt;
    if ('lat' in at) p = w.project(at.lat, at.lon);
    else {
      const lm = w.landmarks.find((l) => l.id === at.landmark);
      if (!lm) return null;
      const mid = lm.y + lm.h / 2;
      p = lm.street === 'E' ? { x: lm.x + lm.w + 0.3, y: mid } : lm.street === 'W' ? { x: lm.x - 0.3, y: mid } : { x: lm.x + lm.w / 2, y: lm.y + lm.h + 0.5 };
    }
    return clearSpot(around(p).map((q) => w.nearestWalkable(q.x, q.y)), this.fixed(game), [...this.spots.values()], p) ?? w.nearestWalkable(p.x, p.y);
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
    const last = hunt.finds[hunt.finds.length - 1] === s.next;
    const run = () => {
      addToPocket(thingId(hunt.id, s.next.id));
      if (last) askMoment('hunt'); // the list's card, once the dialog's done (src/net/listAsk.ts)
    };
    return { kind: 'do', run, then: talk(hunt.title, foundLines(hunt, s.next)) };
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
