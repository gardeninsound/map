import { describe, expect, it } from 'vitest';
import { FREE, limitsOf, readLimits, toTell, type Limits, type LimitUse } from './limits';

const now = Date.parse('2026-12-25T20:00:00Z');
const reply = (a: object) => ({ data: { viewer: { accounts: [a as Record<string, unknown>] } } });
const row = (date: string, sum: Record<string, number>, type?: string) => ({ sum, dimensions: { date, ...(type && { type }) } });
const uses = (l: Limits) => {
  if ('error' in l) throw new Error(l.error);
  return Object.fromEntries(l.limits.map((x) => [x.key, x])) as Record<string, LimitUse>;
};

describe("Cloudflare's free limits", () => {
  it('counts 20 socket messages as one request, and an alarm as a row written too', () => {
    const u = uses(limitsOf(reply({
      calls: [row('2026-12-25', { requests: 2000 }, 'hibernation'), row('2026-12-25', { requests: 30 }, 'jsrpc'), row('2026-12-25', { requests: 5 }, 'alarm')],
      periods: [row('2026-12-25', { duration: 1.2, rowsRead: 46, rowsWritten: 7 })],
      workers: [row('2026-12-25', { requests: 40 }), row('2026-12-25', { requests: 4 })],
    }), now));
    expect(u.objects!.today).toBe(135);
    expect(u.written!.today).toBe(12);
    expect(u.read!.today).toBe(46);
    expect(u.duration!.today).toBe(2);
    expect(u.workers!.today).toBe(44);
  });

  it("finds the busiest day, and a day that's missing is a zero", () => {
    const u = uses(limitsOf(reply({ calls: [], periods: [], workers: [row('2026-12-21', { requests: 242 }), row('2026-12-23', { requests: 101 })] }), now));
    expect(u.workers).toMatchObject({ today: 0, busiest: { day: '2026-12-21', n: 242 } });
    expect(u.objects).toMatchObject({ today: 0, busiest: { day: '2026-12-25', n: 0 } });
  });

  it('says what went wrong instead of showing zeros', async () => {
    expect(limitsOf({ data: null, errors: [{ message: 'not authorized' }] }, now)).toMatchObject({ error: 'not authorized' });
    expect(limitsOf({ data: { viewer: { accounts: [] } } }, now)).toHaveProperty('error');
    expect(await readLimits({ CF_ACCOUNT_ID: 'a' }, now)).toMatchObject({ error: expect.stringContaining('CF_API_TOKEN') });
  });

  it('asks for the last 7 UTC days', async () => {
    let sent: { variables: object } | null = null;
    const fake = (async (_url: string, init: RequestInit) => {
      sent = JSON.parse(init.body as string);
      return Response.json(reply({}));
    }) as unknown as typeof fetch;
    expect(await readLimits({ CF_API_TOKEN: 't', CF_ACCOUNT_ID: 'a' }, now, fake)).toMatchObject({ day: '2026-12-25' });
    expect(sent!.variables).toEqual({ account: 'a', since: '2026-12-19', until: '2026-12-25' });
  });

  it('tells about a limit from 70%, once', () => {
    const at = (key: 'objects' | 'workers', today: number): LimitUse => ({ key, ...FREE[key], today, busiest: { day: '2026-12-25', n: today } });
    const list = [at('objects', 70_000), at('workers', 69_999)];
    expect(toTell(list, []).map((l) => l.key)).toEqual(['objects']);
    expect(toTell(list, ['objects'])).toEqual([]);
  });
});
