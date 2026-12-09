import { describe, expect, it } from 'vitest';
import { TOKENS } from './tokens';

describe('token art', () => {
  it('every token is 16×16, in its own colours', () => {
    for (const [key, t] of Object.entries(TOKENS)) {
      expect(t.grid.length, key).toBe(16);
      t.grid.forEach((row, y) => {
        expect(row.length, `${key} row ${y}`).toBe(16);
        for (const ch of row) if (ch !== '.') expect(t.colors, `${key} row ${y} '${ch}'`).toHaveProperty(ch);
      });
    }
  });
});
