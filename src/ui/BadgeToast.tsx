import { useEffect, useState } from 'react';
import { BADGE_WORDS, type BadgeDef } from '../content/badges';
import { onBadge } from '../game/badges';
import { tokenUrl } from '../game/tokens';

/** how long the card stays up (ms) */
export const TOAST_FOR = 6000;

/**
 * "New badge!": a card at the top of the screen when a plugin calls `earn()` (src/game/badges.ts), with the
 * badge's art, name and line. It doesn't stop play; clicking it opens your burrow.
 */
export function BadgeToast({ onOpen }: { onOpen(): void }) {
  const [def, setDef] = useState<BadgeDef | null>(null);
  useEffect(() => onBadge(setDef), []);
  useEffect(() => {
    if (!def) return;
    const t = setTimeout(() => setDef(null), TOAST_FOR);
    return () => clearTimeout(t);
  }, [def]);
  if (!def) return null;
  return (
    <button
      className="badge-toast"
      role="status"
      onClick={() => {
        setDef(null);
        onOpen();
      }}
    >
      <img src={tokenUrl(def.token)} alt="" />
      <span>
        <small>{BADGE_WORDS.newBadge}</small>
        <b>{def.name.toUpperCase()}</b>
        <span className="badge-toast-line">{def.earned}</span>
        <small className="badge-toast-more">{BADGE_WORDS.toast}</small>
      </span>
    </button>
  );
}
