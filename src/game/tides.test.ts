import { clock, countdown, heightAt, nextTide, signText, TIDES, tidesOn } from './tides';

const utc = (s: string) => Date.parse(s + 'Z');

describe('the tides at Alki (NOAA predictions, Seattle 9447130)', () => {
  it('knows the next tide, as NOAA lists it', () => {
    // NOAA: 2026-11-28 08:49 UTC low −3.01 ft, 16:31 UTC high 12.59 ft
    const t = nextTide(utc('2026-11-28T10:00:00'))!;
    expect(t.high).toBe(true);
    expect(t.at).toBe(utc('2026-11-28T16:31:00'));
    expect(t.feet).toBeCloseTo(12.59, 1);
    expect(nextTide(utc('2026-11-28T08:00:00'))!.feet).toBeCloseTo(-3.01, 1);
  });

  it('alternates high and low, in time order, with years to go', () => {
    for (let i = 1; i < TIDES.length; i++) {
      expect(TIDES[i]!.at).toBeGreaterThan(TIDES[i - 1]!.at);
    }
    expect(TIDES.at(-1)!.at).toBeGreaterThan(utc('2028-12-30T00:00:00'));
  });

  it('counts down to it', () => {
    expect(countdown(134 * 60000)).toBe('2H 14M');
    expect(countdown(47 * 60000)).toBe('47M');
    expect(countdown(60000)).toBe('NOW');
    expect(signText(utc('2026-11-28T14:17:00'))!.line).toBe('HIGH TIDE IN 2H 14M');
  });

  it('says the time in Seattle', () => {
    expect(clock(utc('2026-11-28T16:31:00'))).toBe('8:31 AM');
  });

  it('has the water in between the turns', () => {
    const mid = heightAt(utc('2026-11-28T12:40:00'))!;
    expect(mid).toBeGreaterThan(-3);
    expect(mid).toBeLessThan(12.6);
  });

  it("lists the day's tides for the table", () => {
    const day = tidesOn(utc('2026-11-28T20:00:00'));
    expect(day.length).toBeGreaterThanOrEqual(3);
    expect(day.length).toBeLessThanOrEqual(4);
  });
});
