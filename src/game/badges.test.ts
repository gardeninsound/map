import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BADGES, type BadgeDef } from '../content/badges';
import { HUNTS } from '../content/hunts';
import { mermaids } from '../content/mermaids';
import { BADGE_KINDS, badgeKey, badgeShelf, earn, earnStep, onBadge, stepKey } from './badges';
import { myPocket } from './pocket';
import { TOKENS } from './tokens';

const one: BadgeDef = { id: 't-one', kind: 'doing', name: 'One', hint: 'h', earned: 'e', token: 'medal' };
const three: BadgeDef = { id: 't-three', kind: 'doing', name: 'Three', hint: 'h', earned: 'e', token: 'medal', steps: ['a', 'b', 'c'] };

describe('badges', () => {
  it('the shelf: every badge, when it was earned, and how far along one with steps is', () => {
    const pocket = { [badgeKey('t-one')]: '2026-12-10T00:00:00Z', [stepKey('t-three', 'b')]: '2026-12-10T00:00:00Z' };
    expect(badgeShelf(pocket, [one, three])).toEqual([
      { def: one, at: '2026-12-10T00:00:00Z', progress: null },
      { def: three, at: null, progress: { have: 1, of: 3 } },
    ]);
  });

  it('earning puts it in the pocket and announces it, once', () => {
    const heard: string[] = [];
    const off = onBadge((d) => heard.push(d.id));
    earn('t-one', [one]);
    earn('t-one', [one]);
    off();
    expect(heard).toEqual(['t-one']);
    expect(myPocket()[badgeKey('t-one')]).toBeTruthy();
  });

  it('a badge with steps is earned with its last step, in any order', () => {
    const heard: string[] = [];
    const off = onBadge((d) => heard.push(d.id));
    earnStep('t-three', 'c', [three]);
    earnStep('t-three', 'a', [three]);
    earnStep('t-three', 'a', [three]);
    expect(heard).toEqual([]);
    earnStep('t-three', 'b', [three]);
    off();
    expect(heard).toEqual(['t-three']);
  });

  it('a badge or step that isn\'t in the list is a mistake, said plainly', () => {
    expect(() => earn('nope', [one])).toThrow(/no badge "nope"/);
    expect(() => earnStep('t-three', 'z', [three])).toThrow(/no step "z"/);
  });
});

describe('the badge list (src/content/badges.ts)', () => {
  it('every badge has its own id, its art and its words', () => {
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
    for (const b of BADGES) {
      expect(TOKENS[b.token], b.id).toBeDefined();
      expect(b.id, b.id).toMatch(/^[a-z0-9-]+$/);
      for (const w of [b.name, b.hint, b.earned]) expect(w.trim(), b.id).not.toBe('');
      if (b.steps) expect(new Set(b.steps).size, b.id).toBe(b.steps.length);
    }
  });

  // what the plugins award, read from their source: every badge can be earned, and every id they name exists
  const plugins = readdirSync('src/game/plugins').filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts'));
  const awarded = plugins.flatMap((f) => [...readFileSync(`src/game/plugins/${f}`, 'utf8').matchAll(/earn(?:Step)?\('([\w-]+)'/g)].map((m) => m[1]!));

  it('every badge is awarded by some plugin, and every badge a plugin awards is in the list', () => {
    for (const b of BADGES) expect(awarded, `nothing awards "${b.id}": call earn('${b.id}') from the plugin that knows`).toContain(b.id);
    for (const id of awarded) expect(BADGES.map((b) => b.id), `"${id}" isn't in src/content/badges.ts`).toContain(id);
  });

  it('the Mermaid Friend steps are the mermaids, by name', () => {
    expect(BADGES.find((b) => b.id === 'mermaid-friend')!.steps).toEqual(mermaids.map((m) => m.name.toLowerCase()));
  });

  it("no hunt uses a badge's pocket kind as its id (their entries would mix)", () => {
    for (const h of HUNTS) expect(BADGE_KINDS as readonly string[]).not.toContain(h.id);
  });
});
