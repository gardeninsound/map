import { describe, expect, it } from 'vitest';
import type { Hunt } from '../content/hunts';
import { finishedAt, monthYear, shelf } from './burrow';

const hunt = (id: string, more: Partial<Hunt> = {}): Hunt => ({
  id,
  title: id,
  ready: false,
  start: '',
  finds: [
    { id: 'a', thing: 'a', token: 'cone', place: { landmark: 'x' }, found: [], hint: 'b' },
    { id: 'b', thing: 'b', token: 'key', place: { landmark: 'y' }, found: [] },
  ],
  done: [],
  medal: 'M',
  badge: 'medal',
  ...more,
});
const t = Date.parse('2026-12-10T12:00:00Z');

describe('the burrow', () => {
  it('a hunt is finished when every find is in the pocket, at the last one found', () => {
    expect(finishedAt(hunt('h'), { 'h:a': '2026-12-02T00:00:00Z' })).toBeNull();
    expect(finishedAt(hunt('h'), { 'h:b': '2026-12-05T00:00:00Z', 'h:a': '2026-12-02T00:00:00Z' })).toBe('2026-12-05T00:00:00Z');
  });

  it('shows earned badges, the hunt on now, and ready hunts you missed; never one not out yet', () => {
    const hunts = [
      hunt('done', { ready: false }),
      hunt('now'),
      hunt('missed', { ready: true, starts: '2026-10-01', ends: '2026-11-01' }),
      hunt('later', { ready: true, starts: '2027-03-01' }),
      hunt('secret'),
    ];
    const pocket = { 'done:a': '2026-11-01T00:00:00Z', 'done:b': '2026-11-02T00:00:00Z', 'now:a': '2026-12-09T00:00:00Z' };
    expect(shelf(hunts, pocket, t, 'now').map((b) => [b.hunt.id, b.state, b.at])).toEqual([
      ['done', 'earned', '2026-11-02T00:00:00Z'],
      ['now', 'on', null],
      ['missed', 'missed', null],
    ]);
    expect(shelf(hunts, {}, t, null)).toHaveLength(1);
  });

  it('dates a badge by month', () => {
    expect(monthYear('2026-12-05T12:00:00Z')).toBe('DEC 2026');
  });
});
