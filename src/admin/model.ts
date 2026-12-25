/**
 * The /admin/ page's data (Mike and Jim's view of the island), and the pure rules for showing it.
 * Everything it reads is public: the relay's counts (relay/src/stats.ts), the repo's open pull
 * requests and issues on GitHub, and the spots in src/content. Tested in model.test.ts.
 */
import { WARN_AT, type LimitUse } from '../../relay/src/limits';
import { personOf } from '../story/people.mjs';

/** on the site itself, behind the same Cloudflare Access login as the page (relay/src/access.ts) */
export const STATS_URL = '/admin/api/stats/bearisland/island';
export const TRAFFIC_URL = '/admin/api/traffic';
export const LIMITS_URL = '/admin/api/limits';
/** the notice board, read and saved behind the same login (relay/src/board.ts) */
export const BOARD_URL = '/admin/api/board/bearisland';
/** who asked to hear when their wish is built (wish/src/waiting.ts), behind the same login */
export const WISHES_URL = '/admin/api/wishes';
/** the newsletter list (wish/src/letter.ts), likewise */
export const LETTER_URL = '/admin/api/letter';
export const REPO = 'gardeninsound/map';
export const GITHUB = `https://api.github.com/repos/${REPO}`;

/** `?stats=<url>` for a local relay (`wrangler dev --var ACCESS_DEV:open`: http://127.0.0.1:8790/admin/api/stats/bearisland/island) or a fixture; `?traffic=`, `?limits=`, `?board=`, `?wishes=`, `?letter=` and `?gh=` likewise */
export function sourcesFrom(search: string) {
  const q = new URLSearchParams(search);
  return {
    stats: q.get('stats') ?? STATS_URL,
    traffic: q.get('traffic') ?? TRAFFIC_URL,
    limits: q.get('limits') ?? LIMITS_URL,
    board: q.get('board') ?? BOARD_URL,
    wishes: q.get('wishes') ?? WISHES_URL,
    letter: q.get('letter') ?? LETTER_URL,
    github: (q.get('gh') ?? GITHUB).replace(/\/$/, ''),
  };
}

// --- the counts --------------------------------------------------------------------------------

export type DayStats = { day: string; visits: number; peak: number; opened: Record<string, number> };
export type Stats = { generated_at: string; today: string; now: number; days: DayStats[] };

const dayMs = (day: string) => Date.parse(`${day}T12:00:00Z`);
const addDays = (day: string, n: number) => new Date(dayMs(day) + n * 86_400_000).toISOString().slice(0, 10);

/** the last `n` days up to `today`, oldest first, a zero for a day with nothing */
export function lastDays(s: Stats, n: number): DayStats[] {
  const by = new Map(s.days.map((d) => [d.day, d]));
  return Array.from({ length: n }, (_, i) => addDays(s.today, i - n + 1)).map((day) => by.get(day) ?? { day, visits: 0, peak: 0, opened: {} });
}

/** visits, the busiest moment and each thing opened, over the last `n` days (most opened first) */
export function totals(s: Stats, n: number) {
  const days = lastDays(s, n);
  const opened = new Map<string, number>();
  for (const d of days) for (const [k, v] of Object.entries(d.opened)) opened.set(k, (opened.get(k) ?? 0) + v);
  return {
    visits: days.reduce((a, d) => a + d.visits, 0),
    peak: Math.max(0, ...days.map((d) => d.peak)),
    opened: [...opened].map(([key, n]) => ({ key, n })).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key)),
  };
}

export type Names = { places: { id: string; name: string }[]; games: { id: string; title: string }[] };
const RIDES: Record<string, string> = { whirl: 'the Giant Whirl', figure8: 'the Figure Eight' };
const PLAIN: Record<string, string> = {
  arcade: 'the Duck Arcade',
  spots: 'the SPOTS list',
  idea: 'the idea box',
  rabbit: 'another rabbit',
  neighbor: 'a neighbor',
  'minigame:cone-catch': 'Cone Catch',
  // the characters, by plugin id or target key (src/game/plugins/index.ts)
  crow: 'the snack crow',
  ham: 'Ham the cat',
  chicken: 'the chicken by the vet',
  pegasus: 'the pegasus',
  busker: 'the busker',
  seal: 'the seal',
  garden: 'the garden sign',
  boxing: 'chicken boxing',
  rowboat: 'the rowboat',
  'rowboat:shore': 'the rowboat (from the shore)',
  'race:start': 'the bike race',
  'maze:middle': 'the middle of the maze',
  'arcade:door': 'the Duck Arcade door',
  'luna:hiram': 'Hiram at Luna Park',
};
/** numbered things, one name for them all (`pony:2` → a pony) */
const FAMILIES: [RegExp, string][] = [
  [/^pony:\d+$/, 'a pony'],
  [/^mermaid:\d+$/, 'a mermaid'],
];

/** a count's key in words: `place:gas-station-wall` → "Mike at The Wall That Kept Turning" */
export function nameOf(key: string, names: Names): string {
  if (PLAIN[key]) return PLAIN[key];
  const family = FAMILIES.find(([re]) => re.test(key));
  if (family) return family[1];
  const [head, rest = ''] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  const place = names.places.find((p) => p.id === rest)?.name;
  if (key.includes(':')) {
    if (head === 'place' && place) return `Mike at ${place}`;
    if (head === 'scene' && place) return `inside ${place}`;
    if (head === 'arcade') return names.games.find((g) => g.id === rest)?.title ?? rest;
    if (head === 'ride') return RIDES[rest] ?? rest;
    if (head === 'luna') return `Luna Park: ${rest.replace(/[_-]/g, ' ')}`;
  }
  return key.replace(/[:_-]/g, ' ');
}

// --- Cloudflare (relay/src/traffic.ts) -------------------------------------------------------

export type { Traffic, TrafficDay, BeaconDay, Ranked } from '../../relay/src/traffic';
export type { Limits } from '../../relay/src/limits';
export { WARN_AT };

/** one of Cloudflare's free limits, in words: how much of it today, how full its bar is */
export function limitRow(u: LimitUse) {
  const share = u.today / u.limit;
  const n = (v: number) => v.toLocaleString('en-US');
  return {
    of: `${n(u.today)} of ${n(u.limit)}${u.unit && ` ${u.unit}`}`,
    busiest: n(u.busiest.n),
    percent: share > 0 && share < 0.01 ? 'under 1%' : `${Math.floor(share * 100)}%`,
    fill: Math.min(100, share * 100),
    close: share >= WARN_AT,
  };
}
/** when a UTC day's limits reset, on the reader's own clock */
export const resetTime = (day: string, timeZone?: string) =>
  new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone });

// --- GitHub ------------------------------------------------------------------------------------

/** the fields we use of GitHub's pull request and issue JSON */
export type GhPull = { number: number; title: string; html_url: string; user: { login: string } | null; created_at: string; draft?: boolean; head: { sha: string } };
export type GhIssue = { number: number; title: string; html_url: string; created_at: string; labels: { name: string }[]; pull_request?: unknown };
export type GhCheckRuns = { check_runs: { name: string; status: string; conclusion: string | null }[] };

export type Check = 'pass' | 'fail' | 'running' | 'none';
/** the Check workflow's run (`check`, .github/workflows/ci.yml) in a word */
export function checkOf(runs: GhCheckRuns | null): Check {
  const r = runs?.check_runs.find((c) => c.name === 'check');
  if (!r) return 'none';
  if (r.status !== 'completed') return 'running';
  return r.conclusion === 'success' ? 'pass' : 'fail';
}

export const ageDays = (iso: string, now: number) => Math.max(0, Math.floor((now - Date.parse(iso)) / 86_400_000));
/** "today", "1 day", "5 days" */
export const ageLabel = (days: number) => (days === 0 ? 'today' : days === 1 ? '1 day' : `${days} days`);

export type Pull = { number: number; title: string; url: string; who: string; age: number; draft: boolean; preview: string; check: Check };
export function pullOf(p: GhPull, check: Check, now: number): Pull {
  return {
    number: p.number,
    title: p.title,
    url: p.html_url,
    who: personOf(p.user?.login) ?? 'someone',
    age: ageDays(p.created_at, now),
    draft: !!p.draft,
    preview: `https://pr-${p.number}-garden-preview.gardeninsound.workers.dev`,
    check,
  };
}

export type Wish = { number: number; text: string; url: string; age: number };
/** idea-box wishes still open, oldest first (the previews' test wishes left out) */
export function wishesOf(issues: GhIssue[], now: number): Wish[] {
  return issues
    .filter((i) => !i.pull_request && i.labels.some((l) => l.name === 'suggestion') && !/^\[preview /.test(i.title))
    .map((i) => ({ number: i.number, text: i.title.replace(/^Idea:\s*/, ''), url: i.html_url, age: ageDays(i.created_at, now) }))
    .sort((a, b) => b.age - a.age || a.number - b.number);
}
/** notes visitors left at art spots (✎ LEAVE A NOTE, labelled `note`), oldest first, without the previews' */
export function notesOf(issues: GhIssue[], now: number): Wish[] {
  return issues
    .filter((i) => !i.pull_request && i.labels.some((l) => l.name === 'note') && !/^\[preview /.test(i.title))
    .map((i) => ({ number: i.number, text: i.title, url: i.html_url, age: ageDays(i.created_at, now) }))
    .sort((a, b) => b.age - a.age || a.number - b.number);
}
/** open issues that are neither ideas nor notes (bugs, notes to each other) */
export const otherIssues = (issues: GhIssue[], now: number) =>
  issues
    .filter((i) => !i.pull_request && !i.labels.some((l) => l.name === 'suggestion' || l.name === 'note'))
    .map((i) => ({ number: i.number, text: i.title, url: i.html_url, age: ageDays(i.created_at, now) }));

// --- the spots ---------------------------------------------------------------------------------

export type SpotLike = { id: string; name: string; approx?: boolean; experience?: string | null };
/** what the spots are waiting on: a pin Mike hasn't confirmed, a spot with no scene yet ("coming soon") */
export function spotsTodo(spots: SpotLike[]) {
  return {
    unconfirmed: spots.filter((s) => s.approx).map((s) => s.name),
    comingSoon: spots.filter((s) => !s.experience).map((s) => s.name),
  };
}

// --- the notice board's editor ------------------------------------------------------------------

export type { Board, Notice, Place } from '../../relay/src/board';
import type { Notice, Place } from '../../relay/src/board';

const pad2 = (n: number) => String(n).padStart(2, '0');
/** an ISO time → what a `datetime-local` input shows (this browser's time zone: Seattle, for Mike and Jim) */
export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
/** a `datetime-local` value → an ISO time ('' if it isn't one) */
export function fromLocalInput(v: string): string {
  const t = new Date(v).getTime();
  return v && Number.isFinite(t) ? new Date(t).toISOString() : '';
}

/** "47.5793, -122.4093" (or pasted from a map with spaces) → lat/lon, or null */
export function latLonOf(text: string): { lat: number; lon: number } | null {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(text);
  return m ? { lat: Number(m[1]), lon: Number(m[2]) } : null;
}
export const latLonText = (p: Place | null) => (p ? `${p.lat}, ${p.lon}` : '');

/** a new notice: starts at the next hour, runs a week; its id from the clock (the board wants each its own) */
export function newNotice(now: number): Notice {
  const start = Math.ceil(now / 3_600_000) * 3_600_000;
  return { id: `n-${now.toString(36)}`, title: '', body: '', where: null, starts: new Date(start).toISOString(), ends: new Date(start + 7 * 86_400_000).toISOString() };
}

/** a word for where a notice stands: on now, coming up, over, or not yet within a week */
export function noticeState(n: Notice, now: number): 'on now' | 'coming up' | 'later' | 'over' {
  const s = Date.parse(n.starts);
  const e = Date.parse(n.ends);
  if (e <= now) return 'over';
  if (s <= now) return 'on now';
  return s - now <= 7 * 86_400_000 ? 'coming up' : 'later';
}

// --- waiting to hear back ------------------------------------------------------------------------

export type Waiter = { issue: number; emails: string[]; since: string };

/** who's waiting on each open wish, and those waiting on a wish that's no longer open (it's closed; the email goes out within the hour) */
export function waitersFor(wishes: { number: number }[], waiting: Waiter[]) {
  const open = new Set(wishes.map((w) => w.number));
  return { by: new Map(waiting.filter((w) => open.has(w.issue)).map((w) => [w.issue, w])), closed: waiting.filter((w) => !open.has(w.issue)) };
}

// --- the newsletter list -------------------------------------------------------------------------

import { CONSENT } from '../content/letter';

export type Subscriber = { email: string; at: string; source: string; consent: number };

const cell = (v: string | number) => (/[",\r\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/**
 * The list as a CSV, to import into a newsletter (Substack, Buttondown… take a column named `email`):
 * with the record of each one's consent: when, where, and the words they agreed to.
 */
export function letterCsv(list: Subscriber[]): string {
  const words = (v: number) => CONSENT.find((c) => c.version === v)?.text ?? `version ${v}`;
  const rows = [['email', 'joined', 'where', 'consent_version', 'consent_words'], ...list.map((s) => [s.email, s.at, s.source, s.consent, words(s.consent)])];
  return rows.map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
}

// --- switches (relay/src/switches.ts, src/net/switches.ts) ---------------------------------------

export type { Switch } from '../../relay/src/switches';
import { switchOn, type Switch } from '../../relay/src/switches';

const shortDay = (iso: string) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

/** what a switch means right now, in words: "on now · until Feb 28 (14 days)", "starts Jan 10", "over (ended Feb 28)", "off", "no switch: the code says off" */
export function switchWords(s: Switch | undefined, byDefault: string, now: number): { state: 'on' | 'later' | 'over' | 'off' | 'default'; words: string } {
  if (!s) return { state: 'default', words: `no switch: the code says ${byDefault}` };
  if (!s.on) return { state: 'off', words: 'off' };
  if (switchOn(s, now)) {
    if (!s.ends) return { state: 'on', words: 'on now, no end date' };
    const days = Math.max(1, Math.ceil((Date.parse(s.ends) - now) / 86_400_000));
    return { state: 'on', words: `on now · until ${shortDay(s.ends)} (${days} ${days === 1 ? 'day' : 'days'})` };
  }
  if (s.starts && Date.parse(s.starts) > now) return { state: 'later', words: `starts ${shortDay(s.starts)}${s.ends ? `, until ${shortDay(s.ends)}` : ''}` };
  return { state: 'over', words: `over (ended ${shortDay(s.ends!)})` };
}

// --- the page's contents (AdminNav.tsx) -----------------------------------------------------------

/** the cards, in page order: each card's h2 id and its short name in the contents */
export const SECTIONS = [
  { id: 'visitors', label: 'Visitors' },
  { id: 'open', label: 'To do' },
  { id: 'board', label: 'Notice board' },
  { id: 'switches', label: 'Switches' },
  { id: 'letter', label: 'The list' },
  { id: 'prs', label: 'Pull requests' },
  { id: 'limits', label: 'Cloudflare' },
] as const;

/**
 * Which section you're in: the last one whose top has scrolled up past `line` (px from the window's
 * top), else the first. At the very bottom the short last cards never reach the line: the one you `picked`
 * from the sidebar (its index, -1 for none) if it's among them, else the last.
 */
export function currentSection(tops: number[], line: number, atBottom: boolean, picked = -1): number {
  if (!tops.length) return -1;
  let at = 0;
  tops.forEach((t, i) => {
    if (t <= line) at = i;
  });
  if (atBottom) return picked >= at ? picked : tops.length - 1;
  return at;
}

/**
 * A y-axis for counts up to `max`: steps of 1, 2 or 5 (× 10, 100…), at most `most` of them above 0, and a top that's
 * a whole number of steps at or above `max`. Bars are drawn against `top`, so the tallest one meets a gridline or
 * sits just under it. Max 11 → 0, 5, 10, 15.
 */
export function niceScale(max: number, most = 4): { top: number; ticks: number[] } {
  if (!(max > 0)) return { top: 1, ticks: [0, 1] };
  const raw = max / most;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = Math.max(1, [1, 2, 5, 10].map((m) => m * mag).find((v) => v >= raw)!);
  const top = Math.ceil(max / step) * step;
  return { top, ticks: Array.from({ length: top / step + 1 }, (_, i) => i * step) };
}
