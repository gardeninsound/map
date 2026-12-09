import { describe, expect, it } from 'vitest';
import { checkJoin } from './letter';
import { check } from './issue';

describe('the newsletter list', () => {
  it('joining from the title screen takes an email and the words it showed', () => {
    expect(checkJoin({ email: ' Sam@Example.com ', consent: 1 })).toEqual({ ok: true, email: 'sam@example.com', consent: 1 });
    expect(checkJoin({ email: '', consent: 1 })).toMatchObject({ ok: false, error: /email first/ });
    expect(checkJoin({ email: 'nope', consent: 1 })).toMatchObject({ ok: false });
    expect(checkJoin({ email: 'a@b.co\nBcc: x@y.z', consent: 1 })).toMatchObject({ ok: false });
    expect(checkJoin({ email: '=cmd@b.co', consent: 1 })).toMatchObject({ ok: false }); // not a formula in the CSV
    expect(checkJoin({ email: 'a@b.co' })).toMatchObject({ ok: false }); // no consent wording, no joining
    expect(checkJoin({ email: 'a@b.co', consent: '1' })).toMatchObject({ ok: false });
  });

  it('in the idea box, the box counts only with an email', () => {
    expect(check({ text: 'A bench by the seal', email: 'sam@example.com', letter: 1 })).toMatchObject({ ok: true, letter: 1 });
    expect(check({ text: 'A bench by the seal', letter: 1 })).toMatchObject({ ok: true, letter: null });
    expect(check({ text: 'A bench by the seal', email: 'sam@example.com' })).toMatchObject({ ok: true, letter: null });
  });
});
