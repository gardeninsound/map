/**
 * The island poster's settings: its words, sizes and what it leaves out. Edit, then `npm run poster`
 * (or look at /poster/ with `npm run dev` up). Everything else comes from the map itself: the streets,
 * houses, landmarks, characters and art spots (content/places.csv), so the poster keeps up with them.
 *
 * Sizes are map pixels: 16 to a tile, 0.75 m each, 300 to a printed inch.
 */
import type { PluginId } from '../game/plugins';

/** the size of the overview page's zoomed-out picture, against the map's own pixels */
export const GROUND_SCALE = 0.25;

export const POSTER = {
  title: ['BEAR', 'ISLAND'],
  subtitle: ['Garden in Sound:', "Mike's art around", 'West Seattle'],
  legend: 'A lemon marks each place a piece went up.',
  /** under the scale bar; the house count and the OpenStreetMap credit are added by themselves */
  notes: ['Streets are drawn twice their real width,', 'so a rabbit has room to walk.'],
  /** beside a spot whose pin is still a guess (status `approx` in content/places.csv) */
  approx: 'about here',

  /** printed pixels per inch, for the file's print size and the scale */
  dpi: 300,
  /** the cream border round the map */
  mat: 200,
  /** where the blocks of words start, in tiles from the map's top left (all in the Sound) */
  at: { title: [14, 14], index: [10, 414], key: [10, 640] } as Record<'title' | 'index' | 'key', [number, number]>,
  size: { title: 352, subtitle: 72, index: 56, where: 36, notes: 48, hood: 104 },

  /** each numbered lemon is the map's own, this many times bigger */
  lemonScale: 11,
  /** a street's name is repeated once it's this many tiles from the last one */
  streetRepeat: 110,
  /** parks and schools smaller than this (tiles) go unnamed */
  minPark: 110,
  minSchool: 60,

  /**
   * Plugins the poster doesn't draw: the art spots (drawn here as numbered lemons, all ripe), and things
   * that only make sense while someone's playing. A new plugin shows up unless it's listed.
   */
  leaveOut: ['art', 'hunt', 'mike', 'visitors', 'race'] as PluginId[],
  /** the moment it shows (local time; tides, dates and anything by the clock) and its dice */
  clock: '?time=2026-10-15T13:00&seed=7',
};
