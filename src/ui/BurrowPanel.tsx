import { BURROW } from '../content/burrow';
import { monthYear, type Badge } from '../game/burrow';
import { tokenUrl } from '../game/tokens';

/**
 * Your burrow, over the rabbit corner (BURROW): a shelf with a badge for every hunt you finished, and faint
 * outlines for the one that's on and the ones you missed. Which go on it: `shelf` (src/game/burrow.ts).
 */
export function BurrowPanel({ badges, onClose }: { badges: Badge[]; onClose(): void }) {
  return (
    <div className="rabbit-list burrow" role="group" aria-label="Your burrow">
      <p className="burrow-title">{BURROW.title}</p>
      <p className="burrow-intro">{BURROW.intro}</p>
      <ul className="burrow-shelf">
        {badges.map((b) => (
          <li key={b.hunt.id} className={`is-${b.state}`}>
            <img src={tokenUrl(b.hunt.badge)} alt={b.state === 'earned' ? b.hunt.medal : ''} />
            <b>{b.hunt.title.toUpperCase()}</b>
            <small>{b.state === 'earned' ? `${BURROW.earned} ${monthYear(b.at!)}` : b.state === 'on' ? BURROW.on : BURROW.missed}</small>
          </li>
        ))}
        {/* empty spots, so the shelf board runs the whole width */}
        {Array.from({ length: (3 - (badges.length % 3)) % 3 }, (_, i) => (
          <li key={`empty-${i}`} className="is-empty" aria-hidden="true" />
        ))}
      </ul>
      <button onClick={onClose}>CLOSE</button>
    </div>
  );
}
