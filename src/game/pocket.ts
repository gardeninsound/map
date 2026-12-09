/**
 * Your pocket: the things you've found on the island (hunts, src/content/hunts.ts), kept in this
 * browser. A set of thing ids (`<hunt>:<find>`), each with when it was found, so two pockets merge by
 * just combining them (for "save my rabbit" later). Listeners hear every change (the pocket panel).
 */
import { stored, store } from '../city/stored';

export type Pocket = Record<string, string>;

const KEY = 'bearisland-pocket';
export const thingId = (hunt: string, find: string) => `${hunt}:${find}`;

/** a saved pocket, read leniently (anything odd is left out) */
export function readPocket(raw: string | null): Pocket {
  try {
    const v = JSON.parse(raw ?? '{}') as unknown;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
    return Object.fromEntries(Object.entries(v).filter(([k, at]) => /^[\w-]+:[\w-]+$/.test(k) && typeof at === 'string'));
  } catch {
    return {};
  }
}

/** two pockets as one: everything in either, each at its first finding */
export const mergePockets = (a: Pocket, b: Pocket): Pocket =>
  Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, [a[k], b[k]].filter(Boolean).sort()[0]!]));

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

export function onPocket(f: (p: Pocket) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
