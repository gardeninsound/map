/**
 * How close the island is to Cloudflare's free limits: today's use of each, and the busiest of the last
 * 7 days, for the admin page (GET /admin/api/limits) and for the idea box Worker's hourly check, which
 * emails Mike and Jim at WARN_AT (wish/src/index.ts, over the `Limits` entrypoint in index.ts).
 *
 * Days are UTC, as the limits are: they reset at 00:00 UTC. Past one, what runs on Cloudflare can fail until
 * then (other rabbits, the counts, the notice board, saved pockets, the idea box). The map itself is on GitHub Pages.
 *
 * Read with the same token as the traffic (Account Analytics Read). Pure but for `readLimits`; tested in limits.test.ts.
 */
import { askCloudflare, type GqlReply, type TrafficEnv } from './traffic';

export const LIMITS_TTL = 300;
/** the share of a limit that's worth an email */
export const WARN_AT = 0.7;
const DAYS = 7;

/**
 * The Workers Free plan's daily limits, account-wide. From
 * developers.cloudflare.com/durable-objects/platform/pricing and /workers/platform/limits (checked 2026-12-25).
 */
export const FREE = {
  objects: { name: 'Live room requests', unit: '', limit: 100_000 },
  duration: { name: 'Live room time', unit: 'GB-s', limit: 13_000 },
  written: { name: 'Rows written', unit: '', limit: 100_000 },
  read: { name: 'Rows read', unit: '', limit: 5_000_000 },
  workers: { name: 'Worker requests', unit: '', limit: 100_000 },
} as const;
export type LimitKey = keyof typeof FREE;

export type LimitUse = { key: LimitKey; name: string; unit: string; limit: number; today: number; busiest: { day: string; n: number } };
export type Limits = { generated_at: string; day: string; limits: LimitUse[] } | { generated_at: string; error: string };

export const LIMITS_QUERY = `query ($account: String!, $since: Date!, $until: Date!) {
  viewer { accounts(filter: { accountTag: $account }) {
    calls: durableObjectsInvocationsAdaptiveGroups(limit: 1000, filter: { date_geq: $since, date_leq: $until }) { sum { requests } dimensions { date type } }
    periods: durableObjectsPeriodicGroups(limit: 1000, filter: { date_geq: $since, date_leq: $until }) { sum { duration rowsRead rowsWritten } dimensions { date } }
    workers: workersInvocationsAdaptive(limit: 1000, filter: { date_geq: $since, date_leq: $until }) { sum { requests } dimensions { date } }
  } }
}`;

const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);

type Row = { sum: Record<string, number>; dimensions: { date: string; type?: string } };

/** Cloudflare's reply → today's use of each limit, and the busiest day */
export function limitsOf(r: GqlReply, now: number): Limits {
  const generated_at = new Date(now).toISOString();
  if (r.errors?.length) return { generated_at, error: r.errors.map((e) => e.message).join('; ') };
  const a = r.data?.viewer?.accounts?.[0] as { calls?: Row[]; periods?: Row[]; workers?: Row[] } | undefined;
  // no account in the reply isn't a quiet day: say so rather than show zeros
  if (!a) return { generated_at, error: 'Cloudflare sent no numbers for the account' };

  const today = day(now);
  const days = Array.from({ length: DAYS }, (_, i) => day(now - i * 86_400_000));
  const use = Object.fromEntries(Object.keys(FREE).map((k) => [k, new Map<string, number>()])) as Record<LimitKey, Map<string, number>>;
  const add = (k: LimitKey, d: string, n: number) => use[k].set(d, (use[k].get(d) ?? 0) + n);
  for (const { sum, dimensions: d } of a.calls ?? []) {
    const n = sum.requests ?? 0;
    // `hibernation` is messages arriving on the rabbits' sockets: counted whole here, charged at 20 to a request
    add('objects', d.date, d.type === 'hibernation' ? n / 20 : n);
    // setting an alarm is charged as a row written, but isn't in rowsWritten
    if (d.type === 'alarm') add('written', d.date, n);
  }
  for (const { sum, dimensions: d } of a.periods ?? []) {
    add('duration', d.date, sum.duration ?? 0);
    add('read', d.date, sum.rowsRead ?? 0);
    add('written', d.date, sum.rowsWritten ?? 0);
  }
  for (const { sum, dimensions: d } of a.workers ?? []) add('workers', d.date, sum.requests ?? 0);

  const at = (k: LimitKey, d: string) => Math.ceil(use[k].get(d) ?? 0);
  return {
    generated_at,
    day: today,
    limits: (Object.keys(FREE) as LimitKey[]).map((key) => ({
      key,
      ...FREE[key],
      today: at(key, today),
      busiest: days.map((d) => ({ day: d, n: at(key, d) })).reduce((best, d) => (d.n > best.n ? d : best)),
    })),
  };
}

/** the limits past WARN_AT today that nobody's been told about yet (`told`: their keys) */
export const toTell = (limits: LimitUse[], told: string[]) => limits.filter((l) => l.today >= l.limit * WARN_AT && !told.includes(l.key));

export async function readLimits(env: TrafficEnv, now = Date.now(), fetcher: typeof fetch = fetch): Promise<Limits> {
  const gone = [...(env.CF_API_TOKEN ? [] : ['the CF_API_TOKEN secret']), ...(env.CF_ACCOUNT_ID ? [] : ['CF_ACCOUNT_ID'])];
  if (gone.length) return { generated_at: new Date(now).toISOString(), error: `not set up yet: ${gone.join(', ')} (relay/README.md, "Traffic")` };
  const vars = { account: env.CF_ACCOUNT_ID, since: day(now - (DAYS - 1) * 86_400_000), until: day(now) };
  return limitsOf(await askCloudflare(env, LIMITS_QUERY, vars, fetcher), now);
}
