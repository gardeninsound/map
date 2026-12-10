/**
 * Switches, from the site's side (the rules: relay/src/switches.ts). Mike and Jim set them on /admin/
 * beside the notice board; the site reads them with the board (src/net/board.ts, again every few minutes).
 * No switch: the feature's own code decides. `?on=key` / `?off=key` beat both.
 *
 * A new feature with a switch, in two steps:
 * 1. add its entry to KNOWN_SWITCHES below (what /admin/ offers);
 * 2. its plugin is `Switched`: `setSwitches(switches)` asks `decide(key, itsDefault, switches, now(), location.search)`.
 *    App hands every plugin the switches when they arrive and once a minute after (applySwitches,
 *    src/game/plugins/index.ts), so it also notices its dates passing. Nothing to add to App.tsx.
 * The hunt plugin is the worked example (src/game/plugins/hunt.ts).
 */
import { HUNTS, type Hunt } from '../content/hunts';
import { decide, urlSwitches, type Switch } from '../../relay/src/switches';

export type { Switch } from '../../relay/src/switches';
export { decide, switchOn, whenMs, within } from '../../relay/src/switches';

/** a plugin with switches (step 2 above) */
export interface Switched {
  /** the switches as they are now: decide again (the time may have moved on too); true when something the page shows changed */
  setSwitches(switches: Switch[]): boolean;
}

export const isSwitched = (p: unknown): p is Switched => typeof (p as Partial<Switched> | null)?.setSwitches === 'function';

export type KnownSwitch = {
  key: string;
  /** what it turns on, for /admin/ */
  label: string;
  /** what the code says with no switch, in words for /admin/ */
  byDefault: string;
};

const huntKey = (h: Hunt) => `hunt:${h.id}`;
const day = (iso: string) => iso.slice(0, 10);

/** what a hunt's own code says, in words: "off (not ready)", "on", "on from 2027-01-10 to 2027-02-28" */
function huntDefault(h: Hunt): string {
  if (!h.ready) return 'off (not ready yet)';
  if (!h.starts && !h.ends) return 'on';
  return `on${h.starts ? ` from ${day(h.starts)}` : ''}${h.ends ? ` until ${day(h.ends)}` : ''}`;
}

/** what /admin/ offers: every hunt, then the other features; a new feature's switch is a line here */
export const KNOWN_SWITCHES: KnownSwitch[] = [
  ...HUNTS.map((h) => ({ key: huntKey(h), label: `${h.title} (treasure hunt)`, byDefault: huntDefault(h) })),
  // 'save' is SAVE_SWITCH in src/net/saves.ts (not imported here: that file needs the relay's address)
  { key: 'save', label: 'Save my rabbit (a save code in the burrow; needs the relay deployed with /save)', byDefault: 'off' },
  {
    key: 'talk',
    label: "Talking between rabbits: Q and the SAY fan, quick replies, who's talking, off-screen arrows (?fan tries it)",
    byDefault: 'off',
  },
];

/** the talking tools' switch: the SAY fan and Q, quick replies, who's talking, off-screen arrows */
export const TALK_SWITCH = 'talk';

/**
 * Are the talking tools on? `?on=talk` / `?off=talk` first, then `?fan` (the link they were tried out with),
 * then the switch on /admin/; off without one. App reads it for the fan and Q, the Visitors plugin for the rest.
 */
export function talkOn(switches: Switch[], now: number, search = ''): boolean {
  const url = urlSwitches(search).get(TALK_SWITCH);
  if (url !== undefined) return url;
  if (new URLSearchParams(search).has('fan')) return true;
  return decide(TALK_SWITCH, false, switches, now, search);
}

/**
 * The hunts as the switches have them: the URL (`?on=hunt:spine`), else a switch, else as written. A
 * switch that's on gives the hunt its dates (so the pocket counts down to its end); one that's off
 * keeps it put away.
 */
export function huntsWithSwitches(hunts: Hunt[], switches: Switch[], search = ''): Hunt[] {
  const url = urlSwitches(search);
  return hunts.map((h) => {
    const u = url.get(huntKey(h));
    if (u !== undefined) return { ...h, ready: u, starts: undefined, ends: undefined };
    const s = switches.find((x) => x.key === huntKey(h));
    if (!s) return h;
    return { ...h, ready: s.on, starts: s.starts ?? undefined, ends: s.ends ?? undefined };
  });
}
