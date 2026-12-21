// @vitest-environment jsdom
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import { DEFAULT_LOOK } from '../game/look';
import type { Visitors } from '../game/plugins/visitors';
import { earn } from '../game/badges';
import { hitsRabbit, RabbitCorner, type CornerPanel } from './RabbitCorner';

// jsdom has no canvas: your rabbit's picture is a stand-in, and sounds stay quiet
vi.mock('../game/look', async (orig) => ({
  ...(await orig<typeof import('../game/look')>()),
  dress: () => ({ down: [{ toDataURL: () => 'data:,' }] }),
}));
vi.mock('../city', async (orig) => ({ ...(await orig<typeof import('../city')>()), buildRabbit: () => ({}) }));
vi.mock('../game/tokens', async (orig) => ({ ...(await orig<typeof import('../game/tokens')>()), tokenUrl: () => 'data:,' }));
vi.mock('./sounds', () => ({ sounds: new Proxy({}, { get: () => () => {} }) }));

afterEach(cleanup);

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

/** other rabbits, made up: two on the island, one of them inside a scene */
function fakeVisitors() {
  return {
    myName: 'Teal Alki',
    hidden: false,
    watching: 0,
    emote: vi.fn(() => true),
    list: () => [
      { id: 'a', name: 'Pink Admiral', color: '#f0f', street: 'California Ave SW', away: false },
      { id: 'b', name: 'Gold Delridge', color: '#fc0', street: null, away: true },
    ],
  };
}

/** the corner as App holds it: one panel open at a time */
function Corner({ visitors, touch = false, onGoTo = () => {} }: { visitors: ReturnType<typeof fakeVisitors> | null; touch?: boolean; onGoTo?(id: string): void }) {
  const [panel, setPanel] = useState<CornerPanel>(null);
  const [look, setLook] = useState(DEFAULT_LOOK);
  return (
    <RabbitCorner
      touch={touch}
      visitors={visitors as unknown as Visitors | null}
      others={visitors ? visitors.list().length : 0}
      look={look}
      onLook={setLook}
      panel={panel}
      onPanel={setPanel}
      free
      onGoTo={onGoTo}
      hunt={null}
      hunts={[]}
    />
  );
}

describe('the rabbit corner', () => {
  it('LOOK opens the picker, and a second press puts it away', () => {
    render(<Corner visitors={null} />);
    fireEvent.click(screen.getByLabelText('Change how your rabbit looks'));
    expect(screen.getByRole('group', { name: 'How your rabbit looks' })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Change how your rabbit looks'));
    expect(screen.queryByRole('group', { name: 'How your rabbit looks' })).toBeNull();
  });

  it('SAY (or Q) opens the fan round your rabbit, which App draws; a second press puts it away', () => {
    render(<Corner visitors={fakeVisitors()} />);
    const say = screen.getByLabelText('Say something to other rabbits');
    expect(say.textContent).toBe('Q♥ SAY');
    fireEvent.click(say);
    expect(say.getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(say);
    expect(say.getAttribute('aria-pressed')).toBe('false');
  });

  it('on a touch screen SAY is the round ♥ by the A button, not in the corner', () => {
    const { container } = render(<Corner visitors={fakeVisitors()} touch />);
    expect(container.querySelector('.rabbit-corner')!.textContent).not.toContain('SAY');
    fireEvent.click(container.querySelector('.corner-say')!);
    expect(container.querySelector('.corner-say')!.getAttribute('aria-pressed')).toBe('true');
  });

  it('the other rabbits: who and where, a tap hops you to one, and they can be hidden', () => {
    const v = fakeVisitors();
    const onGoTo = vi.fn();
    render(<Corner visitors={v} onGoTo={onGoTo} />);
    fireEvent.click(screen.getByText('2 OTHER RABBITS HERE'));
    expect(screen.getByText('TEAL ALKI')).toBeTruthy();
    expect(screen.getByText('California Ave SW')).toBeTruthy();
    expect(screen.getByText('looking at something')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Go to Gold Delridge'));
    expect(onGoTo).toHaveBeenCalledWith('b');
    fireEvent.click(screen.getByText('HIDE OTHER RABBITS'));
    expect(v.hidden).toBe(true);
  });

  it('says so when someone is watching from above, and only then', () => {
    const v = fakeVisitors();
    const { rerender } = render(<Corner visitors={v} />);
    expect(screen.queryByText(/WATCHING/)).toBeNull();
    v.watching = 2;
    rerender(<Corner visitors={v} onGoTo={() => {}} />);
    expect(screen.getByText('2 WATCHING FROM ABOVE')).toBeTruthy();
  });

  it('walking alone: no SAY, no other rabbits, no pocket without a hunt', () => {
    const { container } = render(<Corner visitors={null} />);
    expect(screen.queryByLabelText('Say something to other rabbits')).toBeNull();
    expect(container.querySelector('.hud-visitors, .corner-pocket')).toBeNull();
  });

  it('BURROW shows the badges to earn, by kind, with a hint and progress', () => {
    const { container } = render(<Corner visitors={null} />);
    fireEvent.click(screen.getByLabelText('Your burrow: your badges'));
    expect(screen.getByRole('region', { name: 'PLACES' })).toBeTruthy();
    expect(screen.getByRole('region', { name: 'DOINGS' })).toBeTruthy();
    expect(screen.queryByRole('region', { name: 'HUNTS' })).toBeNull(); // no hunt out
    expect(screen.getByText(/Three voices call from the rocks off Alki\. 0\/3/)).toBeTruthy();
    expect(container.querySelectorAll('.burrow-shelf li.is-earned').length).toBe(0);
  });

  it('earning a badge pops up "New badge!", and clicking it opens the burrow', () => {
    render(<Corner visitors={null} />);
    act(() => earn('cat-person'));
    fireEvent.click(screen.getByRole('status'));
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByRole('group', { name: 'Your burrow' })).toBeTruthy();
    expect(screen.getByText(/FOUND/)).toBeTruthy();
  });

  it('save my rabbit: get a code, then bring another device\'s badges in by its code', async () => {
    const calls: { method: string; url: string; body: unknown }[] = [];
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      calls.push({ method: init.method!, url, body: JSON.parse(String(init.body)) });
      if (init.method === 'POST') return Response.json({ code: 'FERN-ALKI-4821', pocket: {} });
      if (url.endsWith('/NOPE-NOPE-0000')) return Response.json({ error: 'no rabbit saved under that code' }, { status: 404 });
      return Response.json({ pocket: { 'badge:finisher': '2026-12-01T00:00:00Z' } });
    });
    render(<Corner visitors={null} />);
    fireEvent.click(screen.getByLabelText('Your burrow: your badges'));
    fireEvent.click(screen.getByText('GET A SAVE CODE'));
    await screen.findByText('FERN-ALKI-4821');
    expect(calls[0]).toMatchObject({ method: 'POST', body: { look: null } });
    expect(localStorage.getItem('bearisland-save-code')).toBe('FERN-ALKI-4821');
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    cleanup();
    render(<Corner visitors={null} />);
    fireEvent.click(screen.getByLabelText('Your burrow: your badges'));
    fireEvent.click(screen.getByLabelText('Copy your save code'));
    expect(writeText).toHaveBeenCalledWith('FERN-ALKI-4821');
    await screen.findByText('COPIED!');

    fireEvent.click(screen.getByText('I HAVE A CODE'));
    const box = screen.getByPlaceholderText('FERN-ALKI-4821');
    fireEvent.change(box, { target: { value: 'not a code' } });
    fireEvent.click(screen.getByText('USE IT'));
    expect(screen.getByRole('alert').textContent).toMatch(/doesn't look like a save code/);

    fireEvent.change(box, { target: { value: 'nope nope 0000' } });
    fireEvent.click(screen.getByText('USE IT'));
    expect((await screen.findByRole('alert')).textContent).toMatch(/no rabbit saved/);

    fireEvent.change(box, { target: { value: 'moss alki 1234' } });
    fireEvent.click(screen.getByText('USE IT'));
    await screen.findByText('MOSS-ALKI-1234');
    expect(calls.at(-1)).toMatchObject({ method: 'PUT', url: expect.stringMatching(/\/MOSS-ALKI-1234$/) });
    // the other device's Finisher badge is on this shelf now
    expect(screen.getByText('FINISHER').closest('li')!.className).toBe('is-earned');
    vi.unstubAllGlobals();
  });
});
