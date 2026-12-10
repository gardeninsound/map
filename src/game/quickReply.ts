import { EMOTES, REPLIES } from '../content/emotes';

/**
 * Quick replies (`?fan`): a rabbit close by says something, and a chip under yours offers the answer
 * (`REPLIES` in content/emotes.ts) for a few seconds, one key or tap away. Pure; the Visitors plugin
 * keeps the offer, `ui/QuickReply.tsx` draws it.
 */

/** how long the chip stays, seconds */
export const REPLY_TIME = 5;
/** only rabbits this close (tiles) get an answer offered: about what's on screen around you */
export const REPLY_RANGE = 8;

export interface ReplyOffer {
  /** who said it */
  from: string;
  /** what to say back (an index in EMOTES) */
  emote: number;
  /** clock time it goes */
  until: number;
}

/** The answer to an emote (index in EMOTES), or null when it has none. */
export function replyFor(emote: number): number | null {
  const said = EMOTES[emote];
  const back = said && REPLIES[said.label];
  if (!back) return null;
  const i = EMOTES.findIndex((e) => e.label === back);
  return i >= 0 ? i : null;
}

/**
 * Someone said `emote`, `dist` tiles away, at clock time `now`. What do we offer, if anything?
 * Not when they're far off, not when the answer is what you just said yourself (they're answering
 * you: HI! back to your HI! needs no HI! back again), and never more than one at a time (the newest wins).
 */
export function offerReply(
  heard: { from: string; emote: number; dist: number },
  now: number,
  mine: { emote: number; at: number } | null,
): ReplyOffer | null {
  if (heard.dist > REPLY_RANGE) return null;
  const back = replyFor(heard.emote);
  if (back === null) return null;
  if (mine && mine.emote === back && now - mine.at < REPLY_TIME) return null;
  return { from: heard.from, emote: back, until: now + REPLY_TIME };
}
