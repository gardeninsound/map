import { describe, expect, it } from 'vitest';
import { END_HOLD_MS, SPEEDS, START_SPEED, holdMs, indexAt, positionOf, step, yearMarks } from './boxLapse';

describe('the Power Box time-lapse', () => {
  it('steps wrap around both ends', () => {
    expect(step(0, 5, 1)).toBe(1);
    expect(step(4, 5, 1)).toBe(0);
    expect(step(0, 5, -1)).toBe(4);
  });

  it('a point on the timeline picks the nearest version, clamped to the ends', () => {
    expect(indexAt(0, 25)).toBe(0);
    expect(indexAt(1, 25)).toBe(24);
    expect(indexAt(0.5, 25)).toBe(12);
    expect(indexAt(-0.3, 25)).toBe(0);
    expect(indexAt(1.4, 25)).toBe(24);
    for (let i = 0; i < 25; i++) expect(indexAt(positionOf(i, 25), 25)).toBe(i);
  });

  it('plays at the chosen speed and rests on the last version', () => {
    expect(holdMs(0, 25, 8)).toBe(125);
    expect(holdMs(24, 25, 8)).toBe(END_HOLD_MS);
    expect(SPEEDS[START_SPEED]).toBeDefined();
    expect(SPEEDS.map((s) => s.fps)).toEqual([...SPEEDS.map((s) => s.fps)].sort((a, b) => a - b));
  });

  it('labels the first version of each year', () => {
    expect(yearMarks(['2023-10-03', '2023-12-14', '2024-01-24', '2024-05-28', '2026-05-01'])).toEqual([
      { index: 0, label: '2023' },
      { index: 2, label: '2024' },
      { index: 4, label: '2026' },
    ]);
  });
});
