import { useEffect, useRef, useState } from 'react';
import { buttonLabel, input, isTouch, withButtons } from '../../city';
import { lunaRideWords } from '../../content/lunaPark';
import { sounds as sfx } from '../../ui/sounds';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
/** how long the "drag to look around" hint stays on a touch screen */
const TOUCH_HINT_MS = 6000;

/** what a ride scene offers the screen around it (FigureEightScene, GiantWhirlScene) */
export interface RideScene {
  restart(): void;
  dispose(): void;
}

/**
 * The screen around one of Luna Park's rides: the scene, its title bar with LEAVE, the hint while riding and,
 * at the end, ride again or leave. {A} rides again at the end, {B} goes back to the map. With reduced motion
 * the scene watches from the boardwalk (`watch`). On a touch screen the end offers a RIDE AGAIN button, and the
 * hint shows for the first few seconds.
 */
export function LunaRide({
  onExit,
  script,
  label,
  doneName,
  makeScene,
}: {
  onExit(): void;
  script: { title: string; where: string; again: string };
  label: string;
  doneName: string;
  makeScene(host: HTMLDivElement, onFinished: () => void, watch: boolean): RideScene;
}) {
  const host = useRef<HTMLDivElement>(null);
  const scene = useRef<RideScene | null>(null);
  const [done, setDone] = useState(false);
  const [hint, setHint] = useState(true);
  const watch = useRef(reducedMotion()).current;
  const touch = isTouch();

  useEffect(() => {
    const s = makeScene(host.current!, () => setDone(true), watch);
    scene.current = s;
    return () => s.dispose();
  }, [watch, makeScene]);

  useEffect(() => {
    if (!touch) return;
    const t = setTimeout(() => setHint(false), TOUCH_HINT_MS);
    return () => clearTimeout(t);
  }, [touch]);

  const again = () => {
    sfx.confirm();
    scene.current?.restart();
    setDone(false);
  };
  const leave = () => {
    sfx.back();
    input.clear();
    onExit();
  };

  const state = useRef({ done, again, leave });
  state.current = { done, again, leave };
  useEffect(
    () =>
      input.on((b) => {
        if (b === 'a') {
          input.consume('a');
          if (state.current.done) state.current.again();
        } else if (b === 'b') {
          input.consume('b');
          state.current.leave();
        }
      }),
    [],
  );

  return (
    <div className="scene park-scene luna-ride">
      <div ref={host} className="park-stage" aria-label={label} />
      <header className="scene-bar park-bar">
        <div>
          <h2 className="scene-title">{script.title}</h2>
          <p className="scene-where">{script.where}</p>
        </div>
        <button className="park-leave" onClick={leave}>
          LEAVE{!touch && <> <kbd>{buttonLabel('b')}</kbd></>}
        </button>
      </header>
      {!done && hint && <p className="cup-hint">{watch ? lunaRideWords.watch : lunaRideWords.drag}</p>}
      {done && touch && (
        <div className="nearby park-prompt luna-again">
          <div className="nearby-name">{doneName}</div>
          <button className="luna-again-button" onClick={again}>
            {lunaRideWords.rideAgain}
          </button>
        </div>
      )}
      {done && !touch && (
        <div className="nearby park-prompt luna-again" onClick={again}>
          <div className="nearby-name">{doneName}</div>
          <div className="nearby-hint">{withButtons(script.again)}</div>
        </div>
      )}
    </div>
  );
}
