import { describe, expect, it } from 'vitest';
import { check, clean, issueFor, MAX_LENGTH, NAME_MAX, noteFor, previewOf } from './issue';

describe('idea box → GitHub issue', () => {
  it('keeps newlines, drops control characters and piles of blank lines', () => {
    expect(clean('  a\r\nb\u0007\n\n\n\nc‮  ')).toBe('a\nb\n\nc');
  });

  it('refuses missing, short and long ideas', () => {
    expect(check({}).ok).toBe(false);
    expect(check({ text: 42 }).ok).toBe(false);
    expect(check({ text: ' hi  ' }).ok).toBe(false);
    expect(check({ text: 'x'.repeat(MAX_LENGTH + 1) }).ok).toBe(false);
    expect(check({ text: 'A bench by the seal' })).toEqual({ ok: true, text: 'A bench by the seal', street: null, name: null, email: null, letter: null, spot: null });
  });

  it('keeps the street short and on one line', () => {
    const c = check({ text: 'A bench by the seal', street: 'California\nAve SW' + 'x'.repeat(200) });
    expect(c.ok && c.street?.length).toBe(80);
    expect(c.ok && c.street?.includes('\n')).toBe(false);
  });

  it('takes an optional name: one line, trimmed, blank means none, too long is refused', () => {
    const c = check({ text: 'A bench by the seal', name: '  Sam \n from Delridge ' });
    expect(c.ok && c.name).toBe('Sam from Delridge');
    expect(check({ text: 'A bench by the seal', name: '   ' })).toMatchObject({ ok: true, name: null });
    expect(check({ text: 'A bench by the seal', name: 7 })).toMatchObject({ ok: true, name: null });
    expect(check({ text: 'A bench by the seal', name: 'x'.repeat(NAME_MAX + 1) }).ok).toBe(false);
  });

  it('credits the name in bold, with mentions and Markdown defused', () => {
    const i = issueFor('A koi pond', 'Alki Ave SW', '@sam *the* [great]');
    expect(i.body).toContain("Sent from the map's idea box by **@\u200bsam the great** · the rabbit was on Alki Ave SW.");
    expect(i.body).not.toMatch(/@sam/);
    expect(issueFor('A koi pond', null).body).not.toContain(' by ');
  });

  it('quotes the idea, labels it, and never @mentions anyone', () => {
    const i = issueFor('Ping @vlandham about\n\na koi pond', 'California Ave SW');
    expect(i.labels).toEqual(['suggestion']);
    expect(i.title).toBe('Idea: Ping @​vlandham about');
    expect(i.body).toContain('> Ping @​vlandham about\n>\n> a koi pond');
    expect(i.body).not.toMatch(/@vlandham/);
    expect(i.body).toContain('the rabbit was on California Ave SW');
  });

  it('shortens long first lines for the title', () => {
    const i = issueFor('y'.repeat(100), null);
    expect(i.title.length).toBeLessThanOrEqual('Idea: '.length + 58);
    expect(i.title.endsWith('…')).toBe(true);
    expect(i.body).not.toContain('rabbit was on');
  });

  it('marks ideas sent from a pull request preview', () => {
    expect(previewOf('https://pr-20-garden-preview.gardeninsound.workers.dev')).toBe('pr-20');
    expect(previewOf('https://38d330c9-garden-preview.gardeninsound.workers.dev')).toBe('38d330c9');
    for (const live of ['https://gardeninsound.website', 'https://garden-preview.gardeninsound.workers.dev', 'http://localhost:5173', null]) {
      expect(previewOf(live)).toBeNull();
    }
    expect(previewOf('https://pr-1-garden-preview.evil.example')).toBeNull();
    const i = issueFor('A koi pond', null, null, 'pr-20');
    expect(i.title).toBe('[preview pr-20] Idea: A koi pond');
    expect(i.body).toContain("Sent from the map's idea box on the pr-20 preview.");
    expect(issueFor('A koi pond', null).title).toBe('Idea: A koi pond');
  });
});

describe('the "tell me when it\'s built" email', () => {
  it('is optional, tidied, and checked', () => {
    const ok = check({ text: 'A koi pond', email: '  Sam@Example.com ' });
    expect(ok.ok && ok.email).toBe('sam@example.com');
    const none = check({ text: 'A koi pond' });
    expect(none.ok && none.email).toBeNull();
    expect(check({ text: 'A koi pond', email: 'not an email' }).ok).toBe(false);
    expect(check({ text: 'A koi pond', email: 'a@b.c\nBcc: x@y.z' }).ok).toBe(false);
  });

  it('never goes into the public issue', () => {
    const c = check({ text: 'A koi pond', name: 'Sam', email: 'sam@example.com' });
    if (!c.ok) throw new Error('should pass');
    const issue = issueFor(c.text, c.street, c.name, null);
    expect(JSON.stringify(issue)).not.toContain('sam@example.com');
    expect(JSON.stringify(issue)).not.toContain('@example');
  });

  it('files a note at an art spot under its own label, with the spot in the title and the body', () => {
    const c = check({ text: 'I walked past it every morning', spot: { id: 'rush-hour', name: 'Rush Hour' } });
    expect(c).toMatchObject({ ok: true, spot: { id: 'rush-hour', name: 'Rush Hour' } });
    expect(check({ text: 'I walked past it', spot: { id: '../x', name: 'Rush Hour' } }).ok).toBe(false);
    expect(check({ text: 'I walked past it', spot: { id: 'rush-hour' } }).ok).toBe(false);
    expect(check({ spot: { id: 'rush-hour', name: 'Rush Hour' } })).toEqual({ ok: false, error: 'Write your note first.' });
    const n = noteFor('I walked past @sam every morning', { id: 'rush-hour', name: 'Rush *Hour*' }, 'Sam');
    expect(n.labels).toEqual(['note']);
    expect(n.title).toBe('Note at Rush Hour: I walked past @\u200bsam every morning');
    expect(n.body).toContain('Left at **Rush Hour** on the map by **Sam**.');
    expect(n.body).toContain('<!-- spot: rush-hour -->');
    expect(n.body).not.toMatch(/@sam/);
    expect(noteFor('A note', { id: 'a', name: 'A' }, null, 'pr-9').title).toBe('[preview pr-9] Note at A: A note');
  });
});
