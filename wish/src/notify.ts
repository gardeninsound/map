/**
 * "Tell me when it's built": what happens to a wish someone asked to hear about. Pure, so it's
 * unit-tested (notify.test.ts, run by the site's `npm test`).
 *
 * Every hour the Worker asks GitHub about each wish someone's waiting on. Closed as completed → built:
 * Mike and Jim get one email saying who asked (`notifyMail`), and those addresses are deleted. Closed
 * any other way → the addresses are deleted quietly. Still open → keep waiting.
 *
 * Cloudflare's free plan only sends to addresses verified in the account, so the email goes to Mike and
 * Jim (NOTIFY_TO, a secret), who write to the wishers themselves. On Workers Paid the same message could
 * go to the wishers directly.
 */

export type GhIssueState = { state: string; state_reason?: string | null; title: string; html_url: string };

/** what to do with a wish people are waiting on */
export function decide(issue: GhIssueState | null): 'built' | 'dropped' | 'wait' {
  if (!issue || issue.state !== 'closed') return 'wait';
  return issue.state_reason === 'completed' ? 'built' : 'dropped';
}

/** addresses waiting longer than this are let go, built or not */
export const KEEP_DAYS = 400;

/** the "Idea: " the idea box puts before every issue title */
const shortTitle = (title: string) => title.replace(/^(\[preview [^\]]+\] )?Idea: /, '');

/** a header value: no line breaks, so nothing can be added to the message */
const header = (s: string) => s.replace(/[\r\n]+/g, ' ').trim();

/**
 * The email to Mike and Jim, as a raw RFC 5322 message (what Cloudflare's send_email binding takes):
 * which wish was built, and who asked to hear.
 */
export function notifyMail(o: { issue: number; title: string; url: string; emails: string[]; from: string; to: string; date?: Date; id?: string }): { subject: string; raw: string } {
  const what = header(shortTitle(o.title));
  const subject = header(`Wish #${o.issue} is built: ${what}`.slice(0, 120));
  const n = o.emails.length;
  const body = [
    `The idea box's wish #${o.issue} was closed as done:`,
    '',
    `  "${what}"`,
    `  ${o.url}`,
    '',
    `${n === 1 ? '1 person' : `${n} people`} asked to hear when it was built:`,
    '',
    ...o.emails.map((e) => `  ${e}`),
    '',
    "Write to them yourselves (a line and a link to where it is on the map). These addresses are now deleted from the idea box.",
    '',
    '-- the idea box (wish.gardeninsound.website)',
  ].join('\r\n');
  const date = (o.date ?? new Date()).toUTCString();
  const raw = [
    `From: Garden in Sound idea box <${header(o.from)}>`,
    `To: ${header(o.to)}`,
    `Subject: ${subject}`,
    `Date: ${date}`,
    `Message-ID: <${o.id ?? `wish-${o.issue}-${Date.now()}`}@${o.from.split('@')[1] ?? 'gardeninsound.website'}>`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    body,
  ].join('\r\n');
  return { subject, raw };
}
