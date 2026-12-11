import { useEffect, useRef, useState } from "react";
import { BURROW } from "../content/burrow";
import { BADGE_WORDS, type BadgeKind } from "../content/badges";
import { monthYear, type Badge } from "../game/burrow";
import type { ShelfBadge } from "../game/badges";
import { tokenUrl, type TokenKey } from "../game/tokens";
import { SaveBox } from "./SaveBox";
import type { SaveState } from "./useSave";

/** one badge on a shelf; `state` is its class: earned, on (the hunt that's on), missed, or not (not earned yet) */
type Spot = {
  key: string;
  token: TokenKey;
  name: string;
  state: string;
  alt: string;
  under: string;
};

/**
 * Your burrow, over the rabbit corner (BURROW): a shelf per kind of badge. Hunts: a badge for every hunt you
 * finished, outlines for the one that's on and the ones you missed (`shelf`, src/game/burrow.ts). Places and
 * doings: every badge, an outline with its hint and progress until you earn it (`badgeShelf`, src/game/badges.ts).
 */
export function BurrowPanel({
  hunts,
  others,
  save,
  onClose,
}: {
  hunts: Badge[];
  others: ShelfBadge[];
  /** save my rabbit */ save?: SaveState;
  onClose(): void;
}) {
  const huntSpots: Spot[] = hunts.map((b) => ({
    key: `hunt-${b.hunt.id}`,
    token: b.hunt.badge,
    name: b.hunt.title,
    state: b.state,
    alt: b.state === "earned" ? b.hunt.medal : "",
    under:
      b.state === "earned"
        ? `${BURROW.earned} ${monthYear(b.at!)}`
        : b.state === "on"
          ? BURROW.on
          : BURROW.missed,
  }));
  const of = (kind: BadgeKind): Spot[] =>
    others
      .filter((b) => b.def.kind === kind)
      .map((b) => ({
        key: `badge-${b.def.id}`,
        token: b.def.token,
        name: b.def.name,
        state: b.at ? "earned" : "not",
        alt: b.at ? b.def.name : "",
        under: b.at
          ? `${BURROW.earned} ${monthYear(b.at)}`
          : `${b.def.hint}${b.progress ? ` ${b.progress.have}/${b.progress.of}` : ""}`,
      }));
  const rows: [string, Spot[]][] = [
    [BADGE_WORDS.rows.hunt, huntSpots],
    [BADGE_WORDS.rows.place, of("place")],
    [BADGE_WORDS.rows.doing, of("doing")],
  ];

  // ▼ MORE at the bottom while some of the burrow is below the fold (phone scrollbars don't show)
  const box = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const look = () => {
    const b = box.current;
    if (b) setMore(b.scrollTop + b.clientHeight < b.scrollHeight - 8);
  };
  useEffect(() => {
    look();
    const b = box.current;
    if (!b || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(look);
    ro.observe(b);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      className="rabbit-list burrow"
      role="group"
      aria-label="Your burrow"
      ref={box}
      onScroll={look}
    >
      <p className="burrow-title">{BURROW.title}</p>
      <p className="burrow-intro">{BURROW.intro}</p>
      {rows
        .filter(([, spots]) => spots.length)
        .map(([title, spots]) => (
          <section key={title} className="burrow-row" aria-label={title}>
            <p className="burrow-row-title">{title}</p>
            <ul className="burrow-shelf">
              {spots.map((s) => (
                <li key={s.key} className={`is-${s.state}`}>
                  <img src={tokenUrl(s.token)} alt={s.alt} />
                  <b>{s.name.toUpperCase()}</b>
                  <small>{s.under}</small>
                </li>
              ))}
              {/* empty spots, so the shelf board runs the whole width */}
              {Array.from({ length: (3 - (spots.length % 3)) % 3 }, (_, i) => (
                <li
                  key={`empty-${i}`}
                  className="is-empty"
                  aria-hidden="true"
                />
              ))}
            </ul>
          </section>
        ))}
      {save && <SaveBox save={save} />}
      <button onClick={onClose}>CLOSE</button>
      {more && (
        <button
          className="burrow-more"
          aria-label="Scroll down"
          onClick={() =>
            box.current?.scrollBy({
              top: box.current.clientHeight * 0.8,
              behavior: "smooth",
            })
          }
        >
          {BURROW.more}
        </button>
      )}
    </div>
  );
}
