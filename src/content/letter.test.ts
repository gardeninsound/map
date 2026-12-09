import { describe, expect, it } from 'vitest';
import { CONSENT, CONSENT_NOW } from './letter';

describe('newsletter consent wording', () => {
  it('versions run 1, 2, 3… and the newest is shown', () => {
    expect(CONSENT.map((c) => c.version)).toEqual(CONSENT.map((_, i) => i + 1));
    expect(CONSENT_NOW).toBe(CONSENT[CONSENT.length - 1]);
  });

  it('a wording people already agreed to never changes (reword it as a new version)', () => {
    expect(CONSENT[0].text).toBe('Tell me when the next weird thing happens on the island. (An occasional email from Mike and Jim. Leave any time.)');
  });
});
