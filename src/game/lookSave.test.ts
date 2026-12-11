// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { loadLook, lookCode, lookFromSave, lookStamp, pickLook, saveLook } from './look';

const crown = { fur: 3, scarf: 2, hat: 4 };
const beanie = { fur: 1, scarf: 0, hat: 1 };

describe('your look in a save', () => {
  beforeEach(() => localStorage.clear());

  it('a new device sends no look, so it takes the saved one', () => {
    expect(lookStamp()).toBeNull();
    expect(lookFromSave({ code: lookCode(crown), at: '2026-12-01T00:00:00Z' })).toEqual(crown);
    expect(loadLook()).toEqual(crown);
    expect(lookStamp()).toEqual({ code: lookCode(crown), at: '2026-12-01T00:00:00Z' });
  });

  it('a look picked before looks were saved still goes up, but any real pick beats it', () => {
    saveLook(beanie);
    expect(lookStamp()!.code).toBe(lookCode(beanie));
    expect(lookFromSave({ code: lookCode(crown), at: '2026-12-01T00:00:00Z' })).toEqual(crown);
  });

  it('the newest pick wins', () => {
    pickLook(beanie, '2026-12-10T00:00:00Z');
    expect(lookFromSave({ code: lookCode(crown), at: '2026-12-09T00:00:00Z' })).toBeNull();
    expect(loadLook()).toEqual(beanie);
    expect(lookFromSave({ code: lookCode(crown), at: '2026-12-11T00:00:00Z' })).toEqual(crown);
    expect(loadLook()).toEqual(crown);
  });

  it('keeps yours when the save has none, the same one, or one this site does not have', () => {
    pickLook(beanie, '2026-12-10T00:00:00Z');
    expect(lookFromSave(null)).toBeNull();
    expect(lookFromSave(undefined)).toBeNull();
    expect(lookFromSave({ code: lookCode(beanie), at: '2026-12-11T00:00:00Z' })).toBeNull();
    expect(lookFromSave({ code: 99 * 256, at: '2026-12-11T00:00:00Z' })).toBeNull();
    expect(loadLook()).toEqual(beanie);
  });
});
