import { describe, expect, it } from 'vitest';
import { EMOTES } from '../content/emotes';
import { emoteIndex, FAN, FAN_CENTER, fanDir, fanEmote, fanPoint } from './sayFan';

describe('the SAY fan', () => {
  it('names real emotes, each once', () => {
    const labels = [FAN_CENTER, ...FAN.map((s) => s.label)];
    for (const l of labels) expect(emoteIndex(l), l).toBeGreaterThanOrEqual(0);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it('holds every emote that existed when it was made', () => {
    const labels = new Set([FAN_CENTER, ...FAN.map((s) => s.label)]);
    expect(EMOTES.slice(0, 9).every((e) => labels.has(e.label))).toBe(true);
  });

  it('turns held keys into one of eight directions', () => {
    expect(fanDir(['up'])).toBe('up');
    expect(fanDir(['up', 'right'])).toBe('up-right');
    expect(fanDir(['down', 'left'])).toBe('down-left');
    expect(fanDir(['left', 'right'])).toBeNull();
    expect(fanDir(['left', 'right', 'down'])).toBe('down');
    expect(fanDir([])).toBeNull();
  });

  it('says the emote in that direction', () => {
    expect(EMOTES[fanEmote('up')]!.text).toBe('HI!');
    expect(EMOTES[fanEmote('down')]!.text).toBe('BYE!');
  });

  it('lays the ring out around the rabbit', () => {
    const c = { x: 200, y: 200 };
    const up = fanPoint(FAN[0]!, c, 3);
    const right = fanPoint(FAN[2]!, c, 3);
    const left = fanPoint(FAN[6]!, c, 3);
    expect(up.x).toBe(200);
    expect(up.y).toBeLessThan(200);
    expect(right.x).toBeGreaterThan(200);
    expect(right.y).toBe(200);
    // the side bubbles grow outward from their inner edge
    expect([up.anchor, right.anchor, left.anchor]).toEqual([0, 1, -1]);
    // a bigger zoom, a bigger ring
    expect(fanPoint(FAN[0]!, c, 4).y).toBeLessThan(up.y);
  });
});
