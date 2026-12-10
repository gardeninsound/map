import { describe, expect, it } from 'vitest';
import { fitFov } from './pixelScene';

const across = (fov: number, aspect: number) => (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * aspect) * 180) / Math.PI;

describe('fitFov (the rides on a phone held upright)', () => {
  it('leaves a square or wide screen alone', () => {
    expect(fitFov(70, 1, 100)).toBe(70);
    expect(fitFov(70, 16 / 9, 100)).toBe(70);
  });
  it('on a taller screen, sees as far side to side as a square one', () => {
    const fov = fitFov(70, 0.8, 120);
    expect(across(fov, 0.8)).toBeCloseTo(70, 5);
  });
  it('never widens past the cap, and never narrows', () => {
    expect(fitFov(72, 390 / 844, 100)).toBe(100);
    expect(fitFov(110, 0.5, 100)).toBe(110);
  });
});
