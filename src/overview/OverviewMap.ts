/**
 * The live whole-island map: zoomed out it shows a small picture of the ground (`npm run poster` makes it);
 * closer in it draws the chunks on screen with the map's own code. Lemons, names and characters are drawn live.
 */
import { CHUNK, INK, PAL, rng, TS, wander } from '../city';
import { ChunkCache } from '../city/render/tileArt';
import { Visitors } from '../game/plugins/visitors';
import { buildLemons } from '../game/sprites';
import { scarfFor } from '../game/visitors';
import { POSTER } from '../poster/config';
import { setUpIsland, withoutShadow } from '../poster/island';
import { fit, spread, streetNames, wrap, type Box, type StreetName } from '../poster/layout';
import { fitView, keepIn, zoomAt, type Layer, type Size, type View } from './view';

/** screen px per map px from which each thing is drawn */
const CHUNKS_FROM = 0.4;
const STREETS_FROM = 0.5;
/** px at the top of a phone screen that the buttons take */
const PHONE_TOP = 116;
const SPAN = CHUNK * TS;
/** drawn chunks kept beyond the ones on screen, bytes */
const SPARE_BYTES = 48e6;
/** from here a rabbit is drawn as itself, with its name; further out it's a dot in its scarf's colour */
const RABBITS_FROM = 1;
/** characters move at this many frames a second */
const CAST_FPS = 12;

interface Label { lines: string[]; box: Box; /** px off its place */ dx: number; dy: number; px: number; fill: string; stroke: string }
interface Tile { canvas: HTMLCanvasElement; fine: boolean; used: number }

/** an art spot or a rabbit, by id */
export type Pick = { spot: string } | { rabbit: string };

export interface OverviewEvents {
  onView(v: View): void;
  onPick(what: Pick | null): void;
  /** following a rabbit stopped (you moved the map, or it left) */
  onUnfollow(): void;
}

export class OverviewMap {
  readonly isle = setUpIsland();
  readonly spots = this.isle.island.art.places;
  readonly size: Size = { w: this.isle.world.w * TS, h: this.isle.world.h * TS };
  view: View;
  private off = new Set<Layer>();
  private selected: string | null = null;
  private screen: Size = { w: 1, h: 1 };
  private dpr = 1;
  private ctx: CanvasRenderingContext2D;
  private chunks = new ChunkCache(this.isle.world);
  private tiles = new Map<string, Tile>();
  private ground = new Image();
  private lemon = withoutShadow(buildLemons().ripe[0]);
  private streets: StreetName[];
  private placed: { key: string; lemons: Box[]; labels: Label[] } = { key: '', lemons: [], labels: [] };
  private dirty = true;
  private raf = 0;
  private lastTick = 0;
  private followed: string | null = null;
  private frame = 0;
  private lastCast = 0;
  private rand = rng(42);
  private still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  private fly: { from: View; to: View; start: number } | null = null;
  private pointers = new Map<number, { x: number; y: number }>();
  private moved = 0;
  private stopListening = new AbortController();

  /** `visitors`: who's walking the island now, watched through the relay (null: don't look) */
  constructor(private canvas: HTMLCanvasElement, private events: OverviewEvents, readonly visitors: Visitors | null) {
    visitors?.attach(this.isle.game);
    this.ctx = canvas.getContext('2d')!;
    const { world } = this.isle;
    this.streets = streetNames(world.roadLines, (x, y) => world.streetAt(x, y), POSTER.streetRepeat);
    this.ground.onload = () => (this.dirty = true);
    this.ground.src = `${import.meta.env.BASE_URL}overview/ground.avif`;
    this.measure();
    this.view = this.fitted();
    this.listen();
    // characters fetch their pictures as they come into view: with motion off, look again once they've had time
    const loop = (t: number) => {
      this.tick(t);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy() {
    cancelAnimationFrame(this.raf);
    this.stopListening.abort();
    this.visitors?.leave();
  }

  setOff(off: Iterable<Layer>) {
    this.off = new Set(off);
    // looking only while they're shown
    if (this.off.has('rabbits')) this.visitors?.leave();
    else this.visitors?.join();
    this.dirty = true;
  }

  select(id: string | null) {
    this.selected = id;
    this.dirty = true;
  }

  /** go to a view, gliding unless motion is off */
  go(to: View, glide = true) {
    to = keepIn(to, this.size, this.screen);
    if (glide && !this.still) this.fly = { from: this.view, to, start: performance.now() };
    else this.set(to);
  }

  /** keep a rabbit in the middle as it goes */
  follow(id: string | null) {
    this.followed = id;
    const v = id && this.visitors?.visitors.get(id);
    if (v) this.go(this.over(v.shown, Math.max(this.view.z, 2)));
  }

  private unfollow() {
    if (!this.followed) return;
    this.followed = null;
    this.events.onUnfollow();
  }

  /** a view of a place (tile coords), clear of a phone's card, which fills the bottom half */
  private over(p: { x: number; y: number }, z: number): View {
    return { x: p.x * TS, y: p.y * TS + (this.small ? (this.screen.h * 0.12) / z : 0), z };
  }

  home() {
    this.unfollow();
    this.go(this.fitted());
  }

  zoom(by: number) {
    const base = this.fly?.to ?? this.view;
    this.go(zoomAt(base, by, { x: this.screen.w / 2, y: this.screen.h / 2 }, this.size, this.screen));
  }

  goToSpot(id: string) {
    const s = this.spots.find((p) => p.id === id);
    if (!s) return;
    this.unfollow();
    this.go(this.over(s, Math.max(this.view.z, 1)));
  }

  private get small() {
    return this.screen.w <= 640;
  }

  private fitted() {
    return fitView(this.size, this.screen, this.small ? PHONE_TOP : 0);
  }

  private set(v: View) {
    this.view = keepIn(v, this.size, this.screen);
    this.dirty = true;
    this.events.onView(this.view);
  }

  private measure() {
    const atHome = this.view && Math.abs(this.view.z / this.fitted().z - 1) < 0.01;
    this.screen = { w: this.canvas.clientWidth || 1, h: this.canvas.clientHeight || 1 };
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.screen.w * this.dpr);
    this.canvas.height = Math.round(this.screen.h * this.dpr);
    this.dirty = true;
    if (this.view) this.set(atHome ? this.fitted() : this.view);
  }

  /* ── hands ── */

  private listen() {
    const { signal } = this.stopListening;
    const c = this.canvas;
    const at = (e: MouseEvent) => {
      const r = c.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const watch = new ResizeObserver(() => this.measure());
    watch.observe(c);
    signal.addEventListener('abort', () => watch.disconnect());

    c.addEventListener('pointerdown', (e) => {
      c.setPointerCapture(e.pointerId);
      if (!this.pointers.size) this.moved = 0;
      this.pointers.set(e.pointerId, at(e));
      this.fly = null;
    }, { signal });
    c.addEventListener('pointermove', (e) => {
      const was = this.pointers.get(e.pointerId);
      const p = at(e);
      if (!was) {
        c.style.cursor = this.pick(p) ? 'pointer' : '';
        return;
      }
      const other = [...this.pointers].find(([id]) => id !== e.pointerId)?.[1];
      this.pointers.set(e.pointerId, p);
      this.moved += Math.hypot(p.x - was.x, p.y - was.y);
      if (this.moved >= 6) this.unfollow();
      if (!other) {
        this.set({ ...this.view, x: this.view.x - (p.x - was.x) / this.view.z, y: this.view.y - (p.y - was.y) / this.view.z });
        return;
      }
      // two fingers: slide with their middle, zoom with the space between them
      const mid = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 };
      const v = { ...this.view, x: this.view.x - (p.x - was.x) / 2 / this.view.z, y: this.view.y - (p.y - was.y) / 2 / this.view.z };
      const by = Math.hypot(p.x - other.x, p.y - other.y) / Math.max(1, Math.hypot(was.x - other.x, was.y - other.y));
      this.moved += 10;
      this.set(zoomAt(v, by, mid, this.size, this.screen));
    }, { signal });
    const up = (e: PointerEvent) => {
      if (!this.pointers.delete(e.pointerId) || e.type === 'pointercancel' || this.pointers.size) return;
      if (this.moved < 6) this.events.onPick(this.pick(at(e)));
    };
    c.addEventListener('pointerup', up, { signal });
    c.addEventListener('pointercancel', up, { signal });
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.fly = null;
      // a trackpad pinch comes as ctrl + wheel, in small steps
      const lines = e.deltaMode === 1 ? 16 : 1;
      const by = Math.exp(-Math.max(-120, Math.min(120, e.deltaY * lines)) * (e.ctrlKey ? 0.01 : 0.002));
      this.set(zoomAt(this.view, by, at(e), this.size, this.screen));
    }, { signal, passive: false });
    c.addEventListener('dblclick', (e) => {
      if (!this.pick(at(e))) this.go(zoomAt(this.view, 2, at(e), this.size, this.screen));
    }, { signal });
    c.addEventListener('keydown', (e) => {
      const step = 120 / this.view.z;
      const to = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (to) this.unfollow();
      if (to) this.set({ ...this.view, x: this.view.x + to[0] * step, y: this.view.y + to[1] * step });
      else if (e.key === '+' || e.key === '=') this.zoom(1.5);
      else if (e.key === '-') this.zoom(1 / 1.5);
      else if (e.key === '0') this.home();
      else return;
      e.preventDefault();
    }, { signal });
  }

  /** what's under a point: a rabbit first (it's smaller), else a lemon */
  private pick(p: { x: number; y: number }): Pick | null {
    if (!this.off.has('rabbits')) {
      let best: string | null = null, near = 22;
      for (const v of this.visitors?.visitors.values() ?? []) {
        const s = this.toScreen(v.shown.x * TS, v.shown.y * TS - (this.view.z >= RABBITS_FROM ? 8 : 0));
        const d = Math.hypot(p.x - s.x, p.y - s.y);
        if (d < near) [best, near] = [v.id, d];
      }
      if (best) return { rabbit: best };
    }
    const spot = this.hit(p);
    return spot ? { spot } : null;
  }

  private hit(p: { x: number; y: number }): string | null {
    if (this.off.has('art')) return null;
    const { lemons } = this.layout();
    // the nearest, at least a thumb's width (44 px) to aim at
    let best: string | null = null, near = Infinity;
    lemons.forEach((_, i) => {
      const b = this.lemonAt(i);
      const dx = Math.abs(p.x - b.x), dy = Math.abs(p.y - b.y);
      if (dx > Math.max(22, b.w / 2) || dy > Math.max(22, b.h / 2) || dx + dy >= near) return;
      near = dx + dy;
      best = this.spots[i].id;
    });
    return best;
  }

  /* ── drawing ── */

  private toScreen = (x: number, y: number) => ({
    x: (x - this.view.x) * this.view.z + this.screen.w / 2,
    y: (y - this.view.y) * this.view.z + this.screen.h / 2,
  });

  /** Where the lemons and names go, as px from their own places: worked out once per step of zoom, so they hold still as you move. */
  private layout() {
    const { small } = this;
    const z = 2 ** (Math.round(Math.log2(this.view.z) * 4) / 4);
    const key = `${z} ${small} ${this.off.has('art')}`;
    if (this.placed.key === key) return this.placed;
    const area = { w: this.size.w * z, h: this.size.h * z };
    const scale = z < 0.12 ? (small ? 1.5 : 2) : small ? 2 : 3;
    const w = this.lemon.width * scale, h = this.lemon.height * scale;
    const pins = this.spots.map((s) => ({ x: s.x * TS * z, y: s.y * TS * z, w: 10, h: 10 }));
    const lemons = spread(pins.map((p) => ({ x: p.x, y: p.y - h * 0.9, w, h })), area, 2, pins);

    const from = { hood: () => 0, park: (n: number) => (n > 1500 ? 0.12 : n > 400 ? 0.25 : 0.45), school: () => 0.6 };
    const names = this.isle.world.labels
      .filter((l) => z >= from[l.kind](l.size))
      .sort((a, b) => Number(b.kind === 'hood') - Number(a.kind === 'hood') || b.size - a.size);
    const labels = names.map((l): Label => {
      const px = l.kind === 'hood' ? (small ? 10 : 16) : l.size > 1500 && z > 0.25 ? 12 : 8;
      // Lushootseed has no capital letters
      const lines = wrap(l.name, l.kind === 'hood' ? 9 : 16).map((t) => (/[ʷəʔ]/.test(l.name) || l.kind === 'school' ? t : t.toUpperCase()));
      const [fill, stroke] = l.kind === 'hood' ? ['#f2c14a', INK] : l.kind === 'park' ? ['#eef5e4', '#3d4a1c'] : [PAL.wall, INK];
      return { lines, px, fill, stroke, dx: 0, dy: 0, box: { x: l.x * TS * z, y: l.y * TS * z, w: Math.max(...lines.map((t) => t.length)) * px, h: lines.length * px * 1.4 } };
    });
    const spotsFor = fit(labels.map((l) => l.box), this.off.has('art') ? [] : [...lemons, ...pins], area);
    // kept as: lemons, px off their pins; names, their place on the map (box x, y) and px off it
    this.placed = {
      key,
      lemons: lemons.map((b, i) => ({ ...b, x: b.x - pins[i].x, y: b.y - pins[i].y })),
      labels: labels.flatMap((l, i) => {
        const to = spotsFor[i];
        return to ? [{ ...l, dx: to.x - l.box.x, dy: to.y - l.box.y, box: { ...l.box, x: names[i].x * TS, y: names[i].y * TS } }] : [];
      }),
    };
    return this.placed;
  }

  private lemonAt(i: number): Box {
    const b = this.layout().lemons[i];
    const pin = this.toScreen(this.spots[i].x * TS, this.spots[i].y * TS);
    return { ...b, x: pin.x + b.x, y: pin.y + b.y };
  }

  private tick(t: number) {
    if (this.fly) {
      const k = Math.min(1, (t - this.fly.start) / 500);
      const e = 1 - (1 - Math.max(0, k)) ** 3;
      const { from, to } = this.fly;
      // zoom by even steps; the middle moves so that the target stays put as it grows
      const z = from.z * (to.z / from.z) ** e;
      const m = Math.abs(to.z / from.z - 1) < 0.01 ? e : (1 / from.z - 1 / z) / (1 / from.z - 1 / to.z);
      this.set({ x: from.x + (to.x - from.x) * m, y: from.y + (to.y - from.y) * m, z });
      if (k >= 1) this.fly = null;
    }
    const dt = Math.min(0.1, (t - this.lastTick) / 1000);
    this.lastTick = t;
    if (this.visitors && !this.off.has('rabbits')) {
      this.visitors.update(dt);
      if (this.visitors.visitors.size) this.dirty = true;
      const v = this.followed ? this.visitors.visitors.get(this.followed) : null;
      if (this.followed && !v) this.unfollow();
      else if (v && !this.fly) {
        const to = this.over(v.shown, this.view.z);
        const k = 1 - Math.exp(-6 * dt);
        if (Math.hypot(to.x - this.view.x, to.y - this.view.y) > 0.5) this.set({ ...this.view, x: this.view.x + (to.x - this.view.x) * k, y: this.view.y + (to.y - this.view.y) * k });
      }
    } else if (this.followed) this.unfollow();
    const cast = !this.off.has('characters');
    // with motion off, they still get a look now and then, as their pictures arrive
    if (cast && t - this.lastCast > (this.still ? 1500 : 1000 / CAST_FPS)) {
      const since = Math.min(0.1, (t - this.lastCast) / 1000);
      this.lastCast = t;
      this.dirty = true;
      if (!this.still) this.stroll(since);
    }
    if (!this.dirty) return;
    this.dirty = false;
    this.draw(this.still ? 1 : t / 1000, cast);
  }

  private stroll(dt: number) {
    const { game, world } = this.isle;
    const hw = this.screen.w / 2 / this.view.z / TS + 2, hh = this.screen.h / 2 / this.view.z / TS + 2;
    for (const n of game.npcs) {
      if (n.custom || Math.abs(n.pos.x - this.view.x / TS) > hw || Math.abs(n.pos.y - this.view.y / TS) > hh) continue;
      wander(n, dt, world.isWalkable, this.rand);
    }
  }

  private draw(time: number, cast: boolean) {
    const { ctx, view, screen, dpr } = this;
    this.frame++;
    const s = view.z * dpr;
    // map px at the screen's top left
    const left = view.x - screen.w / 2 / view.z, top = view.y - screen.h / 2 / view.z;
    const toMap = () => ctx.setTransform(s, 0, 0, s, -left * s, -top * s);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PAL.water;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    toMap();
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, this.size.w, this.size.h);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (this.ground.complete && this.ground.naturalWidth) ctx.drawImage(this.ground, 0, 0, this.size.w, this.size.h);
    if (view.z >= CHUNKS_FROM) this.drawChunks(left, top, s);
    ctx.imageSmoothingEnabled = false;
    if (!this.off.has('streets') && view.z >= STREETS_FROM) this.drawStreets(left, top);
    ctx.imageSmoothingEnabled = s < 1;
    const rabbits = this.visitors && !this.off.has('rabbits') ? this.visitors : null;
    const near = rabbits && view.z >= RABBITS_FROM ? [rabbits] : [];
    if (cast || near.length) {
      const cam = { x: Math.floor(left), y: Math.floor(top) };
      ctx.save();
      ctx.translate(cam.x, cam.y);
      this.isle.drawCast(ctx, { cam, time, view: { w: Math.ceil(screen.w / view.z) + 1, h: Math.ceil(screen.h / view.z) + 1 } }, [...(cast ? this.isle.cast : []), ...near], cast);
      ctx.restore();
    }
    ctx.restore();

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (!this.off.has('names')) {
      for (const l of this.layout().labels) {
        const p = this.toScreen(l.box.x, l.box.y);
        if (p.x < -2 * l.box.w || p.x > screen.w + 2 * l.box.w || p.y < -200 || p.y > screen.h + 200) continue;
        l.lines.forEach((t, n) => this.write(t, Math.round(p.x + l.dx), Math.round(p.y + l.dy + (n - (l.lines.length - 1) / 2) * l.px * 1.4), l.px, l.fill, l.stroke));
      }
    }
    if (!this.off.has('art')) this.drawLemons();
    if (rabbits && !near.length) this.drawDots(rabbits);
  }

  private write(text: string, x: number, y: number, px: number, fill: string, stroke?: string) {
    const { ctx } = this;
    ctx.font = `${px}px "Press Start 2P", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (stroke) {
      ctx.lineJoin = 'round';
      ctx.lineWidth = Math.max(3, px / 4);
      ctx.strokeStyle = stroke;
      ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
  }

  /** The chunks on screen: drawn a few a frame, middle first, over the small picture. */
  private drawChunks(left: number, top: number, s: number) {
    const { world } = this.isle;
    const fine = s > 1.25;
    const right = left + this.screen.w / this.view.z, bottom = top + this.screen.h / this.view.z;
    const seen: { cx: number; cy: number; d: number }[] = [];
    for (let cy = Math.max(0, Math.floor(top / SPAN)); cy * SPAN < bottom && cy * CHUNK < world.h; cy++) {
      for (let cx = Math.max(0, Math.floor(left / SPAN)); cx * SPAN < right && cx * CHUNK < world.w; cx++) {
        seen.push({ cx, cy, d: Math.hypot((cx + 0.5) * SPAN - this.view.x, (cy + 0.5) * SPAN - this.view.y) });
      }
    }
    const until = performance.now() + 10;
    let built = 0;
    for (const { cx, cy } of seen.sort((a, b) => a.d - b.d)) {
      const key = `${cx},${cy}`;
      let t = this.tiles.get(key);
      if (!t || (fine && !t.fine)) {
        if (built === 0 || performance.now() < until) {
          built++;
          const full = this.chunks.get(cx, cy);
          const c = document.createElement('canvas');
          c.width = c.height = fine ? full.width : SPAN;
          const g = c.getContext('2d')!;
          g.imageSmoothingQuality = 'high';
          g.drawImage(full, 0, 0, c.width, c.height);
          t = { canvas: c, fine, used: 0 };
          this.tiles.set(key, t);
        } else this.dirty = true; // more next frame
      }
      if (!t) continue;
      t.used = this.frame;
      this.ctx.imageSmoothingEnabled = s < 2;
      // a hair over, so no seams show between chunks
      this.ctx.drawImage(t.canvas, cx * SPAN, cy * SPAN, SPAN + 0.5 / s, SPAN + 0.5 / s);
    }
    // let go of the ones longest off screen
    let spare = 0;
    for (const [key, t] of [...this.tiles].filter(([, o]) => o.used !== this.frame).sort((a, b) => b[1].used - a[1].used)) {
      spare += t.canvas.width * t.canvas.height * 4;
      if (spare > SPARE_BYTES) this.tiles.delete(key);
    }
  }

  private drawStreets(left: number, top: number) {
    const { ctx, view, screen } = this;
    const right = left + screen.w / view.z, bottom = top + screen.h / view.z;
    for (const n of this.streets) {
      const x = n.x * TS, y = n.y * TS, reach = (n.name.length * n.size) / 2;
      if (x < left - reach || x > right + reach || y < top - reach || y > bottom + reach) continue;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(n.angle);
      this.write(n.name.toUpperCase(), 0, 0, n.size, PAL.sidewalk);
      ctx.restore();
    }
  }

  private drawDots(rabbits: Visitors) {
    const { ctx } = this;
    for (const v of rabbits.visitors.values()) {
      const p = this.toScreen(v.shown.x * TS, v.shown.y * TS);
      const x = Math.round(p.x), y = Math.round(p.y);
      ctx.globalAlpha = v.target.away ? 0.6 : 1;
      // square, like the minimap's: white, ink, then its scarf
      for (const [r, c] of [[9, '#ffffff'], [7, INK], [5, scarfFor(v.id)]] as const) {
        ctx.fillStyle = c;
        ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
      }
    }
    ctx.globalAlpha = 1;
  }

  private drawLemons() {
    const { ctx } = this;
    const order = this.spots.map((s, i) => ({ s, i })).sort((a, b) => Number(a.s.id === this.selected) - Number(b.s.id === this.selected));
    for (const { s, i } of order) {
      const b = this.lemonAt(i);
      const pin = this.toScreen(s.x * TS, s.y * TS);
      for (const [w, c] of [[5, INK], [2, '#ffe066']] as const) {
        ctx.lineWidth = w;
        ctx.strokeStyle = c;
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        ctx.lineTo(pin.x, pin.y);
        ctx.stroke();
      }
      ctx.fillStyle = INK;
      ctx.fillRect(pin.x - 4, pin.y - 4, 8, 8);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(pin.x - 2, pin.y - 2, 4, 4);
    }
    for (const { s, i } of order) {
      const b = this.lemonAt(i);
      if (s.id === this.selected) {
        // a ring round the one whose card is open
        ctx.beginPath();
        ctx.ellipse(b.x, b.y - b.h * 0.07, b.w / 2 + 4, b.h * 0.42 + 4, 0, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
      }
      ctx.drawImage(this.lemon, Math.round(b.x - b.w / 2), Math.round(b.y - b.h / 2), b.w, b.h);
      const px = Math.round(b.w * 0.3);
      this.write(String(i + 1), Math.round(b.x + 1), Math.round(b.y - b.h * 0.05), px, INK);
    }
  }
}
