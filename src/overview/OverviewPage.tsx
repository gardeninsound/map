import { useEffect, useRef, useState } from 'react';
import { TS } from '../city';
import { artUrl } from '../content/art';
import { artManifest } from '../content/artManifest';
import type { PlacedLocation } from '../game/plugins/artSpots';
import { Visitors, type RabbitInfo } from '../game/plugins/visitors';
import { OVERVIEW as WORDS } from '../content/overview';
import { OverviewMap } from './OverviewMap';
import { LAYERS, readLink, writeLink, type Layer } from './view';

const photo = (s: PlacedLocation) => {
  // the shared folder of odds and ends: its first photo is somebody else's piece
  if (s.set === 'other') return null;
  const all = artManifest[s.set] ?? [];
  const first = all.find((a) => a.kind === 'image') ?? all[0];
  return first ? artUrl(s.set, first.id, true) : null;
};

const whereabouts = (r: RabbitInfo) => (r.away ? WORDS.away : (r.street ?? WORDS.offStreet));

export function OverviewPage() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const map = useRef<OverviewMap | null>(null);
  const [search] = useState(() => location.search);
  const [link] = useState(() => readLink(search));
  const [spots, setSpots] = useState<PlacedLocation[]>([]);
  const [off, setOff] = useState<Layer[]>(link.off);
  const [picked, setPicked] = useState<string | null>(link.spot ?? null);
  const [rabbits, setRabbits] = useState<RabbitInfo[]>([]);
  /** the rabbit whose card is open, and whether the map keeps up with it */
  const [hopper, setHopper] = useState<string | null>(null);
  const [following, setFollowing] = useState(false);
  /** the address bar follows the view, once it's still */
  const save = useRef<() => void>(() => {});
  const timer = useRef(0);
  const saveSoon = () => {
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => save.current(), 400);
  };

  /** open a rabbit's card and go along with it */
  const meet = (id: string) => {
    setPicked(null);
    setHopper(id);
    setFollowing(true);
    map.current?.follow(id);
  };

  useEffect(() => {
    // `?solo` doesn't look for rabbits, `?relay=` looks elsewhere; in dev, `?island=<name>` watches a private room (as in the game)
    const q = new URLSearchParams(search);
    const live = q.has('solo') ? null : new Visitors(q.get('relay') ?? undefined, (import.meta.env.DEV && q.get('island')) || undefined, undefined, true);
    const m = new OverviewMap(canvas.current!, {
      onView: saveSoon,
      onPick: (what) => {
        setPicked(what && 'spot' in what ? what.spot : null);
        if (what && 'rabbit' in what) meet(what.rabbit);
        else setHopper(null);
      },
      onUnfollow: () => setFollowing(false),
    }, live);
    map.current = m;
    const look = () => setRabbits(live?.list() ?? []);
    if (live) live.onChange = look;
    // they walk on: their streets, now and then
    const again = window.setInterval(look, 2000);
    if (import.meta.env.DEV) Object.assign(window, { __overview: m });
    setSpots(m.spots);
    if (link.at) {
      const p = m.isle.world.project(link.at.lat, link.at.lon);
      m.go({ x: p.x * TS, y: p.y * TS, z: link.at.z }, false);
    } else if (link.spot) m.goToSpot(link.spot);
    return () => {
      clearTimeout(timer.current);
      clearInterval(again);
      if (live) live.onChange = null;
      m.destroy();
    };
  }, [link, search]);

  useEffect(() => {
    map.current?.setOff(off);
    map.current?.select(picked);
    save.current = () => {
      const m = map.current;
      if (!m) return;
      // back from map pixels to lat/lon (project is linear)
      const o = m.isle.world.project(0, 0), u = m.isle.world.project(1, 1);
      const at = { lat: (m.view.y / TS - o.y) / (u.y - o.y), lon: (m.view.x / TS - o.x) / (u.x - o.x), z: m.view.z };
      history.replaceState(null, '', location.pathname + writeLink({ at, off, ...(picked && { spot: picked }) }));
    };
    saveSoon();
  }, [off, picked]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setPicked(null);
      setHopper(null);
    };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, []);

  const rabbit = rabbits.find((r) => r.id === hopper);
  const n = spots.findIndex((s) => s.id === picked);
  const spot = spots[n];
  const src = spot && photo(spot);
  const wide = window.innerWidth > 640;

  return (
    <main className="ov">
      <canvas ref={canvas} className="ov-map" tabIndex={0} aria-label={WORDS.mapLabel} />

      <header className="ov-head">
        <h1>{WORDS.title}</h1>
        <a className="ov-button" href={import.meta.env.BASE_URL}>{WORDS.walk}</a>
      </header>

      <div className="ov-panels">
        <details className="ov-panel" open={wide}>
          <summary>{WORDS.layers}</summary>
          {LAYERS.map((l) => (
            <label key={l}>
              <input type="checkbox" checked={!off.includes(l)} onChange={() => setOff((o) => (o.includes(l) ? o.filter((x) => x !== l) : [...o, l]))} />
              {WORDS.layer[l]}
            </label>
          ))}
        </details>
        <details className="ov-panel ov-list">
          <summary>{WORDS.pieces} ({spots.length})</summary>
          <ol>
            {spots.map((s) => (
              <li key={s.id}>
                <button
                  onClick={(e) => {
                    // on a phone the list covers the map: close it
                    if (!wide) e.currentTarget.closest('details')!.open = false;
                    setHopper(null);
                    setPicked(s.id);
                    map.current?.goToSpot(s.id);
                  }}
                >
                  {s.name}
                </button>
              </li>
            ))}
          </ol>
        </details>
      </div>

      <div className="ov-zoom">
        <button onClick={() => map.current?.zoom(2)} aria-label={WORDS.zoomIn}>+</button>
        <button onClick={() => map.current?.zoom(0.5)} aria-label={WORDS.zoomOut}>−</button>
        <button onClick={() => map.current?.home()} aria-label={WORDS.whole}>⌂</button>
      </div>

      {!off.includes('rabbits') && (
        <details className="ov-panel ov-rabbits">
          <summary aria-live="polite">{WORDS.rabbits(rabbits.length)}</summary>
          {rabbits.length === 0 && <p>{WORDS.noRabbits} <a href={import.meta.env.BASE_URL}>{WORDS.beFirst}</a></p>}
          <ul>
            {rabbits.map((r) => (
              <li key={r.id}>
                <button
                  onClick={(e) => {
                    if (!wide) e.currentTarget.closest('details')!.open = false;
                    meet(r.id);
                  }}
                >
                  <i style={{ background: r.color }} aria-hidden="true" />
                  <span>{r.name}<small>{whereabouts(r)}</small></span>
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}

      {rabbit && (
        <section className="ov-card" aria-label={rabbit.name}>
          <button className="ov-close" onClick={() => setHopper(null)} aria-label={WORDS.close}>✕</button>
          <div className="ov-words">
            <h2><i style={{ background: rabbit.color }} aria-hidden="true" /> {rabbit.name}</h2>
            <p className="ov-where">{whereabouts(rabbit)}</p>
            <div className="ov-actions">
              <button
                className="ov-button"
                aria-pressed={following}
                onClick={() => {
                  setFollowing(!following);
                  map.current?.follow(following ? null : rabbit.id);
                }}
              >
                {following ? WORDS.following : WORDS.follow}
              </button>
              <button
                className="ov-button"
                onClick={() => {
                  // where it is by now
                  const p = map.current?.visitors?.where(rabbit.id);
                  if (p) location.href = `${import.meta.env.BASE_URL}?atTile=${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                }}
              >
                {WORDS.walkBeside}
              </button>
            </div>
          </div>
        </section>
      )}

      {spot && (
        <section className="ov-card" aria-label={spot.name} aria-live="polite">
          <button className="ov-close" onClick={() => setPicked(null)} aria-label={WORDS.close}>✕</button>
          {src && <img key={src} src={src} alt="" onError={(e) => (e.currentTarget.style.display = 'none')} />}
          <div className="ov-words">
            <h2>{n + 1}. {spot.name}</h2>
            <p className="ov-where">{spot.where}{spot.approx && ` (${WORDS.approx})`}</p>
            {spot.greeting.map((g) => <p key={g}>{g}</p>)}
            <a className="ov-button" href={`${import.meta.env.BASE_URL}?at=${spot.lat},${spot.lon}`}>{WORDS.walkThere}</a>
          </div>
        </section>
      )}

      <p className="ov-credit">
        Map data © <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors
      </p>
    </main>
  );
}
