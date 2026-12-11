/**
 * Save my rabbit: your pocket (hunt finds, badges) kept on the relay under a save code, so it follows you to
 * another device. No accounts: the code is the key. Anyone with it can read the pocket and add to it, which is
 * harmless (finds and badges, nothing personal). Pockets merge (everything in either, at its first finding), so
 * saving never loses anything. Your rabbit's look rides along too: one number (src/game/look.ts's `lookCode`) and when
 * it was picked; the newest pick wins.
 *
 * Pure (no Workers imports): the site uses the same rules (src/game/pocket.ts, src/net/saves.ts). Tested in
 * saves.test.ts; the storage is src/savedPocket.ts.
 */

/** a pocket: thing id (`<kind>:<id>`) → when it was first found (ISO) */
export type Pocket = Record<string, string>;

const THING = /^[\w-]{1,40}:[\w-]{1,60}$/;
/** at most this many things in one pocket */
export const POCKET_LIMIT = 1000;

/** a pocket from anywhere (a saved string's JSON, a request body), read leniently: anything odd is left out */
export function cleanPocket(v: unknown): Pocket {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return {};
  const ok = Object.entries(v).filter(([k, at]) => THING.test(k) && typeof at === 'string' && at.length <= 40 && !Number.isNaN(Date.parse(at)));
  return Object.fromEntries(ok.slice(0, POCKET_LIMIT));
}

/** your rabbit's look in a save: its number on the wire (fur × 256 + scarf × 16 + hat) and when it was picked (ISO) */
export type SavedLook = { code: number; at: string };

/** a look from anywhere, read leniently: null unless it's a small whole number with a date */
export function cleanLook(v: unknown): SavedLook | null {
  const l = v as Partial<SavedLook> | null;
  if (!l || typeof l !== 'object' || !Number.isInteger(l.code) || l.code! < 0 || l.code! > 0xffff) return null;
  if (typeof l.at !== 'string' || l.at.length > 40 || Number.isNaN(Date.parse(l.at))) return null;
  return { code: l.code!, at: l.at };
}

/** two looks as one: the one picked last (either may be missing) */
export const newerLook = (a: SavedLook | null, b: SavedLook | null): SavedLook | null =>
  !a ? b : !b ? a : Date.parse(b.at) > Date.parse(a.at) ? b : a;

/** two pockets as one: everything in either, each at its first finding */
export const mergePockets = (a: Pocket, b: Pocket): Pocket =>
  Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, [a[k], b[k]].filter(Boolean).sort()[0]!]));

// a save code: a West Seattle thing, a West Seattle place, four digits ("FERN-ALKI-4821"): 32 × 32 × 10,000
const THINGS = ['FERN', 'CEDAR', 'MOSS', 'OTTER', 'HERON', 'CROW', 'GULL', 'SEAL', 'ORCA', 'KELP', 'CLAM', 'CRAB', 'MAPLE', 'ALDER', 'SALAL', 'TIDE', 'FERRY', 'LEMON', 'BEAR', 'RABBIT', 'PONY', 'HAM', 'DUCK', 'FROG', 'FOX', 'MOON', 'FOG', 'PIER', 'CONE', 'KITE', 'SHELL', 'ACORN'];
const PLACES = ['ALKI', 'ADMIRAL', 'DELRIDGE', 'ARBOR', 'GENESEE', 'JUNCTION', 'LINCOLN', 'SCHMITZ', 'MORGAN', 'FAUNTLEROY', 'HIGHPOINT', 'SEAVIEW', 'BEACH', 'LUNA', 'HIAWATHA', 'CAMP', 'LONG', 'PIGEON', 'HARBOR', 'SPOKANE', 'OREGON', 'ALASKA', 'EDMUNDS', 'FINDLAY', 'GRAHAM', 'HOLDEN', 'MYERS', 'ROXHILL', 'SHOREWOOD', 'GATEWOOD', 'FAIRMOUNT', 'BROOKS'];
export const CODE = /^[A-Z]{2,12}-[A-Z]{2,12}-\d{4}$/;

/** a new save code; `rand` gives 0 ≤ n < 1 (the relay passes crypto's) */
export function makeCode(rand: () => number): string {
  const pick = <T>(list: T[]) => list[Math.floor(rand() * list.length)]!;
  return `${pick(THINGS)}-${pick(PLACES)}-${String(Math.floor(rand() * 10_000)).padStart(4, '0')}`;
}

/** what someone typed → a save code, or null: any case, spaces or dashes between the parts */
export function readCode(typed: string): string | null {
  const code = typed.trim().toUpperCase().replace(/[\s_.]+/g, '-').replace(/-+/g, '-');
  return CODE.test(code) ? code : null;
}
