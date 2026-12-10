import { EMOTES } from '../content/emotes';

/**
 * The SAY fan (`?fan`): the emotes in a ring around your rabbit, each always in the same place,
 * so Q then a direction says it (two keys, and soon muscle memory). Pure; drawn by `ui/SayFan.tsx`.
 * Slots name an emote by its label, so the wire's append-only index never matters here.
 */
export type FanDir = 'up' | 'up-right' | 'right' | 'down-right' | 'down' | 'down-left' | 'left' | 'up-left';
export type Key = 'up' | 'down' | 'left' | 'right';

export interface FanSlot {
  dir: FanDir;
  /** an emote's `label` in content/emotes.ts */
  label: string;
  /** where it sits from the rabbit: a unit step (diagonals ±1 on both) */
  dx: number;
  dy: number;
  /** the arrow shown on it as the key hint */
  arrow: string;
}

export const FAN: FanSlot[] = [
  { dir: 'up', label: 'Hi!', dx: 0, dy: -1, arrow: '↑' },
  { dir: 'up-right', label: 'Over here!', dx: 1, dy: -1, arrow: '↗' },
  { dir: 'right', label: 'Look!', dx: 1, dy: 0, arrow: '→' },
  { dir: 'down-right', label: 'Nice scarf', dx: 1, dy: 1, arrow: '↘' },
  { dir: 'down', label: 'Bye!', dx: 0, dy: 1, arrow: '↓' },
  { dir: 'down-left', label: 'Music', dx: -1, dy: 1, arrow: '↙' },
  { dir: 'left', label: 'Puzzled', dx: -1, dy: 0, arrow: '←' },
  { dir: 'up-left', label: 'Surprised', dx: -1, dy: -1, arrow: '↖' },
];
/** the one on your rabbit itself, said with {A} */
export const FAN_CENTER = 'Heart';

/** an emote's index on the wire, by its label (-1 if it's gone) */
export const emoteIndex = (label: string) => EMOTES.findIndex((e) => e.label === label);

/** The keys held together → one of the eight directions (opposites cancel; nothing left → null). */
export function fanDir(keys: Iterable<Key>): FanDir | null {
  const k = new Set(keys);
  const v = (k.has('down') ? 1 : 0) - (k.has('up') ? 1 : 0);
  const h = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0);
  return FAN.find((s) => s.dx === h && s.dy === v)?.dir ?? null;
}

/** The emote (wire index) in that direction. */
export const fanEmote = (dir: FanDir) => emoteIndex(FAN.find((s) => s.dir === dir)!.label);

/**
 * Where a slot goes on screen around the rabbit's middle `c`, `scale` screen px per map px: side slots hang off
 * their inner edge (`anchor` -1 = the bubble's right edge here, 1 = its left edge, 0 = its middle), so long words
 * grow away from the rabbit instead of into each other.
 */
export const FAN_REACH = { side: 20, diagX: 15, diagY: 21, upDown: 29 }; // in map px
export function fanPoint(slot: FanSlot, c: { x: number; y: number }, scale: number) {
  const r = FAN_REACH;
  const diag = slot.dx !== 0 && slot.dy !== 0;
  const x = slot.dx * (diag ? r.diagX : r.side);
  const y = slot.dy * (diag ? r.diagY : r.upDown);
  return { x: c.x + x * scale, y: c.y + y * scale, anchor: slot.dx };
}
