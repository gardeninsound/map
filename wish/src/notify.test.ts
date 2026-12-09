import { describe, expect, it } from 'vitest';
import { decide, notifyMail } from './notify';

describe('tell me when it is built', () => {
  it('built = closed as completed; closed otherwise = let go; open = wait', () => {
    const i = (state: string, state_reason: string | null = null) => ({ state, state_reason, title: 'Idea: x', html_url: 'u' });
    expect(decide(i('closed', 'completed'))).toBe('built');
    expect(decide(i('closed', 'not_planned'))).toBe('dropped');
    expect(decide(i('open'))).toBe('wait');
    expect(decide(null)).toBe('wait');
  });

  it("tells Mike and Jim who asked, in a plain email they can't be tricked by", () => {
    const m = notifyMail({
      issue: 42,
      title: 'Idea: A koi pond\r\nBcc: everyone@example.com',
      url: 'https://github.com/gardeninsound/map/issues/42',
      emails: ['sam@example.com', 'kim@example.com'],
      from: 'wishes@gardeninsound.website',
      to: 'mike@example.com',
      date: new Date('2026-12-09T00:00:00Z'),
      id: 'x',
    });
    expect(m.subject).toBe('Wish #42 is built: A koi pond Bcc: everyone@example.com');
    const [head, ...rest] = m.raw.split('\r\n\r\n');
    const body = rest.join('\r\n\r\n');
    expect(head).not.toMatch(/^Bcc:/m); // a line break in the title can't add a header
    expect(head).toMatch(/^To: mike@example\.com$/m);
    expect(body).toContain('2 people asked');
    expect(body).toContain('  sam@example.com\r\n  kim@example.com');
  });
});
