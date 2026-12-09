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
/** the optional "tell me when it's built" email: kept private by the Worker (waiting.ts), never in the issue */
export const EMAIL_MAX = 120;
const EMAIL = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;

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

export type Checked = { ok: true; text: string; street: string | null; name: string | null; email: string | null } | { ok: false; error: string };

/** An optional one-line field: cleaned, newlines folded to spaces, cut to `max`; empty → null. */
const line = (v: unknown, max: number) => (typeof v === 'string' ? clean(v).replace(/\s*\n\s*/g, ' ').slice(0, max).trim() || null : null);

export function check(body: unknown): Checked {
  const b = (body ?? {}) as { text?: unknown; street?: unknown; name?: unknown; email?: unknown };
  if (typeof b.text !== 'string') return { ok: false, error: 'Write your idea first.' };
  const text = clean(b.text);
  if (text.length < MIN_LENGTH) return { ok: false, error: 'Tell us a little more.' };
  if (text.length > MAX_LENGTH) return { ok: false, error: `Keep it under ${MAX_LENGTH} characters.` };
  if (typeof b.name === 'string' && clean(b.name).length > NAME_MAX) return { ok: false, error: `Keep your name under ${NAME_MAX} characters.` };
  const email = typeof b.email === 'string' ? b.email.trim().toLowerCase() : '';
  if (email && (email.length > EMAIL_MAX || !EMAIL.test(email))) return { ok: false, error: "That email doesn't look right." };
  return { ok: true, text, street: line(b.street, 80), name: line(b.name, NAME_MAX), email: email || null };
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
