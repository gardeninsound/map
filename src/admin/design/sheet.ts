/**
 * What /admin/design/ shows, worked out from the code (so a new token, badge or sprite shows up there without
 * touching the page): which token is used where, and every sprite builder with its frames. Pure parts tested in
 * sheet.test.ts.
 */
import { HUNTS } from '../../content/hunts';
import { BADGES } from '../../content/badges';
import { TOKENS, type TokenKey } from '../../game/tokens';

/** every token, with where it's used: a hunt's find, a hunt's medal, a badge (none: drawn but unused) */
export function tokenUses(): { key: TokenKey; uses: string[] }[] {
  const uses = new Map<string, string[]>(Object.keys(TOKENS).map((k) => [k, []]));
  for (const h of HUNTS) {
    h.finds.forEach((f, i) => uses.get(f.token)?.push(`${h.title}: find ${i + 1}, ${f.thing}`));
    uses.get(h.badge)?.push(`${h.title}: the medal, ${h.medal}`);
  }
  for (const b of BADGES) uses.get(b.token)?.push(`badge: ${b.name}`);
  return [...uses].map(([key, u]) => ({ key: key as TokenKey, uses: u }));
}

/**
 * Every canvas inside what a sprite builder returns (a canvas, an array of frames, `{down, up, right}`, nested),
 * in order, at most `max`. Builders return all sorts of shapes; this finds the frames in any of them.
 */
export function canvasesIn<C>(x: unknown, isCanvas: (v: unknown) => v is C, max = 24, depth = 4): C[] {
  if (isCanvas(x)) return [x];
  if (depth === 0 || !x || typeof x !== 'object') return [];
  const out: C[] = [];
  for (const v of Array.isArray(x) ? x : Object.values(x)) {
    for (const c of canvasesIn(v, isCanvas, max - out.length, depth - 1)) if (out.length < max) out.push(c);
    if (out.length >= max) break;
  }
  return out;
}
