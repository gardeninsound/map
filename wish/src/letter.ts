/**
 * The newsletter list, for now: "tell me when the next weird thing happens". People join in the idea box
 * (a box under the email) or on the title screen, and the address is kept here, privately, until there's
 * a newsletter (Substack, Buttondown…) to import it into. Pure, so it's unit-tested (letter.test.ts).
 *
 * Each address keeps a record of its consent: when, where (`source`) and which wording they saw (its
 * version; the words are in src/content/letter.ts). That record is what makes the import clean.
 */
import { consentOf, tidyEmail } from './issue';

export type Source = 'idea-box' | 'title';
export type Subscriber = { email: string; at: string; source: Source; consent: number };

export type Joined = { ok: true; email: string; consent: number } | { ok: false; error: string };

/** the title screen's form: an email and the version of the words it showed */
export function checkJoin(body: unknown): Joined {
  const b = (body ?? {}) as { email?: unknown; consent?: unknown };
  const email = tidyEmail(b.email);
  if (!email) return { ok: false, error: email === '' ? 'Write your email first.' : "That email doesn't look right." };
  const consent = consentOf(b.consent);
  if (!consent) return { ok: false, error: 'Something went wrong sending that.' };
  return { ok: true, email, consent };
}
