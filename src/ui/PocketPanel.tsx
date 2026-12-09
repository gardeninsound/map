import { useEffect, useState } from 'react';
import type { Hunt } from '../content/hunts';
import { progress } from '../game/hunt';
import { myPocket, onPocket, thingId } from '../game/pocket';

/** your pocket's count for the corner button: "2/5" */
export function usePocket() {
  const [pocket, setPocket] = useState(myPocket);
  useEffect(() => onPocket(setPocket), []);
  return pocket;
}

/**
 * Your pocket, over the rabbit corner (POCKET): the hunt that's on, what you've found (the rest as ???),
 * and the hint to the next place, or the prize once it's all found.
 */
export function PocketPanel({ hunt, onClose }: { hunt: Hunt; onClose(): void }) {
  const pocket = usePocket();
  const p = progress(hunt, pocket);
  return (
    <div className="rabbit-list pocket" role="group" aria-label="Your pocket">
      <p className="pocket-title">{hunt.title.toUpperCase()}</p>
      <ul className="pocket-things">
        {hunt.finds.map((f) => (
          <li key={f.id} className={pocket[thingId(hunt.id, f.id)] ? 'is-found' : ''}>
            {pocket[thingId(hunt.id, f.id)] ? `✦ ${f.thing}` : '· ? ? ?'}
          </li>
        ))}
      </ul>
      {p.done ? (
        <p className="pocket-hint">
          <b>ALL FOUND!</b> You got {hunt.prize}.
        </p>
      ) : (
        <p className="pocket-hint">
          <b>{p.found.length ? 'NEXT' : 'START HERE'}</b> {p.hint}
        </p>
      )}
      <button onClick={onClose}>CLOSE</button>
    </div>
  );
}
