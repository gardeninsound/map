/**
 * Everyone and everything on the island, by a stable id: the one list of the art layer's plugins.
 * App hands `pluginList(island)` to `CityGame` (in this order: it's the draw and {A} order) and
 * never names a plugin itself, so **a new character is a line here, not a change to App.tsx**.
 *
 * The ids are the names a link or a test uses: `?open=crow` presses {A} on the crow's own target
 * (the snack crow, not some street crow), and in dev each plugin is `window.__<id>`.
 */
import type { CityGame, CityPlugin, Npc, Target } from '../../city';
import { locations } from '../../content/locations';
import { ArcadeDoor } from './arcadeDoor';
import { ArtSpots } from './artSpots';
import { BigCup } from './bigCup';
import { PowerBox } from './powerBox';
import { BikeRace } from './bikeRace';
import { Busker } from './busker';
import { Chicken } from './chicken';
import { ChickenBoxing } from './chickenBoxing';
import { Crow } from './crow';
import { Dinos } from './dinos';
import { Flock } from './flock';
import { ForestMaze } from './forestMaze';
import { Garden } from './garden';
import { Ham } from './ham';
import { HuntPlugin } from './hunt';
import { isSwitched, type Switch } from '../../net/switches';
import { LunaPark } from './lunaPark';
import { Mermaids } from './mermaids';
import { MikeHello } from './mikeHello';
import { Pegasus } from './pegasus';
import { Ponies } from './ponies';
import { Rowboat } from './rowboat';
import { Seal } from './seal';
import { Squirrels } from './squirrels';
import { Viewfinders } from './viewfinders';
import { TideSign } from './tideSign';
import { Visitors } from './visitors';

export type IslandOptions = {
  /** null: walk alone (`?solo`), no other rabbits */
  visitors: ConstructorParameters<typeof Visitors> | null;
};

/**
 * Every plugin, by id. Add a new one here, in the order it should draw and answer {A}. It's also
 * the order they change the map when they start (src/city/world/edit.ts), which matters where one
 * uses another's ground: the garden clears its trees before the squirrels look for park trees to
 * hide in, and the mermaids come after the rowboat (Marina sits by its dock).
 */
export function createIsland({ visitors }: IslandOptions) {
  const art = new ArtSpots(locations);
  const rowboat = new Rowboat();
  return {
    garden: new Garden(),
    art,
    cup: new BigCup(art),
    powerBox: new PowerBox(art),
    dinos: new Dinos(),
    seal: new Seal(),
    arcadeDoor: new ArcadeDoor(),
    luna: new LunaPark(),
    busker: new Busker(),
    crow: new Crow(),
    flock: new Flock(),
    squirrels: new Squirrels(),
    chicken: new Chicken(),
    pegasus: new Pegasus(),
    ham: new Ham(),
    race: new BikeRace(),
    rowboat,
    mermaids: new Mermaids(rowboat),
    viewfinders: new Viewfinders(),
    tides: new TideSign(),
    ponies: new Ponies(),
    maze: new ForestMaze(),
    boxing: new ChickenBoxing(),
    /** the hunt that's on, if any (src/content/hunts.ts): its next find glints at its place */
    hunt: new HuntPlugin(),
    /** Mike's hello when you press start (App calls `mike.greet()`) */
    mike: new MikeHello(),
    visitors: visitors ? new Visitors(...visitors) : null,
  };
}

export type Island = ReturnType<typeof createIsland>;
export type PluginId = keyof Island;

/** the plugins, in order, for `CityGame` */
export const pluginList = (island: Island): CityPlugin[] => Object.values(island).filter((p): p is NonNullable<typeof p> => p !== null);

/**
 * Hand the switches from /admin/ to every plugin that has some (`Switched`, src/net/switches.ts). App calls
 * this when they arrive and once a minute after, so dates pass on time. True when one changed something the
 * page shows.
 */
export function applySwitches(island: Island, switches: Switch[]): boolean {
  let changed = false;
  for (const p of pluginList(island)) if (isSwitched(p)) changed = p.setSwitches(switches) || changed;
  return changed;
}

/** each plugin's id (for counting what people open, src/net/counts.ts) */
export const pluginIds = (island: Island): Map<CityPlugin, string> =>
  new Map(Object.entries(island).flatMap(([id, p]) => (p ? [[p as CityPlugin, id] as const] : [])));

/** dev test hooks: `window.__<id>` for each plugin */
export const devHooks = (island: Island): Record<string, unknown> => Object.fromEntries(Object.entries(island).map(([id, p]) => [`__${id}`, p]));

/** the plugin with this id (any case: links come lowercased), or undefined when no plugin has it */
export function pluginById(island: Island, id: string): CityPlugin | undefined {
  const key = Object.keys(island).find((k) => k.toLowerCase() === id.toLowerCase()) as PluginId | undefined;
  return (key && island[key]) || undefined;
}

/**
 * A plugin's own targets, out of everything you could press {A} on: the ones it lists itself, and
 * its character (a plugin with an `npc`, like the crow, chicken and Ham) when it's around to talk.
 */
export function targetsOf(plugin: CityPlugin, game: Pick<CityGame, 'allTargets'>): Target[] {
  const all = game.allTargets();
  const own = new Set((plugin.targets?.(game as CityGame) ?? []).map((t) => t.key));
  const npc = (plugin as { npc?: Npc }).npc;
  return all.filter((t) => own.has(t.key) || (npc !== undefined && t.npc === npc));
}
