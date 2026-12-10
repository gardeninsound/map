import { useEffect, useRef } from 'react';
import { buttonLabel, input, type CityGame } from '../city';
import { EMOTES } from '../content/emotes';
import { emoteIndex, FAN, FAN_CENTER, fanDir, fanEmote, fanPoint, type FanDir, type Key } from '../game/sayFan';
import type { Visitors } from '../game/plugins/visitors';
import { sounds } from './sounds';

const KEYS: Record<string, Key> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
/** how long after the first arrow a second one still counts, for a diagonal */
const CHORD_MS = 90;

interface Props {
  game: CityGame;
  visitors: Visitors;
  touch: boolean;
  onClose(): void;
}

/**
 * The SAY fan (`?fan`): the emotes in a ring around your rabbit (layout in `game/sayFan.ts`).
 * A direction says the one that way (two at once for a diagonal), {A} the ♥ on the rabbit, {B} or Q puts it away;
 * or tap one. The rabbit stands still while it's open on a keyboard; the ring follows it on touch.
 */
export function SayFan({ game, visitors, touch, onClose }: Props) {
  const ring = useRef<HTMLDivElement>(null);
  const done = useRef(onClose);
  done.current = onClose;

  const say = (i: number) => {
    if (i >= 0 && visitors.emote(i)) sounds.pop();
    done.current();
  };

  // follow the rabbit (and the camera) every frame
  useEffect(() => {
    let f = 0;
    const place = () => {
      const feet = game.screenPoint(game.player.pos);
      const el = ring.current;
      if (el) el.style.transform = `translate(${Math.round(feet.x)}px, ${Math.round(feet.y - 8 * game.scale)}px)`;
      f = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(f);
  }, [game]);

  // arrows and WASD pick a direction instead of walking; {A} says the ♥
  useEffect(() => {
    for (const d of ['up', 'down', 'left', 'right'] as const) input.hold(d, false);
    const held = new Set<Key>();
    let t = 0;
    const onKey = (e: KeyboardEvent) => {
      const k = KEYS[e.code];
      if (!k || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      e.preventDefault();
      e.stopImmediatePropagation(); // before the city's keyboard sees it: no walking
      if (e.repeat) return;
      held.add(k);
      clearTimeout(t);
      t = window.setTimeout(() => {
        const dir: FanDir | null = fanDir(held);
        held.clear();
        if (dir) say(fanEmote(dir));
      }, CHORD_MS);
    };
    window.addEventListener('keydown', onKey, { capture: true });
    const off = input.on((b) => {
      if (b === 'a') {
        input.consume('a');
        say(emoteIndex(FAN_CENTER));
      }
    });
    return () => {
      clearTimeout(t);
      window.removeEventListener('keydown', onKey, { capture: true });
      off();
    };
    // say() only reads refs and visitors
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visitors]);

  const center = EMOTES[emoteIndex(FAN_CENTER)];
  return (
    <div className="say-fan" ref={ring} role="group" aria-label="Say something">
      {FAN.map((s) => {
        const i = emoteIndex(s.label);
        const e = EMOTES[i];
        if (!e) return null;
        const p = fanPoint(s, { x: 0, y: 0 }, game.scale);
        return (
          <button
            key={s.dir}
            className={`say-fan-bubble is-${s.dir}`}
            style={{ left: p.x, top: p.y, ['--ax' as string]: `${(p.anchor - 1) * 50}%` }}
            aria-label={e.label}
            onClick={() => say(i)}
          >
            {!touch && <kbd>{s.arrow}</kbd>}
            {e.text}
          </button>
        );
      })}
      {center && (
        <button className="say-fan-bubble is-center" aria-label={center.label} onClick={() => say(emoteIndex(FAN_CENTER))}>
          {center.text}
          {!touch && <kbd>{buttonLabel('a')}</kbd>}
        </button>
      )}
    </div>
  );
}
