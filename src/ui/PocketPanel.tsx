import { useEffect, useState } from 'react';
import { endsWords, type Hunt } from '../content/hunts';
import { now } from '../city';
import { daysLeft, progress } from '../game/hunt';
import { myPocket, onPocket, thingId } from '../game/pocket';
import { tokenUrl } from '../game/tokens';
import { BURROW } from '../content/burrow';

/** your pocket's count for the corner button: "2/5" */
export function usePocket() {
  const [pocket, setPocket] = useState(myPocket);
  useEffect(() => onPocket(setPocket), []);
  return pocket;
}

/**
 * Your pocket, over the rabbit corner (POCKET): the hunt that's on, its tokens (the ones not found yet
 * as silhouettes), and the hint to the next place, or its medal once they're all found.
 */
export function PocketPanel({ hunt, onClose }: { hunt: Hunt; onClose(): void }) {
  const pocket = usePocket();
  const p = progress(hunt, pocket);
  const left = daysLeft(hunt, now());
  return (
    <div className="rabbit-list pocket" role="group" aria-label="Your pocket">
      <p className="pocket-title">
        {hunt.title.toUpperCase()}
        {left !== null && <span className="pocket-ends">{endsWords(left)}</span>}
      </p>
      <ul className="pocket-tokens">
        {hunt.finds.map((f) => {
          const got = !!pocket[thingId(hunt.id, f.id)];
          return (
            <li key={f.id} className={got ? 'is-found' : ''} title={got ? f.thing : 'not found yet'}>
              <img src={tokenUrl(f.token)} alt={got ? f.thing : 'not found yet'} />
            </li>
          );
        })}
      </ul>
      {p.done ? (
        <p className="pocket-hint pocket-medal">
          <img src={tokenUrl(hunt.badge)} alt="" />
          <span>
            <b>{hunt.medal.toUpperCase()}</b> All {hunt.finds.length} found! {BURROW.inPocket}
          </span>
        </p>
      ) : (
        <p className="pocket-hint">
          <b>{p.found.length ? `${p.found.length}/${hunt.finds.length} · NEXT` : 'START HERE'}</b> {p.hint}
        </p>
      )}
      <button onClick={onClose}>CLOSE</button>
    </div>
  );
}
