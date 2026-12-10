import { useState } from 'react';
import { sounds } from './sounds';

/** The map's own buttons, top right: SPOTS, MAP, IDEA and the sound switch (your rabbit's are in RabbitCorner). */
export function HudButtons({ touch, open, mapOpen, onSpots, onMap, onIdea }: {
  touch: boolean;
  /** which of SPOTS and IDEA is open, if either */
  open: 'spots' | 'idea' | null;
  mapOpen: boolean;
  onSpots(): void;
  onMap(): void;
  onIdea(): void;
}) {
  const [muted, setMuted] = useState(sounds.isMuted());
  return (
    <div className="hud-buttons">
      <button className="hud-spots" onClick={() => { sounds.confirm(); onSpots(); }} aria-pressed={open === 'spots'}>
        ★ SPOTS {!touch && <kbd>T</kbd>}
      </button>
      <button onClick={onMap} aria-pressed={mapOpen}>
        MAP {!touch && <kbd>M</kbd>}
      </button>
      <button
        className="hud-idea"
        onClick={() => { sounds.confirm(); onIdea(); }}
        aria-pressed={open === 'idea'}
        aria-label="Suggest something to add to the Garden in Sound"
      >
        {touch ? '✿' : '✿ IDEA'}
      </button>
      <button
        onClick={() => {
          sounds.setMuted(!muted);
          setMuted(!muted);
        }}
        aria-label={muted ? 'Unmute sound' : 'Mute sound'}
      >
        {muted ? '♪ OFF' : '♪ ON'}
      </button>
    </div>
  );
}
