import { describe, expect, it } from 'vitest';
import { LANDMARK_COLOR, mapLandmarks } from './mapLandmarks';

const lm = (name: string, x: number, sprite = 'x') => ({ name, sprite, x, y: 0, w: 2, h: 2 });

describe('landmarks on the map', () => {
  it('the Junction block faces become one place; names lose their parenthetical; nameless ones stay secret', () => {
    expect(mapLandmarks([lm('A', 0, 'storefronts'), lm('B', 4, 'storefronts'), lm('Admiral Theatre (1942)', 10), lm('', 20)])).toEqual([
      { name: 'The Junction shops', x: 3, y: 1, color: LANDMARK_COLOR },
      { name: 'Admiral Theatre', x: 11, y: 1, color: LANDMARK_COLOR },
    ]);
  });
});
