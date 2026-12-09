import { describe, expect, it } from 'vitest';
import { hitsRabbit } from './RabbitCorner';

describe('hitsRabbit', () => {
  const feet = { x: 100, y: 200 };
  it('is a tap on the rabbit standing on its feet, at any zoom', () => {
    expect(hitsRabbit({ x: 100, y: 190 }, feet, 1)).toBe(true);
    expect(hitsRabbit({ x: 100, y: 160 }, feet, 3)).toBe(true); // its head, zoomed in
    expect(hitsRabbit({ x: 100, y: 160 }, feet, 1)).toBe(false); // above it
    expect(hitsRabbit({ x: 125, y: 195 }, feet, 2)).toBe(false); // beside it
    expect(hitsRabbit({ x: 100, y: 230 }, feet, 3)).toBe(false); // below its feet
  });
});
