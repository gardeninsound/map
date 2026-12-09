/**
 * Hunts: things hidden at real places on the island. Walk up to the place, press {A}, and you find the
 * thing (it goes in your pocket) plus a hint to the next place. One trail, in order: only the next place
 * has something to find. Finish it and you get the prize. Rules in src/game/hunt.ts (tested); the
 * pocket is src/game/pocket.ts.
 *
 * DRAFTS, Mike's to rewrite: the things, the places, every word. A hunt goes live with `ready: true`
 * (and optional dates); until then only `?hunt` shows it (dev and previews).
 */
export type HuntPlace =
  /** a landmark from content/landmarks.csv, by id: found at its front door */
  | { landmark: string }
  /** anywhere, by lat/lon (it's moved onto the nearest walkable ground) */
  | { lat: number; lon: number };

export type HuntFind = {
  /** stable: it's what the pocket remembers (never rename one in a hunt that's live) */
  id: string;
  /** the thing, as it's named in the pocket: "the Key to the Island" */
  thing: string;
  place: HuntPlace;
  /** what you read when you find it (after "You found …!") */
  found: string[];
  /** where to look next (not on the last one: the hunt's `done` instead) */
  hint?: string;
};

export type Hunt = {
  id: string;
  title: string;
  /** shown by `?hunt` only until true */
  ready: boolean;
  /** ISO dates it runs between (both optional); outside them nothing can be found, but the pocket keeps what was */
  starts?: string;
  ends?: string;
  /** the first hint, before anything is found (the pocket shows it, so does a notice on the board) */
  start: string;
  finds: HuntFind[];
  /** after the last find */
  done: string[];
  /** what finishing gives you, as the pocket names it */
  prize: string;
};

export const HUNTS: Hunt[] = [
  {
    id: 'mayor',
    title: "The Mayor's Lost Things",
    ready: false,
    start: 'The Mayor of Bear Island has lost his things! He last remembers a movie: a red wave, portholes, a marquee…',
    finds: [
      {
        id: 'key',
        thing: 'the Key to the Island',
        place: { landmark: 'admiral-theatre' },
        found: ['It was stuck under a seat, sticky with popcorn butter.'],
        hint: 'A library card is tied to the key. Overdue since 1987.',
      },
      {
        id: 'sash',
        thing: "the Mayor's sash",
        place: { landmark: 'west-seattle-library' },
        found: ['Someone was using it as a bookmark.'],
        hint: 'The sash smells of sunscreen and an old bathhouse by the beach.',
      },
      {
        id: 'spoon',
        thing: 'the Ceremonial Spoon',
        place: { landmark: 'alki-pavilion' },
        found: ['Half buried in the sand. It is a very large spoon.'],
        hint: 'A ticket stub is stuck to the spoon: "Easy listening, Junction."',
      },
      {
        id: 'stamp',
        thing: 'the Seal of Office',
        place: { landmark: 'easy-street-records' },
        found: ['It was filed under S. A tiny rubber stamp of a seal.'],
        hint: 'Wet flipper prints lead south, to the pool by the water.',
      },
      {
        id: 'hat',
        thing: "the Mayor's top hat",
        place: { landmark: 'colman-pool' },
        found: ['The seal was wearing it the whole time.'],
      },
    ],
    done: ['That\'s everything! The Mayor says you can keep the hat.', 'Wear it with pride. Other rabbits will know.'],
    prize: 'a top hat (yours to keep)',
  },
];
