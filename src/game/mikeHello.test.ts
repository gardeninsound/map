import { describe, expect, it } from 'vitest';
import { welcome } from '../content/locations';
import { tinyCovers } from './tinyFont';
import { greet, HELLO_TIME, LEAVE_TIME, mikeHelloTick, mikeShown, mikeTalking, newMikeHello } from './mikeHello';

describe("Mike's hello", () => {
  it('says a line the bubble font can draw', () => {
    expect(tinyCovers(welcome)).toBe(true);
  });

  it('is away until he greets you', () => {
    const s = newMikeHello();
    mikeHelloTick(s, 10);
    expect(s.phase).toBe('away');
    expect(mikeShown(s)).toBe(false);
  });

  it('talks, blinks out, then is gone', () => {
    const s = newMikeHello();
    greet(s, { x: 3, y: 4 });
    expect(s.pos).toEqual({ x: 3, y: 4 });
    expect(mikeTalking(s)).toBe(true);
    mikeHelloTick(s, HELLO_TIME - 0.1);
    expect(mikeTalking(s)).toBe(true);
    mikeHelloTick(s, 0.2);
    expect(s.phase).toBe('leaving');
    expect(mikeTalking(s)).toBe(false);
    const seen = new Set<boolean>();
    for (let t = 0; t < LEAVE_TIME - 0.05; t += 0.02) {
      seen.add(mikeShown(s));
      mikeHelloTick(s, 0.02);
    }
    expect(seen).toEqual(new Set([true, false])); // blinking
    mikeHelloTick(s, 0.1);
    expect(s.phase).toBe('away');
    expect(mikeShown(s)).toBe(false);
  });
});
