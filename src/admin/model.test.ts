import { describe, expect, it } from 'vitest';
import { normalizeBoard } from '../../relay/src/board';
import { checkOf, lastDays, nameOf, notesOf, otherIssues, pullOf, sourcesFrom, spotsTodo, totals, wishesOf, ageLabel, fromLocalInput, latLonOf, newNotice, noticeState, toLocalInput, waitersFor, letterCsv, switchWords, currentSection, niceScale, SECTIONS, type GhIssue, type Stats, limitRow, resetTime } from './model';

const stats: Stats = {
  generated_at: '2026-11-19T20:00:00Z',
  today: '2026-11-19',
  now: 2,
  days: [
    { day: '2026-11-19', visits: 5, peak: 3, opened: { crow: 2, 'scene:gas-station-wall': 1 } },
    { day: '2026-11-17', visits: 4, peak: 4, opened: { crow: 1, 'arcade:duck-scroller': 3 } },
    { day: '2026-10-01', visits: 50, peak: 9, opened: { crow: 40 } },
  ],
};
const names = { places: [{ id: 'gas-station-wall', name: 'The Wall That Kept Turning' }], games: [{ id: 'duck-scroller', title: 'Duck Scroller' }] };

describe('the counts', () => {
  it('fills the days with nothing, oldest first', () => {
    expect(lastDays(stats, 3).map((d) => [d.day, d.visits])).toEqual([
      ['2026-11-17', 4],
      ['2026-11-18', 0],
      ['2026-11-19', 5],
    ]);
  });

  it('adds up a stretch of days: visits, the busiest moment, the most opened first', () => {
    const t = totals(stats, 7);
    expect(t.visits).toBe(9);
    expect(t.peak).toBe(4);
    expect(t.opened).toEqual([
      { key: 'arcade:duck-scroller', n: 3 },
      { key: 'crow', n: 3 },
      { key: 'scene:gas-station-wall', n: 1 },
    ]);
    expect(totals(stats, 60).visits).toBe(59);
  });

  it('names what was opened in words', () => {
    expect(nameOf('place:gas-station-wall', names)).toBe('Mike at The Wall That Kept Turning');
    expect(nameOf('scene:gas-station-wall', names)).toBe('inside The Wall That Kept Turning');
    expect(nameOf('arcade:duck-scroller', names)).toBe('Duck Scroller');
    expect(nameOf('ride:whirl', names)).toBe('the Giant Whirl');
    expect(nameOf('idea', names)).toBe('the idea box');
    expect(nameOf('luna:hiram', names)).toBe('Hiram at Luna Park');
    expect(nameOf('luna:figure-eight', names)).toBe('Luna Park: figure eight');
    expect(nameOf('crow', names)).toBe('the snack crow');
    expect(nameOf('pony:3', names)).toBe('a pony');
    expect(nameOf('something:new', names)).toBe('something new');
  });
});

describe('GitHub', () => {
  const now = Date.parse('2026-11-19T20:00:00Z');
  it("reads the Check's run", () => {
    expect(checkOf({ check_runs: [{ name: 'check', status: 'completed', conclusion: 'success' }] })).toBe('pass');
    expect(checkOf({ check_runs: [{ name: 'check', status: 'completed', conclusion: 'failure' }] })).toBe('fail');
    expect(checkOf({ check_runs: [{ name: 'check', status: 'in_progress', conclusion: null }] })).toBe('running');
    expect(checkOf({ check_runs: [{ name: 'preview', status: 'completed', conclusion: 'success' }] })).toBe('none');
    expect(checkOf(null)).toBe('none');
  });

  it('names who opened a PR and links its preview', () => {
    const p = pullOf({ number: 93, title: 'Admin', html_url: 'u', user: { login: 'exit320-stack' }, created_at: '2026-11-17T10:00:00Z', head: { sha: 'x' } }, 'pass', now);
    expect(p).toMatchObject({ who: 'Mike', age: 2, draft: false, preview: 'https://pr-93-garden-preview.gardeninsound.workers.dev', check: 'pass' });
    expect(ageLabel(0)).toBe('today');
    expect(ageLabel(1)).toBe('1 day');
  });

  it('lists the wishes waiting, oldest first, without the previews or pull requests', () => {
    const issue = (n: number, title: string, created: string, labels = ['suggestion'], pr = false): GhIssue => ({
      number: n,
      title,
      html_url: `u${n}`,
      created_at: created,
      labels: labels.map((name) => ({ name })),
      ...(pr ? { pull_request: {} } : {}),
    });
    const issues = [
      issue(40, 'Idea: more dinosaurs', '2026-11-18T00:00:00Z'),
      issue(30, 'Idea: a ferris wheel', '2026-11-10T00:00:00Z'),
      issue(41, '[preview pr-9] Idea: test', '2026-11-18T00:00:00Z'),
      issue(42, 'Fix the crow', '2026-11-19T00:00:00Z', []),
      issue(43, 'A PR', '2026-11-19T00:00:00Z', [], true),
      issue(44, 'Note at Rush Hour: I walked past it', '2026-11-12T00:00:00Z', ['note']),
      issue(45, '[preview pr-9] Note at A: test', '2026-11-12T00:00:00Z', ['note']),
    ];
    expect(wishesOf(issues, now).map((w) => [w.number, w.text, w.age])).toEqual([
      [30, 'a ferris wheel', 9],
      [40, 'more dinosaurs', 1],
    ]);
    expect(otherIssues(issues, now).map((i) => i.number)).toEqual([42]);
    expect(notesOf(issues, now).map((i) => [i.number, i.text])).toEqual([[44, 'Note at Rush Hour: I walked past it']]);
  });

  it('reads from the real sources, or the ones a link names', () => {
    expect(sourcesFrom('')).toEqual({
      stats: '/admin/api/stats/bearisland/island',
      traffic: '/admin/api/traffic',
      limits: '/admin/api/limits',
      board: '/admin/api/board/bearisland',
      wishes: '/admin/api/wishes',
      letter: '/admin/api/letter',
      github: 'https://api.github.com/repos/gardeninsound/map',
    });
    expect(sourcesFrom('?stats=/x.json&gh=/gh/').github).toBe('/gh');
    expect(sourcesFrom('?board=/__board').board).toBe('/__board');
  });
});

describe("Cloudflare's limits", () => {
  const use = (today: number) => ({ key: 'objects' as const, name: 'Live room requests', unit: '', limit: 100_000, today, busiest: { day: '2026-12-22', n: 1234 } });
  it('puts one in words, and flags it from 90%', () => {
    expect(limitRow(use(0))).toMatchObject({ percent: '0%', close: false });
    expect(limitRow(use(120))).toMatchObject({ of: '120 of 100,000', percent: 'under 1%', busiest: '1,234', close: false });
    expect(limitRow(use(89_999))).toMatchObject({ percent: '89%', close: false });
    expect(limitRow(use(90_000))).toMatchObject({ percent: '90%', close: true });
    expect(limitRow(use(130_000))).toMatchObject({ percent: '130%', fill: 100 });
  });
  it('resets at midnight UTC, on your clock', () => {
    expect(resetTime('2026-12-25', 'America/Los_Angeles')).toMatch(/^4:00\sPM$/);
    expect(resetTime('2026-07-01', 'America/Los_Angeles')).toMatch(/^5:00\sPM$/);
  });
});

describe('the spots', () => {
  it("lists pins Mike hasn't confirmed and spots with no scene yet", () => {
    const t = spotsTodo([
      { id: 'a', name: 'A', approx: true, experience: 'wall' },
      { id: 'b', name: 'B', experience: null },
      { id: 'c', name: 'C', experience: 'cup' },
    ]);
    expect(t).toEqual({ unconfirmed: ['A'], comingSoon: ['B'] });
  });
});

describe('the notice board editor', () => {
  it('round-trips a time through the datetime input', () => {
    const iso = '2026-12-20T18:30:00.000Z';
    expect(fromLocalInput(toLocalInput(iso))).toBe(iso);
    expect(fromLocalInput('')).toBe('');
  });

  it('reads a lat/lon pasted from a map', () => {
    expect(latLonOf('47.5793, -122.4093')).toEqual({ lat: 47.5793, lon: -122.4093 });
    expect(latLonOf(' 47.5793 -122.4093 ')).toEqual({ lat: 47.5793, lon: -122.4093 });
    expect(latLonOf('Alki')).toBeNull();
  });

  it('a new notice starts on the hour, runs a week, with an id the board accepts', () => {
    const n = newNotice(Date.parse('2026-12-08T17:20:00Z'));
    expect(n.starts).toBe('2026-12-08T18:00:00.000Z');
    expect(normalizeBoard({ notices: [{ ...n, title: 'Hi' }] }).ok).toBe(true);
  });

  it('says where a notice stands', () => {
    const now = Date.parse('2026-12-08T12:00:00Z');
    const n = (s: string, e: string) => ({ id: 'x', title: 'x', body: '', where: null, starts: s, ends: e });
    expect(noticeState(n('2026-12-01T00:00:00Z', '2026-12-09T00:00:00Z'), now)).toBe('on now');
    expect(noticeState(n('2026-12-10T00:00:00Z', '2026-12-11T00:00:00Z'), now)).toBe('coming up');
    expect(noticeState(n('2027-01-10T00:00:00Z', '2027-01-11T00:00:00Z'), now)).toBe('later');
    expect(noticeState(n('2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z'), now)).toBe('over');
  });
});

describe('waiting to hear back', () => {
  it('sits under its open wish; a closed one is listed apart', () => {
    const w = (issue: number) => ({ issue, emails: [`${issue}@example.com`], since: '2026-12-01T00:00:00Z' });
    const r = waitersFor([{ number: 34 }, { number: 108 }], [w(108), w(77)]);
    expect([...r.by.keys()]).toEqual([108]);
    expect(r.closed.map((x) => x.issue)).toEqual([77]);
  });
});

describe('the newsletter list as a CSV', () => {
  it('has an email column and each one\'s consent, quoted where needed', () => {
    const csv = letterCsv([{ email: 'sam@example.com', at: '2026-12-09T00:00:00Z', source: 'title', consent: 1 }]);
    const [head, row] = csv.trim().split('\r\n');
    expect(head).toBe('email,joined,where,consent_version,consent_words');
    expect(row).toMatch(/^sam@example\.com,2026-12-09T00:00:00Z,title,1,Tell me when the next weird thing happens on the island\. \(An occasional email from Mike and Jim\. Leave any time\.\)$/);
    expect(letterCsv([{ email: 'a"b@x.co', at: '', source: 'title', consent: 9 }])).toContain('"a""b@x.co"');
  });
});

describe('switchWords', () => {
  const t = Date.parse('2027-01-15T20:00:00Z');
  const s = (on: boolean, starts: string | null = null, ends: string | null = null) => ({ key: 'hunt:spine', on, starts, ends });
  it('says what a switch does now', () => {
    expect(switchWords(undefined, 'off (not ready yet)', t)).toEqual({ state: 'default', words: 'no switch: the code says off (not ready yet)' });
    expect(switchWords(s(false), '', t).state).toBe('off');
    expect(switchWords(s(true), '', t).words).toBe('on now, no end date');
    expect(switchWords(s(true, null, '2027-01-25T20:00:00Z'), '', t).words).toMatch(/^on now · until Jan 25 \(10 days\)$/);
    expect(switchWords(s(true, '2027-01-20T20:00:00Z'), '', t)).toMatchObject({ state: 'later', words: 'starts Jan 20' });
    expect(switchWords(s(true, null, '2027-01-10T20:00:00Z'), '', t)).toMatchObject({ state: 'over' });
  });
});

describe('the contents', () => {
  it('knows where you are', () => {
    expect(currentSection([], 100, false)).toBe(-1);
    expect(currentSection([300, 900, 1500], 100, false)).toBe(0);
    expect(currentSection([-400, 80, 700], 100, false)).toBe(1);
    expect(currentSection([-1400, -800, 400], 100, true)).toBe(2);
    // at the bottom, the short card you picked, unless you've scrolled past it
    expect(currentSection([-1400, 200, 400], 100, true, 1)).toBe(1);
    expect(currentSection([-1400, -800, 400], 100, true, 0)).toBe(2);
  });
  it('names every card once', () => {
    expect(new Set(SECTIONS.map((s) => s.id)).size).toBe(SECTIONS.length);
  });
});

describe('niceScale (the visits chart y-axis)', () => {
  it('steps of 1, 2 or 5, with a top at or above the most', () => {
    expect(niceScale(11)).toEqual({ top: 15, ticks: [0, 5, 10, 15] });
    expect(niceScale(3)).toEqual({ top: 3, ticks: [0, 1, 2, 3] });
    expect(niceScale(7)).toEqual({ top: 8, ticks: [0, 2, 4, 6, 8] });
    expect(niceScale(140)).toEqual({ top: 150, ticks: [0, 50, 100, 150] });
    expect(niceScale(1200)).toEqual({ top: 1500, ticks: [0, 500, 1000, 1500] });
  });
  it('whole numbers only, and something to draw with no visits', () => {
    expect(niceScale(1)).toEqual({ top: 1, ticks: [0, 1] });
    expect(niceScale(0)).toEqual({ top: 1, ticks: [0, 1] });
  });
});
