import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { artManifest } from '../content/artManifest';
import { BOX_OUT, BOX_SET, boxFramePath, boxFrames, powerBoxWords as words } from '../content/powerBox';
import { buttonLabel, input } from '../city';
import { DialogBox } from '../ui/MikeDialog';
import { sounds as sfx } from '../ui/sounds';
import { SPEEDS, START_SPEED, holdMs, indexAt, positionOf, step, yearMarks } from './boxLapse';
import type { ExperienceProps } from './registry';

const monthYear = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }).toUpperCase();
const frameUrl = (id: string) => `${import.meta.env.BASE_URL}${boxFramePath(id)}`;

/**
 * The Power Box on Fauntleroy as a time-lapse: every front-on photo straightened onto the same
 * frame (`npm run power-box`), stacked, and flipped through fast. {A} plays or pauses, ← → step,
 * ↑ ↓ change the speed, and the timeline drags.
 */
export default function PowerBoxLapse({ location, onExit }: ExperienceProps) {
  const frames = useMemo(() => {
    const dates = new Map((artManifest[BOX_SET] ?? []).map((a) => [a.id, a.date]));
    return boxFrames.map((f) => ({ id: f.id, date: dates.get(f.id) ?? '' }));
  }, []);
  const n = frames.length;
  const marks = useMemo(() => yearMarks(frames.map((f) => f.date)), [frames]);
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<number>(START_SPEED);
  const [intro, setIntro] = useState(true);
  const [loaded, setLoaded] = useState(0);
  const track = useRef<HTMLDivElement>(null);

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

  const handlers = useRef({ go, toggle, faster, onExit, intro });
  handlers.current = { go, toggle, faster, onExit, intro };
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

  // Drag (or tap) the timeline to scrub.
  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    const r = track.current?.getBoundingClientRect();
    if (!r) return;
    setIndex(indexAt((e.clientX - r.left) / r.width, n));
  };
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setPlaying(false);
    scrub(e);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e);
  };

  if (!n) return null;
  const shown = frames[index];
  const stats = [`${n} versions`, `${monthYear(frames[0].date)} – ${monthYear(frames[n - 1].date)}`, location.where];

  return (
    <div className="scene wall-scene box-scene">
      <header className="scene-bar">
        <div>
          <h2 className="scene-title">{words.title}</h2>
          <p className="scene-where">{location.where}</p>
        </div>
        <div className="scene-counter" aria-live={playing ? 'off' : 'polite'}>
          <span className="scene-count">
            № {String(index + 1).padStart(2, '0')}/{n}
          </span>
          <span className="scene-date">{monthYear(shown.date)}</span>
        </div>
      </header>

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

      <div
        className="box-timeline"
        ref={track}
        role="slider"
        tabIndex={0}
        aria-label={words.labels.timeline}
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={index + 1}
        aria-valuetext={`Version ${index + 1}, ${monthYear(shown.date)}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
      >
        <div className="box-track">
          {frames.map((f, i) => (
            <span
              key={f.id}
              className={i === index ? 'box-tick on' : i < index ? 'box-tick past' : 'box-tick'}
              style={{ left: `${positionOf(i, n) * 100}%` }}
            />
          ))}
          <span className="box-knob" style={{ left: `${positionOf(index, n) * 100}%` }} />
        </div>
        {marks.map((m) => (
          <span key={m.label} className="box-year" style={{ left: `${positionOf(m.index, n) * 100}%` }}>
            {m.label}
          </span>
        ))}
      </div>

      <div className="scene-controls">
        <button onClick={() => go(-1)} aria-label="Previous version">◀</button>
        <button className="primary" onClick={toggle} aria-pressed={playing}>
          {playing ? `❚❚ ${words.labels.pause}` : `▶ ${words.labels.play}`} <kbd>{buttonLabel('a')}</kbd>
        </button>
        <button onClick={() => go(1)} aria-label="Next version">▶</button>
        <div className="box-speeds" role="group" aria-label={words.labels.speed}>
          {SPEEDS.map((s, i) => (
            <button key={s.label} aria-pressed={i === speed} onClick={() => { setSpeed(i); setPlaying(true); }}>
              {s.label}
            </button>
          ))}
        </div>
        <button onClick={() => { sfx.back(); onExit(); }}>LEAVE <kbd>{buttonLabel('b')}</kbd></button>
      </div>

      {intro && (
        <div className="scene-dialog">
          <div className="stat-chips">
            {stats.map((s) => <span key={s}>{s}</span>)}
          </div>
          <DialogBox lines={words.intro} onDone={() => { setIntro(false); setPlaying(true); }} />
        </div>
      )}
    </div>
  );
}
