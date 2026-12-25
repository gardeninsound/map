import { describe, expect, it } from 'vitest';
import { FREE, type LimitUse } from '../../relay/src/limits';
import { limitsMail } from './limitsMail';

const use = (key: 'objects' | 'duration', today: number): LimitUse => ({ key, ...FREE[key], today, busiest: { day: '2026-12-25', n: today } });
const to = { from: 'wishes@gardeninsound.website', to: 'mike@example.com' };

describe('the email about a Cloudflare limit', () => {
  it('says which limit, how close, and what stops working', () => {
    const m = limitsMail({ over: [use('objects', 72_500)], ...to });
    expect(m.subject).toBe('The island is at 72% of a Cloudflare limit');
    expect(m.raw).toContain('To: mike@example.com');
    expect(m.raw).toContain('Live room requests: 72,500 of 100,000 today (72%)');
    expect(m.raw).toContain('The map itself stays up.');
  });

  it('puts several in one email, with their units', () => {
    const m = limitsMail({ over: [use('objects', 90_000), use('duration', 13_000)], ...to });
    expect(m.subject).toBe('The island is close to 2 Cloudflare limits');
    expect(m.raw).toContain('Live room time: 13,000 of 13,000 GB-s today (100%)');
  });
});
