import { describe, expect, it } from 'vitest';
import { EMOTES, REPLIES } from '../content/emotes';
import { offerReply, REPLY_RANGE, REPLY_TIME, replyFor } from './quickReply';

const ix = (label: string) => EMOTES.findIndex((e) => e.label === label);

describe('quick replies', () => {
  it('names real emotes both ways', () => {
    for (const [said, back] of Object.entries(REPLIES)) {
      expect(ix(said), said).toBeGreaterThanOrEqual(0);
      expect(ix(back), back).toBeGreaterThanOrEqual(0);
    }
  });

  it('answers in kind', () => {
    expect(replyFor(ix('Hi!'))).toBe(ix('Hi!'));
    expect(replyFor(ix('Nice scarf'))).toBe(ix('Heart'));
    expect(replyFor(ix('Surprised'))).toBeNull(); // "!" has no answer
    expect(replyFor(99)).toBeNull();
  });

  it('offers one for a while, to rabbits close by', () => {
    const o = offerReply({ from: 'x', emote: ix('Hi!'), dist: 3 }, 10, null);
    expect(o).toEqual({ from: 'x', emote: ix('Hi!'), until: 10 + REPLY_TIME });
    expect(offerReply({ from: 'x', emote: ix('Hi!'), dist: REPLY_RANGE + 1 }, 10, null)).toBeNull();
  });

  it("doesn't answer an answer", () => {
    // you said HI!, they said HI! back: no chip to say HI! again
    expect(offerReply({ from: 'x', emote: ix('Hi!'), dist: 2 }, 12, { emote: ix('Hi!'), at: 10 })).toBeNull();
    // a while later, it's a fresh hello
    expect(offerReply({ from: 'x', emote: ix('Hi!'), dist: 2 }, 10 + REPLY_TIME + 1, { emote: ix('Hi!'), at: 10 })).not.toBeNull();
    // something else still gets its answer
    expect(offerReply({ from: 'x', emote: ix('Nice scarf'), dist: 2 }, 12, { emote: ix('Hi!'), at: 10 })).not.toBeNull();
  });
});
