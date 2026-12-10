/**
 * What /admin/design/ shows, worked out from the code (so a new token, badge or sprite shows up there without
 * touching the page): which token is used where, and every sprite builder with its frames. Pure parts tested in
 * sheet.test.ts.
 */
import { HUNTS } from '../../content/hunts';
import { BADGES } from '../../content/badges';
import { TOKENS, type TokenKey } from '../../game/tokens';
import { locations, type ArtLocation } from '../../content/locations';
import { artManifest } from '../../content/artManifest';
import type { ArtAsset } from '../../content/types';
import { arcadeGames, ARCADE_MUSIC, ARCADE_WHERE } from '../../content/duckArcade';
import { moonStories } from '../../content/duckOnTheMoon';
import shots from './shots.json';

/** every token, with where it's used: a hunt's find, a hunt's medal, a badge (none: drawn but unused) */
export function tokenUses(): { key: TokenKey; uses: string[] }[] {
  const uses = new Map<string, string[]>(Object.keys(TOKENS).map((k) => [k, []]));
  for (const h of HUNTS) {
    h.finds.forEach((f, i) => uses.get(f.token)?.push(`${h.title}: find ${i + 1}, ${f.thing}`));
    uses.get(h.badge)?.push(`${h.title}: the medal, ${h.medal}`);
  }
  for (const b of BADGES) uses.get(b.token)?.push(`badge: ${b.name}`);
  return [...uses].map(([key, u]) => ({ key: key as TokenKey, uses: u }));
}

/**
 * Every canvas inside what a sprite builder returns (a canvas, an array of frames, `{down, up, right}`, nested),
 * in order, at most `max`. Builders return all sorts of shapes; this finds the frames in any of them.
 */
export function canvasesIn<C>(x: unknown, isCanvas: (v: unknown) => v is C, max = 24, depth = 4): C[] {
  if (isCanvas(x)) return [x];
  if (depth === 0 || !x || typeof x !== 'object') return [];
  const out: C[] = [];
  for (const v of Array.isArray(x) ? x : Object.values(x)) {
    for (const c of canvasesIn(v, isCanvas, max - out.length, depth - 1)) if (out.length < max) out.push(c);
    if (out.length >= max) break;
  }
  return out;
}

/** What each kind of scene is, in a few words (keys of src/experiences/registry.ts; sheet.test.ts checks they match). */
export const SCENE_KINDS: Record<string, string> = {
  'wall-turns': 'photo flipbook, painted over and over',
  'rush-hour-turns': 'photo flipbook, painted over and over',
  'cup-paint': '3D: the mug, you paint the next version',
  'park-walk': '3D: walk the lot, read the signs',
  video: 'a video',
  'box-lapse': 'time-lapse: every version lined up in place, flipped fast',
};

/** One of Mike's pieces as /admin/design/ shows it. */
export interface Installation {
  loc: ArtLocation;
  /** has a scene (a ripe lemon) or "coming soon" (green) */
  open: boolean;
  /** what its scene is, or null */
  scene: string | null;
  /** its photos and videos (public/art/<set>/), and the dates they span */
  stills: number;
  videos: number;
  from: string | null;
  to: string | null;
  /** the picture for its card: a still if there is one, else a video's poster */
  cover: ArtAsset | null;
  /** hunts with a find beside it */
  hunts: string[];
  /** other spots drawing on the same photo folder (so these photos aren't really its own yet) */
  sharesWith: string[];
  /** its scene in the game, beside the photo of the real thing (npm run design:shots), or null */
  shot: string | null;
}

/** an art spot's key in shots.json (games and rides use their own ids) */
export const spotShot = (id: string) => `spot-${id}`;

/** Every art spot (content/locations.ts, from places.csv) with its photos, its scene and the hunts that pass by. */
export function installations(
  locs: ArtLocation[] = locations,
  manifest: Record<string, ArtAsset[]> = artManifest,
  taken: Record<string, string> = shots,
): Installation[] {
  return locs.map((loc) => {
    const assets = manifest[loc.set] ?? [];
    const dates = assets.map((a) => a.date).filter(Boolean).sort();
    const hunts = HUNTS.filter((h) => h.finds.some((f) => 'beside' in f.place && f.place.beside === `place:${loc.id}`)).map((h) => h.title);
    return {
      loc,
      open: !!loc.experience,
      scene: loc.experience ? (SCENE_KINDS[loc.experience] ?? loc.experience) : null,
      stills: assets.filter((a) => a.kind === 'image').length,
      videos: assets.filter((a) => a.kind === 'video').length,
      from: dates[0] ?? null,
      to: dates.at(-1) ?? null,
      cover: assets.find((a) => a.kind === 'image') ?? assets[0] ?? null,
      hunts,
      sharesWith: locs.filter((o) => o !== loc && o.set === loc.set).map((o) => o.name),
      shot: loc.experience && taken[spotShot(loc.id)] ? shotPath(spotShot(loc.id)) : null,
    };
  });
}

/** Something to play, ride or look through, as /admin/design/ shows it. */
export interface Playable {
  id: string;
  name: string;
  kind: 'room' | 'cabinet' | 'ride' | 'view';
  /** how you get there on the map */
  how: string;
  blurb: string;
  ready: boolean;
  /** `?open=` link straight into it, or null (a cabinet that isn't wired up) */
  open: string | null;
  /** a cabinet's body, screen and trim */
  colors?: { body: string; screen: string; trim: string };
  /** the art and sounds it ships, paths under public/ */
  files: string[];
  /** a picture of it running, under public/ (npm run design:shots), or null */
  shot: string | null;
}

/** where `npm run design:shots` saves a still of each */
export const shotPath = (id: string) => `design/${id}.jpg`;

/**
 * Every game and ride: the Duck Arcade and each cabinet (content/duckArcade.ts), Luna Park's two rides and the
 * viewfinder. Art spots' scenes are in `installations`. `taken`: which have a still (shots.json, written by the script).
 */
export function playables(taken: Record<string, string> = shots): Playable[] {
  const shot = (id: string) => (taken[id] ? shotPath(id) : null);
  const moonSounds = Object.values(moonStories).map((m) => `duck-on-the-moon/${m.file}`);
  return [
    {
      id: 'duck-arcade',
      name: 'The Duck Arcade',
      kind: 'room',
      how: `Its door on the map: ${ARCADE_WHERE}`,
      blurb: 'A first-person room (three.js) with a cabinet per game, posters, a forest on the ceiling and the bear.',
      ready: true,
      open: '?open=arcade',
      files: [ARCADE_MUSIC.file],
      shot: shot('duck-arcade'),
    },
    ...arcadeGames.map(
      (g): Playable => ({
        id: g.id,
        name: g.title,
        kind: 'cabinet',
        how: g.id === 'cone-catch' ? 'A cabinet in the Duck Arcade, and the chicken on California asks you to play' : 'A cabinet in the Duck Arcade',
        blurb: g.blurb,
        ready: g.ready,
        open: g.ready ? `?open=arcade:${g.id}` : null,
        colors: g.colors,
        files: [...(g.front ? [g.front] : []), ...(g.files ?? []), ...(g.id === 'duck-on-the-moon' ? moonSounds : [])],
        shot: g.ready ? shot(g.id) : null,
      }),
    ),
    {
      id: 'figure8',
      name: 'The Great Figure Eight',
      kind: 'ride',
      how: "Luna Park: {A} at the roller coaster's sign",
      blurb: 'A first-person ride at dusk (three.js); reduced motion watches from the boardwalk.',
      ready: true,
      open: '?open=ride:figure8',
      files: [],
      shot: shot('figure8'),
    },
    {
      id: 'whirl',
      name: 'The Giant Whirl',
      kind: 'ride',
      how: "Luna Park: {A} at the circle swing's sign",
      blurb: 'A first-person circle swing at dusk: spin up, swing out, wind down.',
      ready: true,
      open: '?open=ride:whirl',
      files: [],
      shot: shot('whirl'),
    },
    {
      id: 'viewfinder',
      name: 'Downtown through the viewfinder',
      kind: 'view',
      how: 'The viewfinder at Duwamish Head: drop in a quarter',
      blurb: 'A 1280×200 pixel panorama of downtown across Elliott Bay, day, dusk or night by the game clock, through two round lenses.',
      ready: true,
      open: '?open=view:downtown',
      files: [],
      shot: shot('viewfinder'),
    },
  ];
}
