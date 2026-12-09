/**
 * "Your idea is on the island!": the wishes this browser sent through the idea box, and which of them
 * have been built. No account and nothing sent anywhere: the browser keeps the issue numbers, and on a
 * later visit reads the story log (the story branch's story.json: each wish's state and the change that
 * answered it) to see if one is done. The map then says so, with a way to go and see it (App, ui/Crier.tsx).
 *
 * Read only when this browser has a wish it hasn't heard about yet, and never from a scripted browser
 * unless `?src=<base url>` points at a log (a fixture, as the smoke test does).
 */
import { stored, store } from '../city/stored';
import { anchorOf, srcFrom, type StoryIndex } from '../story/model';

export type MyWish = { issue: number; text: string; at: string; heard?: boolean };

const KEY = 'bearisland-my-wishes';

export function myWishes(): MyWish[] {
  try {
    const v = JSON.parse(stored(KEY) ?? '[]') as unknown;
    return Array.isArray(v) ? v.filter((w): w is MyWish => typeof w?.issue === 'number') : [];
  } catch {
    return [];
  }
}
const save = (list: MyWish[]) => store(KEY, JSON.stringify(list.slice(-20)));

/** the idea box filed one: remember it (its first words, to say which) */
export function rememberWish(issue: number, text: string, at = new Date().toISOString()): void {
  save([...myWishes().filter((w) => w.issue !== issue), { issue, text: text.split('\n')[0]!.slice(0, 60), at }]);
}

/** told about it: don't say it again */
export function markWishHeard(issue: number): void {
  save(myWishes().map((w) => (w.issue === issue ? { ...w, heard: true } : w)));
}

export type Built = {
  issue: number;
  /** the wish's first words */
  text: string;
  /** where it is on the map, if the change was photographed somewhere */
  at: { lat: number; lon: number } | null;
  /** an `?open=` link instead (a character, a scene), if that's how it was photographed */
  open: string | null;
  /** the change on the story page (#pr-65) */
  story: string | null;
};

/** which of my wishes are built (closed as completed), with where to go and see them */
export function builtWishes(mine: MyWish[], log: Pick<StoryIndex, 'wishes' | 'changes'>): Built[] {
  const out: Built[] = [];
  for (const w of mine) {
    if (w.heard) continue;
    const wish = log.wishes.find((x) => x.issue === w.issue);
    if (!wish || wish.state !== 'closed:completed') continue;
    const by = wish.answered_by.map((a) => log.changes.find((c) => (a.pr ? c.pr === a.pr : c.sha === a.sha))).find(Boolean);
    const shot = by?.shots.find((s) => s.lat !== null && s.lon !== null) ?? null;
    const open = by?.shots.map((s) => /(?:^|&)open=([^&]+)/.exec(s.query)?.[1]).find(Boolean) ?? null;
    out.push({
      issue: w.issue,
      text: w.text,
      at: shot ? { lat: shot.lat!, lon: shot.lon! } : null,
      open: shot ? null : open ? decodeURIComponent(open) : null,
      story: by ? anchorOf(by) : null,
    });
  }
  return out;
}

/** look this visit? only with a wish not heard about yet; never from a script unless ?src= */
export const lookForBuilt = (mine: MyWish[], search: string, scripted: boolean) =>
  mine.some((w) => !w.heard) && (new URLSearchParams(search).has('src') || !scripted);

/** read the story log and say which of mine are built ([] if it can't be read) */
export async function loadBuilt(mine: MyWish[], search: string): Promise<Built[]> {
  try {
    const r = await fetch(`${srcFrom(search)}story.json`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) return [];
    return builtWishes(mine, (await r.json()) as StoryIndex);
  } catch {
    return [];
  }
}
