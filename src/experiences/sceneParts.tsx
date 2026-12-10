import type { PointerEvent, Ref } from 'react';
import { SPEEDS, indexAt, positionOf, yearMarks } from './boxLapse';

/**
 * The pieces the photo scenes share (WallTurns, PowerBoxLapse), and that /admin/design/ shows with made-up data.
 * Styles: "Scenes" in src/styles.css.
 */

export const monthYear = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }).toUpperCase();

/** The bar across the top of a scene: title and place, version count and date. */
export function SceneBar({ title, where, at, total, date, quiet = false }: { title: string; where: string; at: number; total: number; date: string; quiet?: boolean }) {
  return (
    <header className="scene-bar">
      <div>
        <h2 className="scene-title">{title}</h2>
        <p className="scene-where">{where}</p>
      </div>
      <div className="scene-counter" aria-live={quiet ? 'off' : 'polite'}>
        <span className="scene-count">
          № {String(at + 1).padStart(2, '0')}/{total}
        </span>
        <span className="scene-date">{monthYear(date)}</span>
      </div>
    </header>
  );
}

/** Mike pipes up over a scene. */
export function Quip({ line, className = '' }: { line: string; className?: string }) {
  return (
    <div className={`quip ${className}`.trim()} role="status">
      <img src={`${import.meta.env.BASE_URL}sprites/mike-portrait.png`} alt="" />
      <p>{line}</p>
    </div>
  );
}

/** The pink facts over a scene's intro. */
export function StatChips({ items }: { items: string[] }) {
  return (
    <div className="stat-chips">
      {items.map((s) => <span key={s}>{s}</span>)}
    </div>
  );
}

export interface FilmFrame {
  id: string;
  thumb: string;
  color: string;
  date: string;
  video?: boolean;
}

/** A strip of thumbnails, one per version; the shown one ringed in yellow. */
export function Filmstrip({ frames, shown, label, onPick, stripRef }: { frames: FilmFrame[]; shown: number; label: string; onPick(i: number): void; stripRef?: Ref<HTMLDivElement> }) {
  return (
    <div className="filmstrip" ref={stripRef} role="listbox" aria-label={label}>
      {frames.map((a, i) => (
        <button
          key={a.id}
          role="option"
          aria-selected={i === shown}
          className={i === shown ? 'on' : i < shown ? 'past' : ''}
          style={{ background: a.color }}
          onClick={() => onPick(i)}
          aria-label={`Version ${i + 1}, ${monthYear(a.date)}`}
        >
          <img src={a.thumb} alt="" loading="lazy" />
          {a.video && <span className="film-badge">▶</span>}
        </button>
      ))}
    </div>
  );
}

/** The time-lapse's timeline: a tick per version, the year each starts, a knob to drag. */
export function Timeline({ dates, at, label, onScrub }: { dates: string[]; at: number; label: string; onScrub(i: number): void }) {
  const n = dates.length;
  const years = yearMarks(dates);
  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    onScrub(indexAt((e.clientX - r.left) / r.width, n));
  };
  return (
    <div
      className="box-timeline"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={1}
      aria-valuemax={n}
      aria-valuenow={at + 1}
      aria-valuetext={`Version ${at + 1}, ${monthYear(dates[at] ?? '')}`}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        scrub(e);
      }}
      onPointerMove={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) scrub(e);
      }}
    >
      <div className="box-track">
        {dates.map((_, i) => (
          <span key={i} className={i === at ? 'box-tick on' : i < at ? 'box-tick past' : 'box-tick'} style={{ left: `${positionOf(i, n) * 100}%` }} />
        ))}
        <span className="box-knob" style={{ left: `${positionOf(at, n) * 100}%` }} />
      </div>
      {years.map((m) => (
        <span key={m.label} className="box-year" style={{ left: `${positionOf(m.index, n) * 100}%` }}>
          {m.label}
        </span>
      ))}
    </div>
  );
}

/** SLOW / FAST / BLUR. */
export function SpeedButtons({ speed, label, onPick }: { speed: number; label: string; onPick(i: number): void }) {
  return (
    <div className="box-speeds" role="group" aria-label={label}>
      {SPEEDS.map((s, i) => (
        <button key={s.label} aria-pressed={i === speed} onClick={() => onPick(i)}>
          {s.label}
        </button>
      ))}
    </div>
  );
}
