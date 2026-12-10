/**
 * Switches: features Mike and Jim turn on and off by date from /admin/, without a deploy. They're kept
 * beside the notice board (same storage, same login, same public read, cached a minute).
 *
 * A feature's code says whether it's on by itself (a hunt's `ready` and dates). A switch, once there is
 * one, decides instead: "on" (between its dates, when it has any) or "off". `?on=key` / `?off=key` in
 * the URL beat both, for trying things out. No switch: the code decides.
 *
 * Pure (no Workers imports), so the site, the admin page and their tests use it too. Tested in
 * switches.test.ts.
 */

export type Switch = {
  /** which feature: `hunt:<id>`, … (the site lists the ones it knows, src/net/switches.ts) */
  key: string;
  on: boolean;
  /** when it's on: ISO times, either open (null). Only for `on: true` */
  starts: string | null;
  ends: string | null;
};

export const SWITCH_LIMIT = 40;
const KEY = /^[a-z0-9][a-z0-9:-]{0,39}$/;

type Raw = Record<string, unknown>;
const time = (v: unknown): string | null | 'bad' => {
  if (v == null || v === '') return null;
  return typeof v === 'string' && !Number.isNaN(whenMs(v)) ? new Date(whenMs(v)).toISOString() : 'bad';
};

const SEATTLE_HOUR = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', hourCycle: 'h23' });

/**
 * A time as ms: an ISO time as written, or a bare date ("2027-01-10") as midnight in Seattle. (Date.parse
 * reads a bare date as midnight UTC, which is 4pm the day before here.)
 */
export function whenMs(s: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(s);
  const pst = Date.parse(`${s}T00:00:00-08:00`);
  return Number(SEATTLE_HOUR.format(pst)) === 0 ? pst : Date.parse(`${s}T00:00:00-07:00`);
}

/** is `now` within these dates? Either can be open (null or missing). The one rule for switches, hunts and the burrow. */
export const within = (starts: string | null | undefined, ends: string | null | undefined, now: number) =>
  (!starts || whenMs(starts) <= now) && (!ends || now < whenMs(ends));

/** What the admin page sent → switches to keep, or what's wrong (in words for the page). */
export function normalizeSwitches(list: unknown): { ok: true; switches: Switch[] } | { ok: false; why: string } {
  if (!Array.isArray(list)) return { ok: false, why: 'expected switches: [...]' };
  if (list.length > SWITCH_LIMIT) return { ok: false, why: `at most ${SWITCH_LIMIT} switches` };
  const out: Switch[] = [];
  const seen = new Set<string>();
  for (const raw of list) {
    const s = (raw ?? {}) as Raw;
    const key = typeof s.key === 'string' ? s.key : '';
    if (!KEY.test(key) || seen.has(key)) return { ok: false, why: `a switch needs its own key (got "${key}")` };
    seen.add(key);
    const on = s.on === true;
    const starts = on ? time(s.starts) : null;
    const ends = on ? time(s.ends) : null;
    if (starts === 'bad' || ends === 'bad') return { ok: false, why: `${key}: its dates don't read as dates` };
    if (starts && ends && whenMs(ends) <= whenMs(starts)) return { ok: false, why: `${key}: ends before it starts` };
    out.push({ key, on, starts, ends });
  }
  return { ok: true, switches: out.sort((a, b) => a.key.localeCompare(b.key)) };
}

/** is this switch on at `now`? */
export const switchOn = (s: Switch, now: number) => s.on && within(s.starts, s.ends, now);

/** `?on=a,b&off=c` → {a: true, b: true, c: false} */
export function urlSwitches(search: string): Map<string, boolean> {
  const q = new URLSearchParams(search);
  const out = new Map<string, boolean>();
  for (const [name, value] of [['on', true], ['off', false]] as const) {
    for (const v of q.getAll(name)) for (const k of v.split(',')) if (k.trim()) out.set(k.trim(), value);
  }
  return out;
}

/** one feature, on or off at `now`: the URL, else its switch, else what its code says (`fallback`) */
export function decide(key: string, fallback: boolean, switches: Switch[], now: number, search = ''): boolean {
  const url = urlSwitches(search).get(key);
  if (url !== undefined) return url;
  const s = switches.find((x) => x.key === key);
  return s ? switchOn(s, now) : fallback;
}
