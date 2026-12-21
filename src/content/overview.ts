/** The words on the whole-island page, /overview/ (src/overview/). */
export const OVERVIEW = {
  title: 'BEAR ISLAND',
  walk: 'WALK IT',
  mapLabel: 'Bear Island from above. Arrow keys move, plus and minus zoom, 0 shows the whole island.',
  layers: 'LAYERS',
  layer: { art: 'Art', rabbits: 'Rabbits here now', streets: 'Street names', names: 'Neighborhoods & parks', characters: 'Characters & rides' },
  pieces: 'THE ART',
  /** beside a spot whose pin is still a guess */
  approx: 'about here',
  walkThere: 'WALK THERE',
  /** people walking the island right now */
  rabbits: (n: number) => (n === 0 ? 'NO RABBITS OUT' : n === 1 ? '1 RABBIT OUT NOW' : `${n} RABBITS OUT NOW`),
  noRabbits: "Nobody's hopping around right now.",
  beFirst: 'Go be the first!',
  offStreet: 'off the street',
  away: 'looking at something',
  follow: 'FOLLOW',
  following: 'FOLLOWING',
  walkBeside: 'WALK BESIDE',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  whole: 'Show the whole island',
  close: 'Close',
};
