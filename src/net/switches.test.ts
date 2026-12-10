import { describe, expect, it } from 'vitest';
import { HUNTS, type Hunt } from '../content/hunts';
import { huntOn } from '../game/hunt';
import { shelf } from '../game/burrow';
import { huntsWithSwitches, KNOWN_SWITCHES } from './switches';
import { SAVE_SWITCH } from './saves';

const hunt: Hunt = { ...HUNTS[0]!, id: 'spine', ready: false, starts: undefined, ends: undefined };
const t = Date.parse('2027-01-15T12:00:00Z');
const sw = (on: boolean, starts: string | null = null, ends: string | null = null) => [{ key: 'hunt:spine', on, starts, ends }];

describe('switches and hunts', () => {
  it('no switch: the hunt as written', () => {
    expect(huntOn(huntsWithSwitches([hunt], []), t)).toBeNull();
    expect(huntOn(huntsWithSwitches([{ ...hunt, ready: true }], []), t)?.id).toBe('spine');
  });

  it('a switch turns it on, with its dates (the pocket counts down to the end), or off', () => {
    const on = huntOn(huntsWithSwitches([hunt], sw(true, '2027-01-10T00:00:00Z', '2027-02-01T00:00:00Z')), t);
    expect(on).toMatchObject({ id: 'spine', ends: '2027-02-01T00:00:00Z' });
    expect(huntOn(huntsWithSwitches([hunt], sw(true, '2027-01-20T00:00:00Z')), t)).toBeNull();
    expect(huntOn(huntsWithSwitches([{ ...hunt, ready: true }], sw(false)), t)).toBeNull();
  });

  it('a hunt launched by its switch shows as missed on the burrow shelf once it is over', () => {
    const over = Date.parse('2027-03-01T00:00:00Z');
    const hunts = huntsWithSwitches([hunt], sw(true, '2027-01-10T00:00:00Z', '2027-02-01T00:00:00Z'));
    expect(shelf(hunts, {}, over, null).map((b) => b.state)).toEqual(['missed']);
    expect(shelf([hunt], {}, over, null)).toEqual([]); // as written it was never out
  });

  it('?on= and ?off= beat the switch', () => {
    expect(huntOn(huntsWithSwitches([hunt], sw(false), '?on=hunt:spine'), t)?.id).toBe('spine');
    expect(huntOn(huntsWithSwitches([hunt], sw(true), '?off=hunt:spine'), t)).toBeNull();
  });

  it('/admin/ offers a switch for every hunt, saying what its code does', () => {
    expect(KNOWN_SWITCHES.map((k) => k.key)).toEqual([...HUNTS.map((h) => `hunt:${h.id}`), SAVE_SWITCH]);
    for (const k of KNOWN_SWITCHES) expect(k.label && k.byDefault).toBeTruthy();
  });
});
