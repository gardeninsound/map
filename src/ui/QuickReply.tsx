import { useEffect, useRef } from 'react';
import { buttonLabel, type CityGame } from '../city';
import { EMOTES } from '../content/emotes';
import type { ReplyOffer } from '../game/quickReply';
import { rabbitName } from '../game/visitors';

interface Props {
  game: CityGame;
  offer: ReplyOffer;
  touch: boolean;
  /** {A} says it too, unless something else nearby is waiting for {A} */
  withA: boolean;
  onSay(): void;
}

/**
 * Quick replies (`?fan`): a rabbit close by said something; this chip under your rabbit's feet offers the
 * answer (rules in `game/quickReply.ts`) for a few seconds. Tap it, or {A} when nothing else wants {A}.
 */
export function QuickReply({ game, offer, touch, withA, onSay }: Props) {
  const chip = useRef<HTMLButtonElement>(null);

  // follow the rabbit (and the camera) every frame
  useEffect(() => {
    let f = 0;
    const place = () => {
      const feet = game.screenPoint(game.player.pos);
      const el = chip.current;
      if (el) el.style.transform = `translate(-50%, 0) translate(${Math.round(feet.x)}px, ${Math.round(feet.y + 3 * game.scale)}px)`;
      f = requestAnimationFrame(place);
    };
    place();
    return () => cancelAnimationFrame(f);
  }, [game]);

  const e = EMOTES[offer.emote];
  if (!e) return null;
  return (
    <button
      ref={chip}
      className="quick-reply"
      aria-label={`Say ${e.label} back to ${rabbitName(offer.from)}`}
      onClick={onSay}
    >
      <span className="quick-reply-back" aria-hidden="true">↩</span>
      <span className={e.icon === 'heart' ? 'is-heart' : undefined}>{e.text}</span>
      {withA && !touch && <kbd>{buttonLabel('a')}</kbd>}
    </button>
  );
}
