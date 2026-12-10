/**
 * Badges for things you've done (the list and words: src/content/badges.ts; the plan: docs/ideas/badges.md).
 * The one front door: a plugin calls `earn(id)` (or `earnStep(id, step)` for a badge earned a piece at a time)
 * from its own action, and the badge goes in your pocket (src/game/pocket.ts) as `badge:<id>`. The shelf
 * (`badgeShelf`) and the "New badge!" card (`onBadge`) read from here. Hunts' badges stay in src/game/burrow.ts.
 *
 * Pure apart from earn/earnStep/onBadge, which write to the pocket; tested in badges.test.ts.
 */
import { BADGES, type BadgeDef } from '../content/badges';
import { addToPocket, myPocket, thingId, type Pocket } from './pocket';

/** pocket kinds a badge uses (a hunt's id can't be one of these: tested) */
export const BADGE_KINDS = ['badge', 'step'] as const;

export const badgeKey = (id: string) => thingId('badge', id);
export const stepKey = (id: string, step: string) => thingId('step', `${id}-${step}`);

/** how far along a badge with steps is ({have, of}), or null for a badge that's all at once */
export function stepsDone(def: BadgeDef, pocket: Pocket): { have: number; of: number } | null {
  if (!def.steps) return null;
  return { have: def.steps.filter((s) => pocket[stepKey(def.id, s)]).length, of: def.steps.length };
}

export type ShelfBadge = { def: BadgeDef; /** when it was earned, or null */ at: string | null; progress: { have: number; of: number } | null };

/** every badge, in the list's order, earned or not */
export function badgeShelf(pocket: Pocket, defs: BadgeDef[] = BADGES): ShelfBadge[] {
  return defs.map((def) => ({ def, at: pocket[badgeKey(def.id)] ?? null, progress: stepsDone(def, pocket) }));
}

const listeners = new Set<(def: BadgeDef) => void>();

/** hear each badge as it's earned (the "New badge!" card) */
export function onBadge(f: (def: BadgeDef) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}

const defOf = (id: string, defs: BadgeDef[]) => {
  const def = defs.find((d) => d.id === id);
  if (!def) throw new Error(`no badge "${id}" in src/content/badges.ts`);
  return def;
};

/** award a badge (once: the first time is kept, and only then is it announced) */
export function earn(id: string, defs: BadgeDef[] = BADGES): void {
  const def = defOf(id, defs);
  if (myPocket()[badgeKey(id)]) return;
  addToPocket(badgeKey(id));
  for (const f of listeners) f(def);
}

/** one piece of a badge with steps (a mermaid said hi); the last piece earns the badge */
export function earnStep(id: string, step: string, defs: BadgeDef[] = BADGES): void {
  const def = defOf(id, defs);
  if (!def.steps?.includes(step)) throw new Error(`badge "${id}" has no step "${step}"`);
  addToPocket(stepKey(id, step));
  const p = stepsDone(def, myPocket())!;
  if (p.have === p.of) earn(id, defs);
}
