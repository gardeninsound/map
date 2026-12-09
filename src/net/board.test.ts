import { describe, expect, it } from 'vitest';
import { boardHere, boardUrl, toCall, whenLabel, type Notice } from './board';

const n = (id: string, starts: string, ends: string): Notice => ({ id, title: id, body: '', where: null, starts, ends });
// Monday Dec 7 2026, 10am in Seattle (18:00 UTC)
const now = Date.parse('2026-12-07T18:00:00Z');

describe('the board, from the site', () => {
  it('reads the relay, or ?board=', () => {
    expect(boardUrl('')).toBe('https://relay.gardeninsound.website/board/bearisland');
    expect(boardUrl('?relay=ws://127.0.0.1:8790')).toBe('http://127.0.0.1:8790/board/bearisland');
    expect(boardUrl('?board=/__board')).toBe('/__board');
  });

  it('never from a scripted browser, unless ?board=', () => {
    expect(boardHere('', false)).toBe(true);
    expect(boardHere('', true)).toBe(false);
    expect(boardHere('?board=/x', true)).toBe(true);
  });

  it('says when, in Seattle time', () => {
    expect(whenLabel(n('a', '2026-12-07T17:00:00Z', '2026-12-07T23:00:00Z'), now)).toBe('until 3pm');
    expect(whenLabel(n('b', '2026-12-07T17:00:00Z', '2026-12-08T03:30:00Z'), now)).toBe('until 7:30pm');
    expect(whenLabel(n('c', '2026-12-01T08:00:00Z', '2026-12-12T08:00:00Z'), now)).toBe('until Sat');
    expect(whenLabel(n('d', '2026-12-08T18:00:00Z', '2026-12-08T20:00:00Z'), now)).toBe('tomorrow 10am');
    expect(whenLabel(n('e', '2026-12-19T08:00:00Z', '2026-12-21T08:00:00Z'), now)).toBe('Sat Dec 19 – Sun Dec 20');
    expect(whenLabel(n('f', '2026-12-10T08:00:00Z', '2026-12-11T08:00:00Z'), now)).toBe('Thu');
  });

  it('the crier calls what is on now, each once', () => {
    const list = [n('on', '2026-12-01T00:00:00Z', '2026-12-31T00:00:00Z'), n('soon', '2026-12-20T00:00:00Z', '2026-12-21T00:00:00Z')];
    expect(toCall(list, [], now)?.id).toBe('on');
    expect(toCall(list, ['on'], now)).toBeNull();
  });
});
