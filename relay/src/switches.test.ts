import { describe, expect, it } from 'vitest';
import { decide, normalizeSwitches, SWITCH_LIMIT, switchOn, urlSwitches, whenMs, within, type Switch } from './switches';

const t = Date.parse('2027-01-15T12:00:00Z');
const on = (starts: string | null = null, ends: string | null = null): Switch => ({ key: 'hunt:spine', on: true, starts, ends });

describe('normalizeSwitches', () => {
  it('keeps good switches, sorted, dates as ISO (a bare date: midnight in Seattle), none on an "off" one', () => {
    const r = normalizeSwitches([
      { key: 'hunt:spine', on: true, starts: '2027-01-10', ends: '' },
      { key: 'duck-moon', on: false, starts: '2027-01-01', ends: '2027-02-01' },
    ]);
    expect(r).toEqual({
      ok: true,
      switches: [
        { key: 'duck-moon', on: false, starts: null, ends: null },
        { key: 'hunt:spine', on: true, starts: '2027-01-10T08:00:00.000Z', ends: null },
      ],
    });
  });

  it('says what is wrong', () => {
    const why = (list: unknown) => {
      const r = normalizeSwitches(list);
      return r.ok ? '' : r.why;
    };
    expect(why({})).toMatch(/expected/);
    expect(why([{ key: 'Bad Key', on: true }])).toMatch(/own key/);
    expect(why([{ key: 'a', on: true }, { key: 'a', on: false }])).toMatch(/own key/);
    expect(why([{ key: 'a', on: true, starts: 'soon' }])).toMatch(/dates/);
    expect(why([{ key: 'a', on: true, starts: '2027-02-01', ends: '2027-01-01' }])).toMatch(/ends before/);
    expect(why(Array.from({ length: SWITCH_LIMIT + 1 }, (_, i) => ({ key: `k${i}`, on: true })))).toMatch(/at most/);
  });
});

describe('a switch', () => {
  it('is on between its dates, open ends open', () => {
    expect(switchOn(on(), t)).toBe(true);
    expect(switchOn(on('2027-01-10'), t)).toBe(true);
    expect(switchOn(on('2027-01-20'), t)).toBe(false);
    expect(switchOn(on(null, '2027-01-15T00:00:00Z'), t)).toBe(false);
    expect(switchOn({ ...on(), on: false }, t)).toBe(false);
  });

  it('decides over the code, and the URL decides over both', () => {
    expect(decide('hunt:spine', false, [], t)).toBe(false);
    expect(decide('hunt:spine', true, [], t)).toBe(true);
    expect(decide('hunt:spine', false, [on()], t)).toBe(true);
    expect(decide('hunt:spine', true, [{ ...on(), on: false }], t)).toBe(false);
    expect(decide('hunt:spine', true, [on(null, '2027-01-01')], t)).toBe(false); // over: off, whatever the code says
    expect(decide('hunt:spine', false, [], t, '?on=hunt:spine')).toBe(true);
    expect(decide('hunt:spine', true, [on()], t, '?off=a,hunt:spine')).toBe(false);
  });

  it('reads ?on= and ?off= lists', () => {
    expect([...urlSwitches('?on=a,b&off=c&on=d')]).toEqual([['a', true], ['b', true], ['d', true], ['c', false]]);
  });
});

describe('dates', () => {
  it('reads a bare date as midnight in Seattle, an ISO time as written', () => {
    expect(whenMs('2027-01-10')).toBe(Date.parse('2027-01-10T08:00:00Z'));
    expect(whenMs('2027-07-10')).toBe(Date.parse('2027-07-10T07:00:00Z'));
    expect(whenMs('2027-01-10T00:00:00Z')).toBe(Date.parse('2027-01-10T00:00:00Z'));
  });

  it('is within open or closed dates, the end not included', () => {
    expect(within(null, undefined, t)).toBe(true);
    expect(within('2027-01-15T12:00:00Z', null, t)).toBe(true);
    expect(within(null, '2027-01-15T12:00:00Z', t)).toBe(false);
  });
});
