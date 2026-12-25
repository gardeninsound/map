/**
 * The email to Mike and Jim when the island gets close to one of Cloudflare's free limits (relay/src/limits.ts):
 * once a day for each limit, from the hourly check. Pure, tested in limitsMail.test.ts.
 */
import type { LimitUse } from '../../relay/src/limits';
import { html, rawMail } from './notify';

const ADMIN = 'https://gardeninsound.website/admin/#limits';

export function limitsMail(o: { over: LimitUse[]; from: string; to: string; date?: Date; id?: string }): { subject: string; raw: string } {
  const pct = (l: LimitUse) => `${Math.floor((l.today / l.limit) * 100)}%`;
  const [first] = o.over;
  const subject = o.over.length === 1 ? `The island is at ${pct(first!)} of a Cloudflare limit` : `The island is close to ${o.over.length} Cloudflare limits`;
  const lines = o.over.map((l) => `${l.name}: ${l.today.toLocaleString('en-US')} of ${l.limit.toLocaleString('en-US')}${l.unit && ` ${l.unit}`} today (${pct(l)})`);
  const why = "It's a busy day on the island! We're getting close to what Cloudflare's free plan allows in a day:";
  const what = "If we go over, other rabbits, the visit counts, the notice board, saved pockets and the idea box can stop working until the limits reset at midnight UTC (4 or 5pm in Seattle). The map itself stays up.";
  const fix = 'The Workers Paid plan ($5 a month, in the Cloudflare dashboard) lifts the daily limits.';
  const sign = '-- the idea box (gardeninsound.website)';
  const text = [why, '', ...lines.map((l) => `  ${l}`), '', what, '', fix, '', `Today's numbers: ${ADMIN}`, '', sign].join('\r\n');
  const page = [
    '<!DOCTYPE html><html><body style="font-family: sans-serif; font-size: 15px; line-height: 1.5">',
    `<p>${html(why)}</p>`,
    '<ul>',
    ...lines.map((l) => `<li>${html(l)}</li>`),
    '</ul>',
    `<p>${html(what)}</p>`,
    `<p>${html(fix)}</p>`,
    `<p><a href="${ADMIN}">Today's numbers</a></p>`,
    `<p style="color: #777">${sign}</p>`,
    '</body></html>',
  ].join('\r\n');
  return { subject, raw: rawMail({ ...o, subject, text, page, id: o.id ?? `limits-${Date.now()}`, boundary: 'limits-alt' }) };
}
