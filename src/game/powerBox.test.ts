import { describe, expect, it } from 'vitest';
import { FACE_SECONDS, faceAt } from './powerBox';

describe('the little Power Box on the map', () => {
  it('pastes up each version in turn, then starts over', () => {
    expect(faceAt(0, 25, false)).toBe(0);
    expect(faceAt(FACE_SECONDS * 1.5, 25, false)).toBe(1);
    expect(faceAt(FACE_SECONDS * 24.9, 25, false)).toBe(24);
    expect(faceAt(FACE_SECONDS * 25, 25, false)).toBe(0);
  });

  it('stays on the newest with motion turned down', () => {
    expect(faceAt(123, 25, true)).toBe(24);
  });

  it('copes with no versions', () => {
    expect(faceAt(5, 0, false)).toBe(0);
  });
});
