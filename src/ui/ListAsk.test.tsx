// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LETTER } from '../content/letter';
import { askMoment, listMemory } from '../net/listAsk';
import { ListAsk } from './ListAsk';

vi.mock('./sounds', () => ({ sounds: new Proxy({}, { get: () => () => {} }) }));

describe('the card asking you to join the list', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('waits for the map to be clear after a hunt, then asks; JOIN opens the form', () => {
    const onJoin = vi.fn();
    const { rerender } = render(<ListAsk clear={false} onJoin={onJoin} />);
    act(() => askMoment('hunt'));
    act(() => void vi.advanceTimersByTime(5000));
    expect(screen.queryByText(LETTER.ask.hunt)).toBeNull(); // the dialog is still up
    rerender(<ListAsk clear onJoin={onJoin} />);
    act(() => void vi.advanceTimersByTime(1000));
    expect(screen.getByText(LETTER.ask.hunt)).toBeTruthy();
    expect(listMemory().asked).toBeTruthy();
    fireEvent.click(screen.getByText(LETTER.askYes));
    expect(onJoin).toHaveBeenCalled();
    expect(screen.queryByText(LETTER.ask.hunt)).toBeNull();
  });

  it('NOT NOW puts it away and counts', () => {
    render(<ListAsk clear onJoin={() => {}} />);
    act(() => askMoment('badge'));
    act(() => void vi.advanceTimersByTime(10_000));
    fireEvent.click(screen.getByText(LETTER.askNo));
    expect(screen.queryByText(LETTER.ask.badge)).toBeNull();
    expect(listMemory().nos).toBe(1);
  });

  it('never asks someone already on the list', () => {
    localStorage.setItem('bearisland-list', JSON.stringify({ joined: '2026-12-01T00:00:00Z' }));
    render(<ListAsk clear onJoin={() => {}} />);
    act(() => askMoment('hunt'));
    act(() => void vi.advanceTimersByTime(10_000));
    expect(screen.queryByText(LETTER.ask.hunt)).toBeNull();
  });
});
