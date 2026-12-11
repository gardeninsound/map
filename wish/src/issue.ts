/**
 * Turns a visitor's idea into a GitHub issue. Pure, so it's unit-tested (issue.test.ts,
 * run by the site's `npm test`).
 *
 * The text is untrusted and the repo is public, so it's made harmless as Markdown: no
 * @mentions (they'd notify real people), no control characters, bounded length. It only
 * ever travels as data: an issue body, never a command.
 */

export const MIN_LENGTH = 5;
export const MAX_LENGTH = 1000;
/** the optional name ("Sam from Delridge") */
export const NAME_MAX = 60;
export const LABEL = 'suggestion';
/** a note left at an art spot ("Did you see it when it was up?"): its own label, so it's never taken for an idea */
export const NOTE_LABEL = 'note';
/** a spot's id, as in src/content/locations.ts */
const SPOT_ID = /^[a-z0-9-]{1,60}$/;
/** the optional "tell me when it's built" email: kept private by the Worker (waiting.ts), never in the issue */
export const EMAIL_MAX = 120;
const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;

/** an email as typed → tidied (trimmed, lowercase), '' for none, or null if it doesn't look right */
export function tidyEmail(v: unknown): string | null {
  const email = typeof v === 'string' ? v.trim().toLowerCase() : '';
  if (!email) return '';
  // no leading = + - (a spreadsheet would read the list's CSV as a formula)
  return email.length <= EMAIL_MAX && EMAIL.test(email) && !/^[=+\-]/.test(email) ? email : null;
}

/** which wording of the newsletter's consent someone agreed to (src/content/letter.ts): a version number, or null */
export const consentOf = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v >= 1 && v < 1000 ? v : null);

/** Strips control characters (keeping newlines), tidies blank lines, trims. */
export function clean(text: string): string {
  return text
    .replace(/\r\n?/g, '\n')
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** A zero-width space after every @ so GitHub doesn't turn it into a mention. */
export const noMentions = (s: string) => s.replace(/@/g, '@​');

/** the art spot a note was left at */
export type Spot = { id: string; name: string };

export type Checked =
  | { ok: true; text: string; street: string | null; name: string | null; email: string | null; letter: number | null; spot: Spot | null }
  | { ok: false; error: string };

/** An optional one-line field: cleaned, newlines folded to spaces, cut to `max`; empty → null. */
const line = (v: unknown, max: number) => (typeof v === 'string' ? clean(v).replace(/\s*\n\s*/g, ' ').slice(0, max).trim() || null : null);

export function check(body: unknown): Checked {
  const b = (body ?? {}) as { text?: unknown; street?: unknown; name?: unknown; email?: unknown; letter?: unknown; spot?: { id?: unknown; name?: unknown } };
  // a note at an art spot, or (no spot) an idea
  const spotName = line(b.spot?.name, 80);
  const spot = b.spot && typeof b.spot.id === 'string' && SPOT_ID.test(b.spot.id) && spotName ? { id: b.spot.id, name: spotName } : null;
  if (b.spot && !spot) return { ok: false, error: "We couldn't tell which spot this note is for." };
  if (typeof b.text !== 'string') return { ok: false, error: spot ? 'Write your note first.' : 'Write your idea first.' };
  const text = clean(b.text);
  if (text.length < MIN_LENGTH) return { ok: false, error: 'Tell us a little more.' };
  if (text.length > MAX_LENGTH) return { ok: false, error: `Keep it under ${MAX_LENGTH} characters.` };
  if (typeof b.name === 'string' && clean(b.name).length > NAME_MAX) return { ok: false, error: `Keep your name under ${NAME_MAX} characters.` };
  const email = tidyEmail(b.email);
  if (email === null) return { ok: false, error: "That email doesn't look right." };
  // the newsletter box: only with an email, and only the wording they saw (its version)
  return { ok: true, text, street: line(b.street, 80), name: line(b.name, NAME_MAX), email: email || null, letter: email ? consentOf(b.letter) : null, spot };
}

/**
 * Which preview of a pull request the idea came from ("pr-20"), or null for the live site.
 * Previews are served at https://<alias>-garden-preview.<account>.workers.dev (preview/).
 */
export function previewOf(origin: string | null): string | null {
  const m = /^https:\/\/([a-z0-9-]+?)-garden-preview\.[a-z0-9-]+\.workers\.dev$/.exec(origin ?? '');
  return m ? m[1] : null;
}

export function issueFor(text: string, street: string | null, name: string | null = null, preview: string | null = null) {
  const firstLine = text.split('\n')[0];
  const short = firstLine.length > 60 ? firstLine.slice(0, 57).trimEnd() + '…' : firstLine;
  const quoted = noMentions(text)
    .split('\n')
    .map((l) => (l ? `> ${l}` : '>'))
    .join('\n');
  const who = name ? ` by **${noMentions(name).replace(/[*_`~\\[\]<>]/g, '')}**` : '';
  const where = street ? ` · the rabbit was on ${noMentions(street)}` : '';
  return {
    title: `${preview ? `[preview ${preview}] ` : ''}Idea: ${noMentions(short)}`,
    body: `${quoted}\n\n---\n<sub>Sent from the map's idea box${preview ? ` on the ${preview} preview` : ''}${who}${where}.</sub>`,
    labels: [LABEL],
  };
}

/**
 * A note left at an art spot → an issue labelled `note`, titled with the spot, its id kept in the body
 * (`<!-- spot: id -->`) so the site can show the notes Mike picks at their spot.
 */
export function noteFor(text: string, spot: Spot, name: string | null = null, preview: string | null = null) {
  const idea = issueFor(text, null, name, preview);
  const firstLine = text.split('\n')[0];
  const short = firstLine.length > 50 ? firstLine.slice(0, 47).trimEnd() + '…' : firstLine;
  const where = noMentions(spot.name).replace(/[*_`~\\[\]<>]/g, '');
  return {
    title: `${preview ? `[preview ${preview}] ` : ''}Note at ${where}: ${noMentions(short)}`,
    body: idea.body.replace("Sent from the map's idea box", `Left at **${where}** on the map`) + `\n<!-- spot: ${spot.id} -->`,
    labels: [NOTE_LABEL],
  };
}
