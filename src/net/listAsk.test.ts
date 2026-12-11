// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ASK_EVERY, askMoment, askedList, joinedList, listMemory, NOS, onAskMoment, saidNotNow, shouldAsk } from './listAsk';

describe('asking to join the list', () => {
  const now = Date.parse('2026-12-11T12:00:00Z');
  const ago = (ms: number) => new Date(now - ms).toISOString();

  it('asks someone never asked', () => expect(shouldAsk({}, now)).toBe(true));
  it('never asks once they joined', () => expect(shouldAsk({ joined: ago(1e10) }, now)).toBe(false));
  it('waits between asks', () => {
    expect(shouldAsk({ asked: ago(ASK_EVERY - 1000) }, now)).toBe(false);
    expect(shouldAsk({ asked: ago(ASK_EVERY) }, now)).toBe(true);
  });
  it(`stops after ${NOS} not-nows`, () => {
    expect(shouldAsk({ nos: NOS - 1 }, now)).toBe(true);
    expect(shouldAsk({ nos: NOS }, now)).toBe(false);
  });

  describe('in this browser', () => {
    beforeEach(() => localStorage.clear());
    it('remembers the answers, and only calls the card when it should ask', () => {
      const heard = vi.fn();
      const off = onAskMoment(heard);
      askMoment('hunt');
      expect(heard).toHaveBeenCalledWith('hunt');
      askedList();
      askMoment('badge');
      expect(heard).toHaveBeenCalledTimes(1);
      saidNotNow();
      saidNotNow();
      expect(listMemory().nos).toBe(2);
      joinedList();
      askMoment('badge', Date.now() + 10 * ASK_EVERY);
      expect(heard).toHaveBeenCalledTimes(1);
      off();
    });
  });
});
