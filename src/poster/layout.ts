/** Where the poster's words and lemons go. Pure, tested in layout.test.ts. */
export interface Pt { x: number; y: number }
/** centre and size */
export interface Box extends Pt { w: number; h: number }

export const overlaps = (a: Box, b: Box, gap = 0) =>
  Math.abs(a.x - b.x) < (a.w + b.w) / 2 + gap && Math.abs(a.y - b.y) < (a.h + b.h) / 2 + gap;

/**
 * Put each box at the clear place nearest where it wants to be: inside `area`, `gap` from every box already
 * placed, and off everything in `fixed`. Looks outward in rings, up first.
 */
export function spread(boxes: Box[], area: { w: number; h: number }, gap = 0, fixed: Box[] = []): Box[] {
  const placed: Box[] = [];
  const clear = (t: Box) => !placed.some((o) => overlaps(t, o, gap)) && !fixed.some((o) => overlaps(t, o));
  for (const b of boxes) {
    const at = (dx: number, dy: number): Box => ({
      ...b,
      x: Math.max(b.w / 2, Math.min(area.w - b.w / 2, b.x + dx)),
      y: Math.max(b.h / 2, Math.min(area.h - b.h / 2, b.y + dy)),
    });
    let spot = at(0, 0);
    const step = Math.max(1, b.h / 20);
    search: for (let r = 0; r <= 200; r++) {
      for (let k = 0; k < 32; k++) {
        // straight up, then alternating either side of it
        const turn = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 16);
        const t = at(r * step * Math.sin(turn), -r * step * Math.cos(turn));
        if (!clear(t)) continue;
        spot = t;
        break search;
      }
    }
    placed.push(spot);
  }
  return placed;
}

/** ways to nudge a label, nearest first: [sideways, down], in steps of about half its own size */
const NUDGES = [[0, 0], [0, -1], [0, 1], [1, 0], [-1, 0], [0, -2], [0, 2], [1, 1], [-1, 1], [1, -1], [-1, -1], [0, -3], [0, 3], [2, 0], [-2, 0], [0, -4], [0, 4]];

/** Place each box in order, nudged to miss what's there already; null where nothing fits. */
export function fit(boxes: Box[], taken: Box[], area: { w: number; h: number }): (Box | null)[] {
  const all = [...taken];
  return boxes.map((b) => {
    for (const [i, j] of NUDGES) {
      const t = { ...b, x: b.x + i * (b.w / 2 + 8), y: b.y + j * (b.h / 2 + 16) };
      // a nudge never takes one off the map
      if ((i || j) && (t.x < t.w / 2 || t.x > area.w - t.w / 2 || t.y < t.h / 2 || t.y > area.h - t.h / 2)) continue;
      if (all.some((o) => overlaps(t, o, 8))) continue;
      all.push(t);
      return t;
    }
    return null;
  });
}

/** Break a name into lines of about `max` letters. */
export function wrap(text: string, max: number): string[] {
  const lines: string[] = [];
  for (const part of text.split(';')) {
    let line = '';
    for (const word of part.trim().split(/\s+/)) {
      if (line && line.length + 1 + word.length > max) {
        lines.push(line);
        line = word;
      } else line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
  }
  return lines;
}

export interface StreetName extends Pt { name: string; size: number; angle: number }

const len = (a: number[], b: number[]) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The longest near-straight stretch of a line: its two ends. */
export function straightest(p: [number, number][], slack = 0.35): [[number, number], [number, number]] {
  let best: [[number, number], [number, number]] = [p[0], p[0]];
  for (let i = 0; i < p.length; i++) {
    for (let j = i + 1; j < p.length; j++) {
      const L = len(p[i], p[j]);
      if (L <= len(...best)) continue;
      const [dx, dy] = [(p[j][0] - p[i][0]) / L, (p[j][1] - p[i][1]) / L];
      const off = (q: number[]) => Math.abs((q[0] - p[i][0]) * dy - (q[1] - p[i][1]) * dx);
      if (p.slice(i + 1, j).every((q) => off(q) <= slack)) best = [p[i], p[j]];
    }
  }
  return best;
}

/**
 * Street names, written along the asphalt of their straightest stretches (tile coords; `size` is the
 * letter height in px): only where the street is long and wide enough, and not again within `repeat` tiles.
 */
export function streetNames(
  lines: { w: number; k?: 1; p: [number, number][] }[],
  nameAt: (x: number, y: number) => string | null,
  repeat: number,
): StreetName[] {
  const found = lines.flatMap((l) => {
    if (l.k || l.p.length < 2) return [];
    const size = Math.min(24, Math.floor((l.w * 16 - 8) / 8) * 8);
    if (size < 16) return [];
    const [a, b] = straightest(l.p);
    const mid = { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 };
    // what the street is called at a few places along it (a corner tile may belong to the cross street)
    const votes = new Map<string, number>();
    for (let t = 1; t < 20; t++) {
      const n = nameAt(a[0] + ((b[0] - a[0]) * t) / 20, a[1] + ((b[1] - a[1]) * t) / 20);
      if (n) votes.set(n, (votes.get(n) ?? 0) + 1);
    }
    const name = [...votes].sort((m, n) => n[1] - m[1])[0]?.[0];
    const L = len(a, b);
    if (!name || name === 'Alley' || L * 16 < name.length * size + 32) return [];
    // reads left to right, or bottom to top
    let angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
    if (angle >= Math.PI / 2 - 0.05) angle -= Math.PI;
    if (angle < -Math.PI / 2 - 0.05) angle += Math.PI;
    return [{ ...mid, name, size, angle, L }];
  });
  const out: StreetName[] = [];
  for (const { L: _, ...s } of found.sort((a, b) => b.L - a.L)) {
    if (!out.some((o) => o.name === s.name && Math.hypot(o.x - s.x, o.y - s.y) < repeat)) out.push(s);
  }
  return out;
}
