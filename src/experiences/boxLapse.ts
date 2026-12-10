/** The Power Box time-lapse's rules (PowerBoxLapse.tsx), pure so they're tested. */

/** Playback speeds, frames per second. */
export const SPEEDS = [
  { label: 'SLOW', fps: 3 },
  { label: 'FAST', fps: 8 },
  { label: 'BLUR', fps: 16 },
] as const;
export const START_SPEED = 1;

/** On the last version, playback rests this long before it loops back to the first. */
export const END_HOLD_MS = 1400;

/** One step forward or back, wrapping around the ends. */
export function step(i: number, n: number, d: number): number {
  return (((i + d) % n) + n) % n;
}

/** The version under a point on the timeline (0 = left end, 1 = right end). */
export function indexAt(fraction: number, n: number): number {
  const f = Math.min(1, Math.max(0, fraction));
  return Math.round(f * (n - 1));
}

/** Where version i sits on the timeline, 0–1. */
export const positionOf = (i: number, n: number) => (n > 1 ? i / (n - 1) : 0);

/** How long version i stays up while playing. */
export function holdMs(i: number, n: number, fps: number): number {
  return i === n - 1 ? END_HOLD_MS : Math.round(1000 / fps);
}

/** The first version of each year, to label the timeline. */
export function yearMarks(dates: string[]): { index: number; label: string }[] {
  const marks: { index: number; label: string }[] = [];
  dates.forEach((d, index) => {
    const label = d.slice(0, 4);
    if (marks.at(-1)?.label !== label) marks.push({ index, label });
  });
  return marks;
}
