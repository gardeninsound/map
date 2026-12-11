/**
 * Hunts: things hidden at real places on the island. Walk up to the place, press {A}, and you find the
 * token (it goes in your pocket) plus a hint to the next place. One trail, in order: only the next place
 * has something to find, marked by a glint beside something you can already press {A} on. Finish it and
 * you get the hunt's medal. One hunt runs at a time, and each has exactly 9 finds plus its medal (HUNT_FINDS, tested), so
 * the pocket's two rows of five always fill. Each token's pixel art is in src/game/tokens.ts, by key. Rules in src/game/hunt.ts (tested); the
 * pocket is src/game/pocket.ts.
 *
 * Background for tokens and hints (Mike's words, his cast of characters, where "Bear Island" comes from):
 * ../bearisland-manual/docs/research/06-mike-in-the-press.md.
 *
 * DRAFTS, Mike's to rewrite: the things, the places, every word. A hunt goes live with `ready: true`
 * (and optional dates), or with its switch on /admin/; until then only `?hunt=<id>` shows it (dev and previews).
 */
import type { TokenKey } from '../game/tokens';

export type HuntPlace =
  /** beside another plugin's target, by its key (`place:cup` for an art spot, `race:start`, `luna:gate`…): the glint sits a step away */
  | { beside: string }
  /** a landmark from content/landmarks.csv, by id: found at its front door */
  | { landmark: string }
  /** anywhere, by lat/lon (it's moved onto the nearest walkable ground) */
  | { lat: number; lon: number };

export type HuntFind = {
  /** stable: it's what the pocket remembers (never rename one in a hunt that's live) */
  id: string;
  /** the token, as it's named in the pocket: "a 45 record" */
  thing: string;
  /** its pixel art (src/game/tokens.ts) */
  token: TokenKey;
  place: HuntPlace;
  /** what you read when you find it (after "You found …!"): the story behind it */
  found: string[];
  /** where to look next (not on the last one: the hunt's `done` instead) */
  hint?: string;
};

export type Hunt = {
  id: string;
  title: string;
  /** shown by `?hunt=<id>` only until true (or its switch is on) */
  ready: boolean;
  /**
   * When it runs (both optional): an ISO time, or a bare date ("2027-01-10") for midnight in Seattle. Outside
   * them nothing can be found, but the pocket keeps what was. Easier: leave these out and set the dates with
   * the hunt's switch on /admin/, no deploy needed.
   */
  starts?: string;
  ends?: string;
  /** the first hint, before anything is found (the pocket shows it, so does a notice on the board) */
  start: string;
  finds: HuntFind[];
  /** after the last find */
  done: string[];
  /** the medal for finishing, as the pocket names it */
  medal: string;
  /** the medal's pixel art (src/game/tokens.ts): each hunt its own, since it stays on your burrow's shelf for keeps */
  badge: TokenKey;
};

/** the pocket's countdown once a hunt has an end date (`days` from daysLeft: 1 on the last day) */
export function endsWords(days: number): string {
  return days <= 1 ? 'LAST DAY!' : `ENDS IN ${days} DAYS`;
}

/** before the hint you read on a find, so it's clear the hint points to the next one (the pocket says NEXT) */
export const HINT_LEAD = 'Your hint to the next one:';

export const HUNTS: Hunt[] = [
  {
    id: 'spine',
    title: 'Up the Spine',
    ready: false,
    start:
      "West Seattle is a sleeping animal, and California Ave is its spine. Nine tokens are hidden up it, from the Junction to the tip. Start where the records spin: someone famous played a surprise show there.",
    finds: [
      {
        id: 'record',
        thing: 'a 45 record',
        token: 'record',
        place: { landmark: 'easy-street-records' },
        found: ['On April 29, 2005, a very famous Seattle band played a surprise set right here, sixteen songs, for whoever happened to be shopping.'],
        hint: 'Scratched on the label: "Two lines crossed here in 1907. Look for the traffic that never moves."',
      },
      {
        id: 'streetcar',
        thing: 'a streetcar token',
        token: 'streetcar',
        place: { beside: 'place:rush-hour' },
        found: ['The Junction got its name in 1907, where two streetcar lines crossed at Alaska Street.'],
        hint: 'Stamped on the back: "Good for one scoop. Ask at the biggest cup in town."',
      },
      {
        id: 'cone',
        thing: 'a Husky cone',
        token: 'cone',
        place: { beside: 'place:cup' },
        found: ["Up the street, Husky Deli has made ice cream in its front window since 1932. Its 'Husky' was a big cone rolled in chocolate and nuts, and it got the family through the Depression."],
        hint: 'The cone drips north, toward a wall that never sits still.',
      },
      {
        id: 'roller',
        thing: 'a paint roller',
        token: 'roller',
        place: { beside: 'place:gas-station-wall' },
        found: ['This wall changed more than a hundred times. Over 200 people picked up a brush and took a turn.'],
        hint: 'A drip of paint leads next door, where some graffiti grew wings.',
      },
      {
        id: 'butterfly',
        thing: 'a butterfly',
        token: 'butterfly',
        place: { beside: 'place:seven-eleven' },
        found: ['Somebody tagged this wall. Then a lot of somebodies turned it into a butterfly.'],
        hint: 'It flutters north to the high school. Listen for a growl.',
      },
      {
        id: 'wildcat',
        thing: 'a wildcat',
        token: 'wildcat',
        place: { beside: 'place:land-use-signs' },
        found: ['Go Wildcats! West Seattle High School has stood on California since 1917. Out back is Hiawatha Playfield, laid out by the Olmsted Brothers in 1911.'],
        hint: 'The wildcat prowls north to where Admiral Way crosses, where a whole other city used to be.',
      },
      {
        id: 'key',
        thing: 'the key to the City of West Seattle',
        token: 'key',
        // the corner of California Ave SW and SW Admiral Way (Circa and Admiral Bird on its corners)
        place: { lat: 47.58125, lon: -122.38690 },
        found: ['From 1902 to 1907, West Seattle was its own city, mostly right here in the Admiral District. It ran its own streetcar line, said to be the first city-owned one in the country.'],
        hint: 'The key has a tag on it that says ADMIRAL. Look for the ship docked on California, and peek through its windows.',
      },
      {
        id: 'porthole',
        thing: 'a porthole',
        token: 'porthole',
        place: { beside: 'place:admiral' },
        found: ["The Admiral Theatre across the street is dressed like a ship, portholes and all. This one must have come loose."],
        hint: 'Through the porthole: old pilings at the very tip of the island, where a moon once rose over the rides.',
      },
      {
        id: 'carousel',
        thing: 'a tiny carousel',
        token: 'carousel',
        place: { beside: 'luna:gate' },
        found: ['Luna Park, 1907 to 1913: the Coney Island of the West, with a carousel, a giant whirl and a figure-eight coaster, all on pilings over the tide flats. At the lowest tides you can still see the pilings.'],
      },
    ],
    done: ["That's all nine. The animal is wide awake.", "You're an Honorary Islander. Its badge is in your burrow."],
    medal: 'Honorary Islander',
    badge: 'medal',
  },
];
