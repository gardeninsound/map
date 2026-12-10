/**
 * Your pocket: the things you've found on the island (hunts, src/content/hunts.ts), kept in this
 * browser. A set of thing ids (`<kind>:<id>`), each with when it was found, so two pockets merge by
 * just combining them (save my rabbit, src/net/saves.ts). Listeners hear every change (the pocket panel).
 */
import { stored, store } from '../city/stored';
import { cleanPocket, mergePockets, type Pocket } from '../../relay/src/saves';

export type { Pocket } from '../../relay/src/saves';
export { mergePockets } from '../../relay/src/saves';

const KEY = 'bearisland-pocket';
export const thingId = (hunt: string, find: string) => `${hunt}:${find}`;

/** a saved pocket, read leniently (anything odd is left out; the same rule the relay keeps, relay/src/saves.ts) */
export function readPocket(raw: string | null): Pocket {
  try {
    return cleanPocket(JSON.parse(raw ?? '{}'));
  } catch {
    return {};
  }
}

const listeners = new Set<(p: Pocket) => void>();
let mine: Pocket | null = null;

export function myPocket(): Pocket {
  return (mine ??= readPocket(stored(KEY)));
}

/** put a thing in the pocket (once; the first finding is kept) */
export function addToPocket(id: string, at = new Date().toISOString()): void {
  const p = myPocket();
  if (p[id]) return;
  mine = { ...p, [id]: at };
  store(KEY, JSON.stringify(mine));
  for (const f of listeners) f(mine);
}

/** merge in a pocket from elsewhere (a save code, src/net/saves.ts); listeners hear only if something new came in */
export function mergeIntoPocket(other: Pocket): void {
  const p = myPocket();
  const merged = mergePockets(p, other);
  if (JSON.stringify(merged) === JSON.stringify(p)) return;
  mine = merged;
  store(KEY, JSON.stringify(mine));
  for (const f of listeners) f(mine);
}

export function onPocket(f: (p: Pocket) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
