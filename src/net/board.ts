/**
 * The notice board, from the site's side: what Mike and Jim posted on /admin/ (the relay keeps it,
 * relay/src/board.ts has the rules). The title screen shows what's on now and soon, and the crier
 * calls out each notice once on the map (ui/Crier.tsx). With nothing posted, nothing shows.
 *
 * Read from the relay's public `/board`, never from a browser a script drives (the smoke test, the
 * story log's photos) unless `?board=<url>` points somewhere (a fixture, a local relay's board).
 */
import { onNow, type Notice } from '../../relay/src/board';
import type { Switch } from '../../relay/src/switches';
import { stored, store } from '../city/stored';
import { APP_ID } from './counts';
import { RELAY_URL } from './relay';

export type { Notice } from '../../relay/src/board';
export { comingUp, onNow } from '../../relay/src/board';

/** where to read it: `?board=<url>`, else the relay's (`?relay=` moves that too, as for the rabbits) */
export function boardUrl(search: string): string {
  const q = new URLSearchParams(search);
  const own = q.get('board');
  if (own) return own;
  return `${(q.get('relay') ?? RELAY_URL).replace(/^ws/, 'http').replace(/\/$/, '')}/board/${APP_ID}`;
}

/** read it on this page? Always, except in a scripted browser with no `?board=` */
export const boardHere = (search: string, scripted: boolean) => new URLSearchParams(search).has('board') || !scripted;

/** the notices and the switches (src/net/switches.ts), or none if the board can't be reached (it never gets in the way) */
export async function loadBoard(url: string): Promise<{ notices: Notice[]; switches: Switch[] }> {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(6000) });
    if (!r.ok) return { notices: [], switches: [] };
    const body = (await r.json()) as { notices?: Notice[]; switches?: Switch[] };
    return { notices: Array.isArray(body.notices) ? body.notices : [], switches: Array.isArray(body.switches) ? body.switches : [] };
  } catch {
    return { notices: [], switches: [] };
  }
}

// --- when, in words (Seattle time) ---------------------------------------------------------------

const TZ = 'America/Los_Angeles';
const dayOf = (ms: number) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(ms);
const weekday = (ms: number) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(ms);
const monthDay = (ms: number) => new Intl.DateTimeFormat('en-US', { timeZone: TZ, month: 'short', day: 'numeric' }).format(ms);
/** "3pm", "10:30am" */
function clock(ms: number): string {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: TZ, hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(ms);
  const h = parts.find((p) => p.type === 'hour')!.value;
  const m = parts.find((p) => p.type === 'minute')!.value;
  const ap = parts.find((p) => p.type === 'dayPeriod')!.value.toLowerCase();
  return `${h}${m === '00' ? '' : `:${m}`}${ap}`;
}
/** "today", "tomorrow", "Sat", or "Sat Dec 20" a week or more out */
function dayWord(ms: number, now: number): string {
  const d = dayOf(ms);
  if (d === dayOf(now)) return 'today';
  if (d === dayOf(now + 86_400_000)) return 'tomorrow';
  return ms - now < 6 * 86_400_000 ? weekday(ms) : `${weekday(ms)} ${monthDay(ms)}`;
}
/** a notice that runs a day or more is about the days, not the hours */
const allDay = (n: Notice) => Date.parse(n.ends) - Date.parse(n.starts) >= 86_400_000;

/** When it is, in a few words: "until 3pm today", "until Sat", "tomorrow 10am", "Sat Dec 20 – Sun Dec 21" */
export function whenLabel(n: Notice, now: number): string {
  const s = Date.parse(n.starts);
  const e = Date.parse(n.ends);
  if (s <= now) return allDay(n) ? `until ${dayWord(e, now)}` : `until ${clock(e)}${dayWord(e, now) === 'today' ? '' : ` ${dayWord(e, now)}`}`;
  if (allDay(n)) return dayOf(s) === dayOf(e - 1) ? dayWord(s, now) : `${dayWord(s, now)} – ${dayWord(e - 1, now)}`;
  return `${dayWord(s, now)} ${clock(s)}`;
}

// --- the crier: each notice called out once per browser -----------------------------------------

const HEARD_KEY = 'bearisland-crier-heard';

/** the ids this browser has heard the crier call */
export const heardIds = (): string[] => (stored(HEARD_KEY) ?? '').split(',').filter(Boolean);

/** remember one, keeping only the last 50 */
export function markHeard(id: string, heard: string[]): string[] {
  const next = [...heard.filter((h) => h !== id), id].slice(-50);
  store(HEARD_KEY, next.join(','));
  return next;
}

/** what the crier calls out now: the first notice on now that this browser hasn't heard */
export const toCall = (notices: Notice[], heard: string[], now: number): Notice | null => onNow(notices, now).find((n) => !heard.includes(n.id)) ?? null;
