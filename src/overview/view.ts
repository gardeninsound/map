/** The overview's camera and its link. Pure, tested in view.test.ts. */
export interface Size { w: number; h: number }
/** the map pixel at the middle of the screen, and screen px per map px */
export interface View { x: number; y: number; z: number }

export const LAYERS = ['art', 'rabbits', 'streets', 'names', 'characters'] as const;
export type Layer = (typeof LAYERS)[number];

export const MAX_ZOOM = 4;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** the whole island on screen, below the first `top` px (a phone's buttons) */
export function fitView(map: Size, screen: Size, top = 0): View {
  const z = Math.min(screen.w / map.w, (screen.h - top) / map.h) * 0.98;
  return { x: map.w / 2, y: map.h / 2 - top / 2 / z, z };
}

/** within the zoom limits, the middle of the screen always over the map */
export const keepIn = (v: View, map: Size, screen: Size): View => ({
  x: clamp(v.x, 0, map.w),
  y: clamp(v.y, 0, map.h),
  z: clamp(v.z, fitView(map, screen).z * 0.8, MAX_ZOOM),
});

/** Zoom by `by`, keeping what's under screen point `p` under it. */
export function zoomAt(v: View, by: number, p: { x: number; y: number }, map: Size, screen: Size): View {
  const { z } = keepIn({ ...v, z: v.z * by }, map, screen);
  const dx = p.x - screen.w / 2, dy = p.y - screen.h / 2;
  return keepIn({ x: v.x + dx / v.z - dx / z, y: v.y + dy / v.z - dy / z, z }, map, screen);
}

export interface Link {
  /** a place to look at, by lat/lon */
  at?: { lat: number; lon: number; z: number };
  /** the art spot whose card is open */
  spot?: string;
  off: Layer[];
}

/** `?at=47.5612,-122.3868&z=0.5&spot=cup&off=streets,names` */
export function readLink(search: string): Link {
  const q = new URLSearchParams(search);
  const [lat, lon] = (q.get('at') ?? '').split(',').map((n) => (n.trim() ? Number(n) : NaN));
  const z = Number(q.get('z') ?? 0.5);
  const off = (q.get('off') ?? '').split(',');
  return {
    ...(Number.isFinite(lat) && Number.isFinite(lon) && { at: { lat, lon, z: Number.isFinite(z) && z > 0 ? z : 0.5 } }),
    ...(q.get('spot') && { spot: q.get('spot')! }),
    off: LAYERS.filter((l) => off.includes(l)),
  };
}

export function writeLink({ at, spot, off }: Link): string {
  const parts = [
    at && `at=${at.lat.toFixed(5)},${at.lon.toFixed(5)}&z=${Number(at.z.toPrecision(3))}`,
    spot && `spot=${encodeURIComponent(spot)}`,
    off.length && `off=${off.join(',')}`,
  ].filter(Boolean);
  return parts.length ? `?${parts.join('&')}` : '';
}
