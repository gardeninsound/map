/**
 * The tides at Alki (pure, tested): NOAA's predicted highs and lows for Seattle (station 9447130,
 * fetched by `npm run tides` into src/content/tidesData.json), the next one from any moment, how
 * long until it, the water's height in between (a cosine between the turns, as tide tables do),
 * and the day's table. Times shown in Seattle time, whatever the visitor's own clock says.
 */
import data from '../content/tidesData.json';

export interface Tide {
  /** ms since 1970 */
  at: number;
  /** feet above mean lower low water */
  feet: number;
  high: boolean;
}

/** all the predicted turns, in order */
export const TIDES: Tide[] = (data.tides as number[][]).map(([m, h, hi]) => ({ at: m! * 60000, feet: h! / 100, high: hi === 1 }));

/** the first tide at or after `now`, by binary search (null once the table's run out) */
export function nextTide(now: number, tides: Tide[] = TIDES): Tide | null {
  let lo = 0, hi = tides.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (tides[mid]!.at < now) lo = mid + 1;
    else hi = mid;
  }
  return tides[lo] ?? null;
}

/** the tide just before `now` */
export function lastTide(now: number, tides: Tide[] = TIDES): Tide | null {
  const n = nextTide(now, tides);
  const i = n ? tides.indexOf(n) : tides.length;
  return tides[i - 1] ?? null;
}

/** The water's height now (ft): eased between the last turn and the next. */
export function heightAt(now: number, tides: Tide[] = TIDES): number | null {
  const a = lastTide(now, tides), b = nextTide(now, tides);
  if (!a || !b) return null;
  const k = (now - a.at) / (b.at - a.at);
  return a.feet + (b.feet - a.feet) * (1 - Math.cos(Math.PI * k)) / 2;
}

/** "2H 14M", "47M", or "NOW" within a few minutes */
export function countdown(ms: number): string {
  const m = Math.round(ms / 60000);
  if (m < 3) return 'NOW';
  const h = Math.floor(m / 60);
  return h ? `${h}H ${String(m % 60).padStart(2, '0')}M` : `${m}M`;
}

/** what the neon sign says: the next turn and how long till it */
export function signText(now: number, tides: Tide[] = TIDES): { line: string; small: string; high: boolean } | null {
  const t = nextTide(now, tides);
  if (!t) return null;
  const when = countdown(t.at - now);
  return {
    line: when === 'NOW' ? `${t.high ? 'HIGH' : 'LOW'} TIDE NOW` : `${t.high ? 'HIGH' : 'LOW'} TIDE IN ${when}`,
    small: `${clock(t.at)} ${t.feet.toFixed(1)} FT`,
    high: t.high,
  };
}

/** a time of day in Seattle: "4:31 PM" */
export const clock = (at: number) =>
  new Date(at).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles' });

/** Seattle's calendar day of a moment, "2026-11-28" */
const seattleDay = (at: number) => new Date(at).toLocaleDateString('en-CA', { timeZone: 'America/Los_Angeles' });

/** the day's highs and lows in Seattle, for the tide table */
export function tidesOn(now: number, tides: Tide[] = TIDES): Tide[] {
  const day = seattleDay(now);
  const i = Math.max(0, tides.indexOf(nextTide(now - 36 * 3600_000, tides) ?? tides[0]!));
  return tides.slice(i, i + 12).filter((t) => seattleDay(t.at) === day);
}
