import { useEffect, type ReactNode } from 'react';
import { input } from '../city';
import { sounds as sfx } from './sounds';
import { FlyingRabbits } from './FlyingRabbits';
import { TitleFerns } from './TitleFerns';

/** `board`: what's on the island now (ui/Crier.tsx `BoardCard`), between the words and PRESS START */
export function TitleScreen({ onStart, board }: { onStart(): void; board?: ReactNode }) {
  useEffect(
    () =>
      input.on((b) => {
        if (b === 'a' || b === 'start') {
          input.consume(b);
          sfx.confirm();
          onStart();
        }
      }),
    [onStart],
  );

  return (
    <div className="title">
      <div className="title-sky" aria-hidden>
        {Array.from({ length: 24 }, (_, i) => (
          <span key={i} className="star" style={{ left: `${(i * 37) % 100}%`, top: `${(i * 53) % 60}%`, animationDelay: `${(i % 7) * 0.4}s` }} />
        ))}
        <FlyingRabbits />
      </div>
      <div className="title-card">
        <p className="title-kicker">Galapagos West Seattle</p>
        <h1 className="title-logo">
          GARDEN
          <br />
          IN SOUND
        </h1>
        <p className="title-sub">Social infrastructure is our best ballast. Ta-Da!</p>
        {board}
        <button className="title-start" autoFocus onClick={() => { sfx.confirm(); onStart(); }}>
          <span className="title-caret">▶</span> PRESS START
        </button>
        <p className="title-keys">
          Arrows / WASD walk · Shift runs · Space looks · M map · T art spots
        </p>
      </div>
      <div className="title-front" aria-hidden>
        <TitleFerns />
        <FlyingRabbits front />
      </div>
    </div>
  );
}
