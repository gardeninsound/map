import { useMemo } from 'react';
import { buildRabbit } from '../city';
import { EMOTES } from '../content/emotes';
import { dress, LOOK_SCARVES, type Look } from '../game/look';
import type { Visitors } from '../game/plugins/visitors';
import { LookPicker } from './LookPicker';
import { PocketPanel, usePocket } from './PocketPanel';
import { BurrowPanel } from './BurrowPanel';
import { shelf } from '../game/burrow';
import { badgeShelf } from '../game/badges';
import { BadgeToast } from './BadgeToast';
import { useSave } from './useSave';
import { now } from '../city';
import { progress } from '../game/hunt';
import type { Hunt } from '../content/hunts';
import { sounds } from './sounds';

export type CornerPanel = 'say' | 'look' | 'rabbits' | 'pocket' | 'burrow' | null;

type Pt = { x: number; y: number };

/**
 * Did a tap at `tap` land on your rabbit, whose feet are at `feet` on screen, drawn `scale` screen px
 * per map px? (A 16 px sprite standing on its feet, with a little slack for thumbs.)
 */
export const hitsRabbit = (tap: Pt, feet: Pt, scale: number) =>
  Math.abs(tap.x - feet.x) < 10 * scale && tap.y > feet.y - 18 * scale && tap.y < feet.y + 6 * scale;

interface Props {
  touch: boolean;
  /** null: walking alone (`?solo`): no SAY, no other rabbits */
  visitors: Visitors | null;
  others: number;
  look: Look;
  onLook(l: Look): void;
  /** which panel is open over the corner (one at a time) */
  panel: CornerPanel;
  onPanel(p: CornerPanel): void;
  /** panels show only while nothing else is open on the map */
  free: boolean;
  /** hop beside another rabbit, from the list */
  onGoTo(id: string): void;
  /** the hunt that's on (POCKET shows it), or null */
  hunt: Hunt | null;
  /** every hunt, with its switch applied (BURROW's shelf) */
  hunts: Hunt[];
  /** save my rabbit in the burrow (its switch, src/net/saves.ts) */
  saveOn?: boolean;
  /** `?fan`: SAY is the ring around your rabbit (App draws it, ui/SayFan.tsx), not a panel here */
  fan?: boolean;
}

/**
 * Your rabbit's own corner, bottom left (the top bar holds the map's things: SPOTS, MAP, IDEA, sound):
 * LOOK (your rabbit, dressed as it is), POCKET (the hunt) and BURROW (your badges; "New badge!" pops up over the map), SAY and "N OTHER RABBITS", each opening its panel above.
 * On touch screens SAY is a round ♥ by the A button instead (TouchPad's corner), and the corner sits
 * above the D-pad.
 */
export function RabbitCorner({ touch, visitors, others, look, onLook, panel, onPanel, free, onGoTo, hunt, hunts, saveOn = false, fan = false }: Props) {
  const me = useMemo(() => dress(buildRabbit(LOOK_SCARVES[look.scarf]), look).down[0]!.toDataURL(), [look]);
  const toggle = (p: Exclude<CornerPanel, null>) => onPanel(panel === p ? null : p);
  const showOthers = !!visitors && others > 0;
  const pocket = usePocket();
  const found = hunt ? progress(hunt, pocket).found.length : 0;
  const huntBadges = shelf(hunts, pocket, now(), hunt?.id ?? null);
  const otherBadges = badgeShelf(pocket);
  const anyBadges = huntBadges.length + otherBadges.length > 0;
  const save = useSave(saveOn);

  return (
    <>
      <div className={`rabbit-corner${touch ? ' is-touch' : ''}`}>
        {free && panel === 'pocket' && hunt && <PocketPanel hunt={hunt} onClose={() => onPanel(null)} />}
        {free && panel === 'burrow' && anyBadges && <BurrowPanel hunts={huntBadges} others={otherBadges} save={saveOn ? save : undefined} onClose={() => onPanel(null)} />}
        {free && panel === 'look' && <LookPicker look={look} onChange={onLook} onClose={() => onPanel(null)} />}
        {free && panel === 'say' && visitors && !fan && (
          <div className="say-picker" role="group" aria-label="Say something">
            {EMOTES.map((e, i) => (
              <button
                key={e.label}
                aria-label={e.label}
                onClick={() => {
                  if (visitors.emote(i)) sounds.pop();
                  onPanel(null);
                }}
              >
                {!touch && <kbd>{i + 1}</kbd>}
                {e.text}
              </button>
            ))}
          </div>
        )}
        {free && panel === 'rabbits' && showOthers && (
          <div className="rabbit-list">
            {visitors.myName && <p className="rabbit-me">YOU ARE <b>{visitors.myName.toUpperCase()}</b></p>}
            <ul>
              {visitors.list().map((r) => (
                <li key={r.id}>
                  <button className="rabbit-go" aria-label={`Go to ${r.name}`} onClick={() => onGoTo(r.id)}>
                    <i style={{ background: r.color }} aria-hidden="true" />
                    <span>
                      {r.name.toUpperCase()}
                      <small>{r.away ? 'looking at something' : (r.street ?? 'off the street')}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <button onClick={() => (visitors.hidden = !visitors.hidden)} aria-pressed={visitors.hidden}>
              {visitors.hidden ? 'SHOW OTHER RABBITS' : 'HIDE OTHER RABBITS'}
            </button>
          </div>
        )}
        <div className="rabbit-corner-buttons">
          <button className="corner-look" onClick={() => toggle('look')} aria-pressed={panel === 'look'} aria-label="Change how your rabbit looks">
            <img src={me} alt="" />
            {!touch && 'LOOK'}
          </button>
          {hunt && (
            <button className="corner-pocket" onClick={() => toggle('pocket')} aria-pressed={panel === 'pocket'} aria-label={`Your pocket: ${found} of ${hunt.finds.length} found`}>
              ✦ {touch ? '' : 'POCKET '}
              {found}/{hunt.finds.length}
            </button>
          )}
          {anyBadges && (
            <button className="corner-burrow" onClick={() => toggle('burrow')} aria-pressed={panel === 'burrow'} aria-label="Your burrow: your badges">
              ⌂{touch ? '' : ' BURROW'}
            </button>
          )}
          {visitors && !touch && (
            <button onClick={() => toggle('say')} aria-pressed={panel === 'say'} aria-label="Say something to other rabbits">
              {fan && <kbd>Q</kbd>}♥ SAY
            </button>
          )}
          {showOthers && (
            <button className="hud-visitors" aria-live="polite" aria-expanded={panel === 'rabbits'} onClick={() => toggle('rabbits')}>
              {touch ? `${others} HERE` : others === 1 ? '1 OTHER RABBIT HERE' : `${others} OTHER RABBITS HERE`}
              {visitors.hidden && ' (HIDDEN)'}
            </button>
          )}
        </div>
      </div>
      <BadgeToast onOpen={() => onPanel('burrow')} />
      {visitors && touch && (
        <button className="corner-say" onClick={() => toggle('say')} aria-pressed={panel === 'say'} aria-label="Say something to other rabbits">
          ♥
        </button>
      )}
    </>
  );
}
