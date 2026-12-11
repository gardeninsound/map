/**
 * A hunt's rules (the hunts themselves: src/content/hunts.ts). Pure, so they're tested (hunt.test.ts).
 * One trail, in order: only the next find can be found; each gives a hint to the one after.
 * One hunt at a time (huntOn picks one), and every hunt is the same size: HUNT_FINDS finds plus its medal fill the
 * pocket's two rows of five.
 */
import { HINT_LEAD, type Hunt, type HuntFind } from '../content/hunts';
import { thingId, type Pocket } from './pocket';
import { whenMs, within } from '../../relay/src/switches';

/** how many finds every hunt has (with the medal: ten, the pocket's two rows of five) */
export const HUNT_FINDS = 9;

type Pt = { x: number; y: number };

/** a glint keeps this far (tiles) from anything else you can press {A} on, so walking up from any side finds it (the city's reach is 1.9) */
export const CLEAR = 2.2;
/** and this far from the hunt's other finds, so each one is its own stop */
export const APART = 4;
/** but never further than this from its place: walkable ground found from inside a building can be the next street over */
export const NEAR = 4;

/** where a find could go around `p`: `p` itself, then a step further out each way (start at `from` tiles to skip `p`) */
export function around(p: Pt, from = 0): Pt[] {
  const out: Pt[] = from ? [] : [p];
  for (const r of [1.6, 2.6, 3.6].filter((r) => r >= from)) out.push({ x: p.x + r, y: p.y }, { x: p.x - r, y: p.y }, { x: p.x, y: p.y + r }, { x: p.x, y: p.y - r });
  return out;
}

/**
 * Where a find goes: the first candidate clear of the things to `avoid` (CLEAR) and of the finds placed so far
 * (APART), else the first candidate (a crowded corner still gets its find). With `home`, only candidates within NEAR of it.
 */
export function clearSpot<P extends Pt>(candidates: P[], avoid: Pt[], finds: Pt[], home?: Pt): P | null {
  const far = (p: Pt, q: Pt, d: number) => Math.hypot(p.x - q.x, p.y - q.y) >= d;
  if (home) candidates = candidates.filter((c) => !far(c, home, NEAR + 1e-9));
  return candidates.find((c) => avoid.every((a) => far(c, a, CLEAR)) && finds.every((f) => far(c, f, APART))) ?? candidates[0] ?? null;
}

/**
 * The hunt that's on now: the first ready one within its dates (pass the hunts with their switches applied,
 * huntsWithSwitches in src/net/switches.ts). `?hunt=<id>` (dev, previews) shows that one, ready or not;
 * a bare `?hunt` the first.
 */
export function huntOn(hunts: Hunt[], now: number, search = ''): Hunt | null {
  const q = new URLSearchParams(search);
  if (q.has('hunt')) {
    const id = q.get('hunt');
    return (id ? hunts.find((h) => h.id === id) : hunts[0]) ?? null;
  }
  return hunts.find((h) => h.ready && within(h.starts, h.ends, now)) ?? null;
}

/** has this hunt been out (ready, and started)? Over or not: the burrow shows a missed one */
export const huntOut = (h: Hunt, now: number) => h.ready && within(h.starts, null, now);

/**
 * Hunts whose dates overlap, on now or still to come, in pairs. Only one shows at a time (the first in the
 * list), so /admin/ warns about these.
 */
export function clashes(hunts: Hunt[], now: number): [Hunt, Hunt][] {
  const live = hunts.filter((h) => h.ready && (!h.ends || whenMs(h.ends) > now));
  const from = (h: Hunt) => (h.starts ? whenMs(h.starts) : -Infinity);
  const to = (h: Hunt) => (h.ends ? whenMs(h.ends) : Infinity);
  return live.flatMap((a, i) => live.slice(i + 1).filter((b) => from(a) < to(b) && from(b) < to(a)).map((b): [Hunt, Hunt] => [a, b]));
}

/** whole days until the hunt ends (1 on its last day), or null when it has no end date */
export function daysLeft(hunt: Hunt, now: number): number | null {
  if (!hunt.ends) return null;
  return Math.max(0, Math.ceil((whenMs(hunt.ends) - now) / 86_400_000));
}

export type Progress = { found: HuntFind[]; next: HuntFind | null; done: boolean; hint: string };

/** where you are in a hunt: what you've found, what's next and the hint to it */
export function progress(hunt: Hunt, pocket: Pocket): Progress {
  const found = hunt.finds.filter((f) => pocket[thingId(hunt.id, f.id)]);
  const next = hunt.finds.find((f) => !pocket[thingId(hunt.id, f.id)]) ?? null;
  const before = next ? hunt.finds[hunt.finds.indexOf(next) - 1] : undefined;
  return { found, next, done: !next, hint: !next ? '' : before ? (before.hint ?? '') : hunt.start };
}

/** what you read on finding `f`: the thing, how it was found, then the next hint, said to be one (or the hunt's end) */
export function foundLines(hunt: Hunt, f: HuntFind): string[] {
  const last = hunt.finds[hunt.finds.length - 1] === f;
  return [`You found ${f.thing}!`, ...f.found, ...(last ? hunt.done : f.hint ? [`${HINT_LEAD} ${f.hint}`] : [])];
}
