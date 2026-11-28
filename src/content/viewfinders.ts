/**
 * Three coin-operated viewfinders along Alki, the old cast-iron kind on a post that you feed a
 * quarter and look through. The one at Duwamish Head looks across Elliott Bay at downtown, and
 * opens a view you can pan along (src/experiences/viewfinder/); the other two tell you what's
 * out there and a little history. Drafts — Mike's to rewrite.
 */
export interface Viewfinder {
  id: string;
  name: string;
  /** roughly where on the promenade; it stands beside the nearest walk */
  at: { lat: number; lon: number };
  /** what it's pointed at, under its name */
  where: string;
  /** the panorama it opens, or what you see, in words */
  view: 'downtown' | string[];
}

export const viewfinders: Viewfinder[] = [
  {
    id: 'downtown',
    name: 'Viewfinder',
    at: { lat: 47.5950, lon: -122.3870 },
    where: 'downtown, across Elliott Bay',
    view: 'downtown',
  },
  {
    id: 'olympics',
    name: 'Viewfinder',
    at: { lat: 47.5806, lon: -122.4040 },
    where: 'the Olympics and Bainbridge',
    view: [
      '(Clunk. The shutter opens.) Across the Sound: Bainbridge Island, low and green, and behind it the Olympic Mountains, snow on top most of the year.',
      'A green-and-white ferry slides out toward Bainbridge. Gulls everywhere.',
      'Just down the beach, in November 1851, the Denny Party came ashore in the rain and built a cabin. They called the place New York-Alki: "New York, by and by."',
      '(Click. Time\'s up.)',
    ],
  },
  {
    id: 'point',
    name: 'Viewfinder',
    at: { lat: 47.5779, lon: -122.4128 },
    where: 'Alki Point and Blake Island',
    view: [
      '(Clunk.) Round the bend, the little white lighthouse on Alki Point, still keeping watch over the turn into the bay.',
      'Out past it: Blake Island, all trees, and Vashon behind, with the Olympics stacked up on the horizon.',
      'On a clear day, a seal or two on the buoy. On a grey one, just the foghorn and the ferries.',
      '(Click. Time\'s up.)',
    ],
  },
];

/** they stand on the water side of this street */
export const PROMENADE = /^Alki Ave SW$/;

/** what it says before you drop the coin in */
export const viewfinderAsk = {
  lines: ['A coin-operated viewfinder, painted green, a little rusty. "25¢ — ONE MINUTE OF VIEWING."'],
  yes: 'Drop in a quarter',
  no: 'Not now',
};

/** in the downtown view */
export const downtownView = {
  title: 'DOWNTOWN SEATTLE',
  where: 'Viewfinder · Duwamish Head · across Elliott Bay',
  hint: '← → or drag to look along the skyline',
  out: 'Click! Out of time.',
  again: '{A} another quarter · {B} back to the promenade',
};
