/**
 * Switches, from the site's side (the rules: relay/src/switches.ts). Mike and Jim set them on /admin/
 * beside the notice board; the site reads them with the board (src/net/board.ts) and each feature that
 * has a switch asks `decide()`. No switch: the feature's own code decides. `?on=key` / `?off=key` beat both.
 *
 * KNOWN_SWITCHES is what /admin/ offers: every hunt, so far. A new feature with a switch adds itself here.
 */
import { HUNTS, type Hunt } from '../content/hunts';
import { urlSwitches, type Switch } from '../../relay/src/switches';

export type { Switch } from '../../relay/src/switches';
export { decide, switchOn } from '../../relay/src/switches';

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

export const KNOWN_SWITCHES: KnownSwitch[] = HUNTS.map((h) => ({ key: huntKey(h), label: `${h.title} (treasure hunt)`, byDefault: huntDefault(h) }));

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
