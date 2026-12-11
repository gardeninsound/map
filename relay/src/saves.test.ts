import { describe, expect, it } from 'vitest';
import { cleanLook, cleanPocket, CODE, makeCode, mergePockets, newerLook, POCKET_LIMIT, readCode } from './saves';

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

  it('reads a look leniently: a small whole number and a date', () => {
    expect(cleanLook({ code: 273, at: '2026-12-11T09:00:00Z' })).toEqual({ code: 273, at: '2026-12-11T09:00:00Z' });
    expect(cleanLook({ code: 1.5, at: '2026-12-11' })).toBeNull();
    expect(cleanLook({ code: -1, at: '2026-12-11' })).toBeNull();
    expect(cleanLook({ code: 3, at: 'soon' })).toBeNull();
    expect(cleanLook(undefined)).toBeNull();
  });

  it('keeps the look picked last', () => {
    const old = { code: 1, at: '2026-12-01T00:00:00Z' }, fresh = { code: 2, at: '2026-12-11T00:00:00Z' };
    expect(newerLook(old, fresh)).toBe(fresh);
    expect(newerLook(fresh, old)).toBe(fresh);
    expect(newerLook(null, old)).toBe(old);
    expect(newerLook(old, null)).toBe(old);
    expect(newerLook(null, null)).toBeNull();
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
