/** The little Power Box on the map (plugins/powerBox.ts): which poster its front shows. Pure, so it's tested. */

/** each version stays up this long before the next is pasted over it */
export const FACE_SECONDS = 2.2;

/** The version on the box's front at `time` (seconds): one after another, oldest to newest, over and over.
 *  With motion turned down it stays on the newest. */
export function faceAt(time: number, count: number, still: boolean): number {
  if (count <= 0) return 0;
  if (still) return count - 1;
  return Math.floor(Math.max(0, time) / FACE_SECONDS) % count;
}
