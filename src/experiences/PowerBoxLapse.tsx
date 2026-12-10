import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { artManifest } from '../content/artManifest';
import { BOX_OUT, BOX_SET, boxFramePath, boxFrames, powerBoxWords as words } from '../content/powerBox';
import { buttonLabel, input } from '../city';
import { DialogBox } from '../ui/MikeDialog';
import { sounds as sfx } from '../ui/sounds';
import { SPEEDS, START_SPEED, holdMs, step } from './boxLapse';
import { SceneBar, SpeedButtons, StatChips, Timeline, monthYear } from './sceneParts';
import type { ExperienceProps } from './registry';

const frameUrl = (id: string) => `${import.meta.env.BASE_URL}${boxFramePath(id)}`;

/**
 * The Power Box on Fauntleroy as a time-lapse: every front-on photo straightened onto the same
 * frame (`npm run power-box`), stacked, and flipped through fast. {A} plays or pauses, ← → step,
 * Home / End jump to the first / newest, ↑ ↓ change the speed, and the timeline drags.
 */
export default function PowerBoxLapse({ location, onExit }: ExperienceProps) {
  const frames = useMemo(() => {
    const dates = new Map((artManifest[BOX_SET] ?? []).map((a) => [a.id, a.date]));
    return boxFrames.map((f) => ({ id: f.id, date: dates.get(f.id) ?? '' }));
  }, []);
  const n = frames.length;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(START_SPEED);
  const [intro, setIntro] = useState(true);
  const [loaded, setLoaded] = useState(0);

  // Play: hold each version for its time, then the next (looping, with a rest on the last).
  useEffect(() => {
    if (!playing || intro) return;
    const id = setTimeout(() => setIndex((i) => step(i, n, 1)), holdMs(index, n, SPEEDS[speed].fps));
    return () => clearTimeout(id);
  }, [playing, intro, index, n, speed]);

  const go = useCallback((d: number) => {
    setPlaying(false);
    setIndex((i) => step(i, n, d));
  }, [n]);
  const toggle = useCallback(() => {
    sfx.roll();
    setPlaying((p) => !p);
  }, []);
  const faster = useCallback((d: number) => setSpeed((s) => Math.min(SPEEDS.length - 1, Math.max(0, s + d))), []);

  /** to the first version (0) or the newest (-1), paused */
  const jump = useCallback((to: number) => {
    setPlaying(false);
    setIndex(to < 0 ? n - 1 : to);
  }, [n]);

  const handlers = useRef({ go, toggle, faster, jump, onExit, intro });
  handlers.current = { go, toggle, faster, jump, onExit, intro };
  useEffect(() => {
    const off = input.on((b) => {
      const h = handlers.current;
      if (b === 'b') {
        input.consume('b');
        sfx.back();
        h.onExit();
      } else if (b === 'a' && !h.intro) {
        input.consume('a');
        h.toggle();
      }
    });
    const key = (e: KeyboardEvent) => {
      const h = handlers.current;
      if (h.intro) return;
      if (e.code === 'ArrowRight' || e.code === 'KeyD') h.go(1);
      else if (e.code === 'ArrowLeft' || e.code === 'KeyA') h.go(-1);
      else if (e.code === 'Home') h.jump(0);
      else if (e.code === 'End') h.jump(-1);
      else if (e.code === 'ArrowUp' || e.code === 'KeyW') h.faster(1);
      else if (e.code === 'ArrowDown' || e.code === 'KeyS') h.faster(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', key);
    return () => {
      off();
      window.removeEventListener('keydown', key);
    };
  }, []);

  const scrubTo = (i: number) => {
    setPlaying(false);
    setIndex(i);
  };

  if (!n) return null;
  const shown = frames[index];
  const stats = [`${n} versions`, `${monthYear(frames[0].date)} – ${monthYear(frames[n - 1].date)}`, location.where];

  return (
    <div className="scene wall-scene box-scene">
      <SceneBar title={words.title} where={location.where} at={index} total={n} date={shown.date} quiet={playing} />

      <div className="wall-stage box-stage">
        <div className="box-frame" style={{ aspectRatio: `${BOX_OUT.w} / ${BOX_OUT.h}` }}>
          {frames.map((f, i) => (
            <img
              key={f.id}
              className={i === index ? 'box-version on' : 'box-version'}
              src={frameUrl(f.id)}
              alt={i === index ? `${words.labels.photo}, ${monthYear(f.date)}` : ''}
              aria-hidden={i !== index}
              onLoad={() => setLoaded((c) => c + 1)}
              draggable={false}
            />
          ))}
          {loaded < n && (
            <span className="box-loading">
              {words.labels.loading} {loaded}/{n}
            </span>
          )}
        </div>
      </div>

      <Timeline dates={frames.map((f) => f.date)} at={index} label={words.labels.timeline} onScrub={scrubTo} />

      <div className="scene-controls">
        <button onClick={() => go(-1)} aria-label="Previous version">◀</button>
        <button className="primary" onClick={toggle} aria-pressed={playing}>
          {playing ? `❚❚ ${words.labels.pause}` : `▶ ${words.labels.play}`} <kbd>{buttonLabel('a')}</kbd>
        </button>
        <button onClick={() => go(1)} aria-label="Next version">▶</button>
        <SpeedButtons speed={speed} label={words.labels.speed} onPick={(i) => { setSpeed(i); setPlaying(true); }} />
        <button onClick={() => { sfx.back(); onExit(); }}>LEAVE <kbd>{buttonLabel('b')}</kbd></button>
      </div>

      {intro && (
        <div className="scene-dialog">
          <StatChips items={stats} />
          <DialogBox lines={words.intro} onDone={() => { setIntro(false); setPlaying(true); }} />
        </div>
      )}
    </div>
  );
}
