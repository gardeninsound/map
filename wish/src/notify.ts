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

/** the note to a wisher, written for Mike and Jim to send (their "Write to …" link opens it, ready to go) */
export const SITE = 'https://gardeninsound.website/';
export const replyFor = (what: string) => ({
  subject: 'Your idea is on the island!',
  body: [
    'Hi!',
    '',
    'A while back you dropped an idea in the Garden in Sound idea box:',
    '',
    `"${what}"`,
    '',
    `It's built now! Come take a look: ${SITE}`,
    '',
    'Walk up to it and see what happens. And the idea box is always open if anything else comes to mind.',
    '',
    'Mike & Jim',
  ].join('\r\n'),
});

/** a mailto: link that opens that note, addressed (to one wisher, or Bcc to all of them) */
export function replyLink(what: string, to: string[], bcc = false): string {
  const r = replyFor(what);
  const q = `subject=${encodeURIComponent(r.subject)}&body=${encodeURIComponent(r.body)}`;
  return bcc ? `mailto:?bcc=${to.map(encodeURIComponent).join(',')}&${q}` : `mailto:${encodeURIComponent(to[0] ?? '')}?${q}`;
}

const html = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/**
 * The email to Mike and Jim, as a raw RFC 5322 message (what Cloudflare's send_email binding takes):
 * which wish was built, who asked to hear, and a "Write to …" link for each that opens the note to them,
 * ready to send. Plain text and HTML (the links), with the same words.
 */
export function notifyMail(o: { issue: number; title: string; url: string; emails: string[]; from: string; to: string; date?: Date; id?: string }): { subject: string; raw: string } {
  const what = header(shortTitle(o.title));
  const subject = header(`Wish #${o.issue} is built: ${what}`.slice(0, 120));
  const n = o.emails.length;
  const asked = `${n === 1 ? '1 person' : `${n} people`} asked to hear when it was built.`;
  const swap = `Before you send, change the link (${SITE}) to the spot on the map (?at=lat,lon) if you can.`;
  const gone = 'These addresses are now deleted from the idea box.';
  const text = [
    `The idea box's wish #${o.issue} was closed as done:`,
    '',
    `  "${what}"`,
    `  ${o.url}`,
    '',
    asked,
    '',
    ...o.emails.flatMap((e) => [`  ${e}`, `  Write to them: ${replyLink(what, [e])}`, '']),
    swap,
    gone,
    '',
    '-- the idea box (wish.gardeninsound.website)',
  ].join('\r\n');
  const page = [
    '<!DOCTYPE html><html><body style="font-family: sans-serif; font-size: 15px; line-height: 1.5">',
    `<p>The idea box's wish <a href="${html(o.url)}">#${o.issue}</a> was closed as done:</p>`,
    `<blockquote style="margin: 0 0 1em 1em">"${html(what)}"</blockquote>`,
    `<p>${asked}</p>`,
    '<ul>',
    ...o.emails.map((e) => `<li>${html(e)}: <a href="${html(replyLink(what, [e]))}">Write to them</a></li>`),
    '</ul>',
    n > 1 ? `<p><a href="${html(replyLink(what, o.emails, true))}">Write to all ${n} at once</a> (Bcc, so they don't see each other).</p>` : '',
    `<p>${html(swap)} ${gone}</p>`,
    '<p style="color: #777">-- the idea box (wish.gardeninsound.website)</p>',
    '</body></html>',
  ].join('\r\n');
  const date = (o.date ?? new Date()).toUTCString();
  const boundary = `wish-${o.issue}-alt`;
  const raw = [
    `From: Garden in Sound idea box <${header(o.from)}>`,
    `To: ${header(o.to)}`,
    `Subject: ${subject}`,
    `Date: ${date}`,
    `Message-ID: <${o.id ?? `wish-${o.issue}-${Date.now()}`}@${o.from.split('@')[1] ?? 'gardeninsound.website'}>`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    text,
    `--${boundary}`,
    'Content-Type: text/html; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    page,
    `--${boundary}--`,
    '',
  ].join('\r\n');
  return { subject, raw };
}
