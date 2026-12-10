/**
 * Your burrow's shelf: a badge for every hunt you finished, kept after the hunt is over (the pocket only shows
 * the hunt that's on). Worked out from the pocket, so there's nothing new to save. Pure, so it's tested
 * (burrow.test.ts); the panel is src/ui/BurrowPanel.tsx, its words src/content/burrow.ts.
 */
import type { Hunt } from '../content/hunts';
import { thingId, type Pocket } from './pocket';
import { huntOut } from './hunt';

/** earned: all its finds are in your pocket · on: the hunt that's on now · missed: it ran, you didn't finish */
export type BadgeState = 'earned' | 'on' | 'missed';
export type Badge = { hunt: Hunt; state: BadgeState; /** when its last find was found (earned only) */ at: string | null };

/** when you finished a hunt (its last find's date), or null if something's still missing */
export function finishedAt(hunt: Hunt, pocket: Pocket): string | null {
  const at = hunt.finds.map((f) => pocket[thingId(hunt.id, f.id)]);
  if (!at.length || at.some((a) => !a)) return null;
  return (at as string[]).sort().at(-1)!;
}

/**
 * The shelf, in the hunts' own order (pass them with their switches applied, as the map has them): every hunt you finished, plus outlines for the one that's on now and for
 * ready hunts that have started. Hunts that haven't been out yet stay off it (no spoilers).
 */
export function shelf(hunts: Hunt[], pocket: Pocket, now: number, onNow: string | null): Badge[] {
  return hunts.flatMap((hunt): Badge[] => {
    const at = finishedAt(hunt, pocket);
    if (at) return [{ hunt, state: 'earned', at }];
    if (hunt.id === onNow) return [{ hunt, state: 'on', at: null }];
    if (huntOut(hunt, now)) return [{ hunt, state: 'missed', at: null }];
    return [];
  });
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
/** "DEC 2026", for under a badge */
export const monthYear = (iso: string) => {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};
