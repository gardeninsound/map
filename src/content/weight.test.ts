import { execFileSync } from 'node:child_process';
import { statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/**
 * Page weight (CLAUDE.md, "Phones and page weight"): every image the site serves stays small, because phones on a
 * slow connection download it. The smoke test keeps what loads at startup under its own budget; this keeps any one
 * image from getting big in the first place. Audio and video have the repo-wide 2 MB guard (.github/large-files.txt).
 */
const IMAGE = /\.(png|jpe?g|gif|webp|avif|svg)$/i;
const IMAGE_KB = 300;

/** Images allowed over IMAGE_KB, and why. Shrink one and take it off; never add one without a reason. */
const ALLOWED: Record<string, string> = {
  'public/duck-scroller/duck_walk.webp': "Duck Scroller's kit (loads only inside its cabinet); its sheets get a phone pass of their own",
  'public/duck-scroller/person_sheep.webp': "Duck Scroller's kit (loads only inside its cabinet)",
  'public/duck-scroller/pineapple.webp': "Duck Scroller's kit (loads only inside its cabinet)",
};

const tracked = execFileSync('git', ['ls-files', 'public'], { encoding: 'utf8' }).split('\n').filter((f) => IMAGE.test(f));

describe('page weight', () => {
  it(`no image the site serves is over ${IMAGE_KB} KB, unless ALLOWED says why`, () => {
    const heavy = tracked
      .map((f) => ({ f, kb: Math.round(statSync(f).size / 1024) }))
      .filter(({ f, kb }) => kb > IMAGE_KB && !ALLOWED[f])
      .map(({ f, kb }) => `${f} (${kb} KB): shrink it to the size it's drawn at, or load a smaller one`);
    expect(heavy).toEqual([]);
  });

  it('every allowed exception is still there and still needs to be', () => {
    const stale = Object.keys(ALLOWED).filter((f) => !tracked.includes(f) || statSync(f).size / 1024 <= IMAGE_KB);
    expect(stale).toEqual([]);
  });
});
