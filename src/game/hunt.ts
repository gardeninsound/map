/**
 * A hunt's rules (the hunts themselves: src/content/hunts.ts). Pure, so they're tested (hunt.test.ts).
 * One trail, in order: only the next find can be found; each gives a hint to the one after.
 * One hunt at a time (huntOn picks one), and every hunt is the same size: HUNT_FINDS finds plus its medal fill the
 * pocket's two rows of five.
 */
import type { Hunt, HuntFind } from '../content/hunts';
import { thingId, type Pocket } from './pocket';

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

/** the hunt that's on now: a ready one within its dates, or with `?hunt` (dev, previews) the first one, ready or not */
export function huntOn(hunts: Hunt[], now: number, search = ''): Hunt | null {
  if (new URLSearchParams(search).has('hunt')) return hunts[0] ?? null;
  return hunts.find((h) => h.ready && (!h.starts || Date.parse(h.starts) <= now) && (!h.ends || now < Date.parse(h.ends))) ?? null;
}

/** whole days until the hunt ends (1 on its last day), or null when it has no end date */
export function daysLeft(hunt: Hunt, now: number): number | null {
  if (!hunt.ends) return null;
  return Math.max(0, Math.ceil((Date.parse(hunt.ends) - now) / 86_400_000));
}

export type Progress = { found: HuntFind[]; next: HuntFind | null; done: boolean; hint: string };

/** where you are in a hunt: what you've found, what's next and the hint to it */
export function progress(hunt: Hunt, pocket: Pocket): Progress {
  const found = hunt.finds.filter((f) => pocket[thingId(hunt.id, f.id)]);
  const next = hunt.finds.find((f) => !pocket[thingId(hunt.id, f.id)]) ?? null;
  const before = next ? hunt.finds[hunt.finds.indexOf(next) - 1] : undefined;
  return { found, next, done: !next, hint: !next ? '' : before ? (before.hint ?? '') : hunt.start };
}

/** what you read on finding `f`: the thing, how it was found, then the next hint (or the hunt's end) */
export function foundLines(hunt: Hunt, f: HuntFind): string[] {
  const last = hunt.finds[hunt.finds.length - 1] === f;
  return [`You found ${f.thing}!`, ...f.found, ...(last ? hunt.done : f.hint ? [f.hint] : [])];
}
