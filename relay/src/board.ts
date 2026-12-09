/**
 * The island's notice board: what's on, by date. Mike and Jim write it on the /admin/ page; the site
 * shows what's on now (and soon) on the title screen, and the crier calls it out on the map.
 * Each notice has a headline, a few words, an optional place and the time it runs.
 *
 * Pure (no Workers imports), so the site and its tests use it too: `normalizeBoard` checks what the
 * admin page sends, `onNow` / `comingUp` pick what to show. Tested in board.test.ts.
 */

import type { Switch } from './switches';

export type Place = { label: string; lat: number; lon: number };

export type Notice = {
  /** short and stable, so a browser can remember it heard this one */
  id: string;
  /** the crier's headline */
  title: string;
  /** a few words more ('' for none) */
  body: string;
  /** where it is, if anywhere: the crier offers to take you there */
  where: Place | null;
  /** when it runs: ISO times; on from `starts` until `ends` */
  starts: string;
  ends: string;
};

/** the notices, and the switches kept beside them (src/switches.ts) */
export type Board = { notices: Notice[]; switches: Switch[]; updated_at: string | null; by: string | null };

export const EMPTY_BOARD: Board = { notices: [], switches: [], updated_at: null, by: null };

export const LIMITS = { notices: 30, title: 80, body: 280, label: 60 } as const;
/** a notice "coming up" shows this far ahead of its start */
export const SOON_MS = 7 * 86_400_000;
/** places must be on the island: West Seattle, roughly */
const ISLAND = { south: 47.48, north: 47.6, west: -122.43, east: -122.32 };
const ID = /^[a-z0-9-]{1,40}$/;

type Raw = Record<string, unknown>;
const text = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '').slice(0, max);
const time = (v: unknown) => (typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(Date.parse(v)).toISOString() : null);

function place(v: unknown): Place | null | 'bad' {
  if (v == null || v === '') return null;
  if (typeof v !== 'object') return 'bad';
  const p = v as Raw;
  const lat = Number(p.lat);
  const lon = Number(p.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return 'bad';
  if (lat < ISLAND.south || lat > ISLAND.north || lon < ISLAND.west || lon > ISLAND.east) return 'bad';
  return { label: text(p.label, LIMITS.label), lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6 };
}

/** What the admin page sent → a board to keep, or what's wrong with it (in words for the page). */
export function normalizeBoard(input: unknown): { ok: true; notices: Notice[] } | { ok: false; why: string } {
  const list = (input as Raw | null)?.notices;
  if (!Array.isArray(list)) return { ok: false, why: 'expected { notices: [...] }' };
  if (list.length > LIMITS.notices) return { ok: false, why: `at most ${LIMITS.notices} notices` };
  const out: Notice[] = [];
  const seen = new Set<string>();
  for (const [i, raw] of list.entries()) {
    const n = (raw ?? {}) as Raw;
    const which = `notice ${i + 1}`;
    const id = typeof n.id === 'string' ? n.id : '';
    if (!ID.test(id) || seen.has(id)) return { ok: false, why: `${which}: needs its own id` };
    seen.add(id);
    const title = text(n.title, LIMITS.title);
    if (!title) return { ok: false, why: `${which}: needs a headline` };
    const starts = time(n.starts);
    const ends = time(n.ends);
    if (!starts || !ends) return { ok: false, why: `${which} (${title}): needs a start and an end` };
    if (Date.parse(ends) <= Date.parse(starts)) return { ok: false, why: `${which} (${title}): ends before it starts` };
    const where = place(n.where);
    if (where === 'bad') return { ok: false, why: `${which} (${title}): the place must be a lat/lon in West Seattle` };
    out.push({ id, title, body: text(n.body, LIMITS.body), where, starts, ends });
  }
  return { ok: true, notices: out.sort((a, b) => a.starts.localeCompare(b.starts)) };
}

/** on right now, soonest-ending first */
export const onNow = (notices: Notice[], now: number) =>
  notices.filter((n) => Date.parse(n.starts) <= now && now < Date.parse(n.ends)).sort((a, b) => a.ends.localeCompare(b.ends));

/** starting within SOON_MS, soonest first */
export const comingUp = (notices: Notice[], now: number) =>
  notices.filter((n) => Date.parse(n.starts) > now && Date.parse(n.starts) - now <= SOON_MS).sort((a, b) => a.starts.localeCompare(b.starts));

/** what the public sees: nothing that's over */
export const publicNotices = (notices: Notice[], now: number) => notices.filter((n) => Date.parse(n.ends) > now);
