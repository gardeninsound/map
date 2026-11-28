import { useEffect, useRef, useState } from 'react';
import { input, isTouch, today, withButtons } from '../../city';
import { downtownView } from '../../content/viewfinders';
import { sounds } from '../../ui/sounds';
import { BackButton, useCabinet } from '../cabinet';
import { clampPan, LANDMARKS, PANO_H, PANO_W, paintSkyline, VIEW_SECONDS } from './skyline';

/** px a second the arrow keys pan at (panorama pixels) */
const PAN_SPEED = 140;

/**
 * Looking through the viewfinder at Duwamish Head: downtown Seattle across Elliott Bay, a pixel
 * panorama (skyline.ts) seen through the two round lenses. ← → or drag to look along it. A
 * quarter buys VIEW_SECONDS; then the shutter clicks shut and {A} drops in another. {B} leaves.
 */
export default function Viewfinder({ onExit }: { onExit(): void }) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const [left, setLeft] = useState(VIEW_SECONDS);
  const [shut, setShut] = useState(false);
  const state = useRef({ pan: 0, left: VIEW_SECONDS, shut: false, drag: null as number | null, vw: 300 });

  const coin = () => {
    sounds.coin();
    state.current.left = VIEW_SECONDS;
    state.current.shut = false;
    setShut(false);
    setLeft(VIEW_SECONDS);
  };
  const leave = useCabinet({ onExit, result: () => ({ score: 0, best: 0 }), onA: () => state.current.shut && coin() });

  useEffect(() => {
    const pano = document.createElement('canvas');
    pano.width = PANO_W;
    pano.height = PANO_H;
    const pctx = pano.getContext('2d')!;
    const canvas = view.current!;
    const ctx = canvas.getContext('2d')!;
    const s = state.current;
    const fit = () => {
      const el = host.current!;
      s.vw = Math.max(200, Math.min(PANO_W, Math.round((PANO_H * el.clientWidth) / Math.max(1, el.clientHeight))));
      canvas.width = s.vw;
      canvas.height = PANO_H;
      s.pan = clampPan(s.pan, s.vw);
    };
    fit();
    // start on the downtown towers
    s.pan = clampPan(LANDMARKS.find((l) => l.name === 'Columbia Center')!.x - s.vw / 2, s.vw);
    sounds.coin();
    let raf = 0, last = 0, shown = VIEW_SECONDS;
    const t0 = performance.now();
    const loop = (time: number) => {
      const dt = Math.min(0.05, (time - (last || time)) / 1000);
      last = time;
      if (!s.shut) {
        s.pan = clampPan(s.pan + input.dir().x * PAN_SPEED * dt, s.vw);
        s.left = Math.max(0, s.left - dt);
        if (Math.ceil(s.left) !== shown) setLeft((shown = Math.ceil(s.left)));
        if (s.left <= 0) {
          s.shut = true;
          sounds.shutter();
          setShut(true);
        }
      }
      paintSkyline(pctx, today().getHours(), (time - t0) / 1000);
      const { width: w, height: h } = canvas;
      ctx.fillStyle = '#0a0a0c';
      ctx.fillRect(0, 0, w, h);
      if (!s.shut) {
        // the two round lenses, side by side and overlapping
        const r = h * 0.47;
        ctx.save();
        ctx.beginPath();
        ctx.arc(w / 2 - r * 0.62, h / 2, r, 0, Math.PI * 2);
        ctx.arc(w / 2 + r * 0.62, h / 2, r, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(pano, Math.round(s.pan), 0, w, h, 0, 0, w, h);
        // a soft dark ring at the rim of each lens
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        ctx.lineWidth = 6;
        for (const cx of [w / 2 - r * 0.62, w / 2 + r * 0.62]) {
          ctx.beginPath();
          ctx.arc(cx, h / 2, r - 2, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    // drag to look along the skyline
    const scale = () => canvas.getBoundingClientRect().width / canvas.width;
    const down = (e: PointerEvent) => (s.drag = e.clientX);
    const move = (e: PointerEvent) => {
      if (s.drag === null || s.shut) return;
      s.pan = clampPan(s.pan - (e.clientX - s.drag) / scale(), s.vw);
      s.drag = e.clientX;
    };
    const up = () => (s.drag = null);
    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('resize', fit);
    return () => {
      cancelAnimationFrame(raf);
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('resize', fit);
    };
  }, []);

  return (
    <div className="scene viewfinder" ref={host}>
      <canvas ref={view} className="viewfinder-canvas" aria-label="Downtown Seattle across Elliott Bay, seen through a coin-operated viewfinder at Duwamish Head: the Space Needle and Queen Anne Hill, the Great Wheel, the downtown towers, Smith Tower, the stadiums, the port's cranes and Mount Rainier." />
      <header className="scene-bar park-bar">
        <div>
          <h2 className="scene-title">{downtownView.title}</h2>
          <p className="scene-where">{downtownView.where}</p>
        </div>
        <BackButton onClick={leave} />
      </header>
      {!shut && (
        <p className="cup-hint">
          {isTouch() ? 'drag to look along the skyline' : downtownView.hint} · 0:{String(left).padStart(2, '0')}
        </p>
      )}
      {shut && (
        <div className="nearby park-prompt luna-again" onClick={coin}>
          <div className="nearby-name">{downtownView.out}</div>
          <div className="nearby-hint">{withButtons(downtownView.again)}</div>
        </div>
      )}
    </div>
  );
}
