import { describe, expect, it } from 'vitest';
import { cleanPocket, CODE, makeCode, mergePockets, POCKET_LIMIT, readCode } from './saves';

describe('save my rabbit', () => {
  it('reads a pocket leniently, leaving out anything odd', () => {
    expect(cleanPocket({ 'spine:record': '2026-12-10T00:00:00Z', 'badge:fairy-ring': '2026-12-11T00:00:00Z', 'no colon': 'x', 'a:b': 5, 'c:d': 'not a date' })).toEqual({
      'spine:record': '2026-12-10T00:00:00Z',
      'badge:fairy-ring': '2026-12-11T00:00:00Z',
    });
    expect(cleanPocket(null)).toEqual({});
    expect(cleanPocket(['x'])).toEqual({});
    const big = Object.fromEntries(Array.from({ length: POCKET_LIMIT + 5 }, (_, i) => [`h:f${i}`, '2026-12-10T00:00:00Z']));
    expect(Object.keys(cleanPocket(big)).length).toBe(POCKET_LIMIT);
  });

  it('merges two pockets: everything in either, at its first finding', () => {
    expect(mergePockets({ 'a:x': '2026-12-02', 'a:y': '2026-12-01' }, { 'a:x': '2026-12-01', 'b:z': '2026-12-03' })).toEqual({ 'a:x': '2026-12-01', 'a:y': '2026-12-01', 'b:z': '2026-12-03' });
  });

  it('makes codes like FERN-ALKI-4821', () => {
    expect(makeCode(() => 0)).toBe('FERN-ALKI-0000');
    expect(makeCode(() => 0.9999)).toMatch(CODE);
    for (let i = 0; i < 50; i++) expect(makeCode(Math.random)).toMatch(CODE);
  });

  it('reads a typed code in any case, with spaces or dashes', () => {
    expect(readCode('fern alki 4821')).toBe('FERN-ALKI-4821');
    expect(readCode('  Fern--Alki-4821 ')).toBe('FERN-ALKI-4821');
    expect(readCode('fern-alki')).toBeNull();
    expect(readCode('')).toBeNull();
  });
});
