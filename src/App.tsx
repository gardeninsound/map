import { lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  bindKeyboard,
  buildBikeRabbit,
  buildRabbit,
  CityGame,
  Compass,
  createWorld,
  input,
  isTouch,
  Minimap,
  NearbyCard,
  nearestSpot,
  now as clockNow,
  StreetSign,
  TouchPad,
  type Target,
  type Vec,
} from './city';
import { START } from './content/locations';
import { neighborVoices } from './content/neighbors';
import { experiences } from './experiences/registry';
import type { ArtSpots, PlacedLocation } from './game/plugins/artSpots';
import { raceResult } from './content/bikeRace';
import { hitsRabbit, RabbitCorner, type CornerPanel } from './ui/RabbitCorner';
import { SayFan } from './ui/SayFan';
import { QuickReply } from './ui/QuickReply';
import type { ReplyOffer } from './game/quickReply';
import { dress, loadLook, lookCode, LOOK_SCARVES, saveLook } from './game/look';
import type { MiniGameResult } from './experiences/minigames/ConeCatch';
import { DialogBox } from './ui/MikeDialog';
import { FullScreen } from './ui/FullScreen';
import { JoinList } from './ui/JoinList';
import { ListAsk } from './ui/ListAsk';
import { HudButtons } from './ui/HudButtons';
import { LANDMARK_COLOR, mapLandmarks } from './ui/mapLandmarks';
import { usePelican } from './ui/usePelican';
import { SpotsMenu } from './ui/SpotsMenu';
import { IdeaBox } from './ui/IdeaBox';
import { Pelican } from './ui/Pelican';
import { TitleScreen } from './ui/TitleScreen';
import { sounds } from './ui/sounds';
import { findTarget, openFromSearch, startFromSearch } from './ui/openLink';
import { isActor, talk, type Action } from './game/actions';
import { applySwitches, createIsland, devHooks, pluginById, pluginIds, pluginList, targetsOf, type Island } from './game/plugins';
import { count, countKey, overlayKey } from './net/counts';
import type { Visitors } from './game/plugins/visitors';
import { store, storedFlag } from './city/stored';
import { comingUp, heardIds, markHeard, onNow, toCall } from './net/board';
import { useBoard, useBuiltWishes } from './net/useBoard';
import type { Hunt } from './content/hunts';
import { BoardCard, Crier, WishBuilt } from './ui/Crier';

type Overlay =
  | { kind: 'none' }
  | {
      kind: 'talk';
      lines: string[];
      speaker?: string;
      portrait?: string;
      choices?: { label: string; onPick(): void }[];
      /** runs when the last line is dismissed */
      then?: () => void;
    }
  | { kind: 'scene'; loc: PlacedLocation }
  /** a character's mini game; `then` gets the result when you come back to the map */
  | { kind: 'minigame'; then(result: MiniGameResult): void }
  /** inside the Duck Arcade (`game`: straight into that cabinet, from ?open=arcade:<id>) */
  | { kind: 'arcade'; game?: string }
  /** riding Luna Park's Great Figure Eight */
  | { kind: 'ride'; ride?: 'whirl' }
  | { kind: 'view'; view: 'downtown' }
  | { kind: 'spots' }
  /** the idea box: "What would you love to add?" → a GitHub issue */
  | { kind: 'idea' }
  /** the newsletter list's form (JoinList), from the card after a big moment or the idea box's thanks */
  | { kind: 'join' }
  /** leaving a note at an art spot (the idea box's form, worded for notes) */
  | { kind: 'note'; loc: PlacedLocation };

const ConeCatch = lazy(() => import('./experiences/minigames/ConeCatch'));
const DuckArcade = lazy(() => import('./experiences/arcade/DuckArcade'));
const FigureEight = lazy(() => import('./experiences/luna/FigureEight'));
const GiantWhirl = lazy(() => import('./experiences/luna/GiantWhirl'));
const Viewfinder = lazy(() => import('./experiences/viewfinder/Viewfinder'));

/** Overlays that take the whole screen: the map's HUD and touch pad hide under them. */
const FULL_SCREEN: Overlay['kind'][] = ['scene', 'minigame', 'arcade', 'ride', 'view'];


/** Remember (per browser) that the first-visit direction arrow has been shown. */
const HINT_KEY = 'bearisland-direction-hint';
const hintSeen = () => storedFlag(HINT_KEY);
const markHintSeen = () => store(HINT_KEY, true); // private mode: they'll just see it again next time

export default function App() {
  const world = useMemo(() => createWorld(), []);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<CityGame | null>(null);
  const [spots, setSpots] = useState<ArtSpots | null>(null);
  const [visitors, setVisitors] = useState<Visitors | null>(null);
  /** bumped whenever other rabbits come, go, or are hidden: re-reads `visitors` */
  const [, setRabbitTick] = useState(0);
  /** the rabbit corner's open panel: LOOK, SAY or the other rabbits (ui/RabbitCorner.tsx) */
  const [panel, setPanel] = useState<CornerPanel>(null);
  // your rabbit's fur, scarf and hat (idea box #38, #34), remembered here and sent to everyone
  const [look, setLook] = useState(loadLook);
  const [started, setStarted] = useState(false);
  const [street, setStreet] = useState<string | null>(null);
  const [storefront, setStorefront] = useState<string | null>(null);
  const [nearby, setNearby] = useState<Target | null>(null);
  const [overlay, setOverlay] = useState<Overlay>({ kind: 'none' });
  // what people open, counted (src/net/counts.ts), however they got there: {A}, SPOTS, a link
  useEffect(() => {
    const key = overlayKey(overlay);
    if (key) count(key);
  }, [overlay]);
  const overlayKind = useRef<Overlay['kind']>('none');
  overlayKind.current = overlay.kind;
  /** quick replies: the answer offered under your rabbit when a rabbit close by says something (ui/QuickReply.tsx) */
  const [reply, setReply] = useState<ReplyOffer | null>(null);
  /** {A} says the reply when nothing else nearby wants {A} (another rabbit's '…' doesn't count: that's talking too) */
  const replyWithA = !!reply && (!nearby || nearby.kind === 'rabbit');
  const sayReplyOnA = useRef<(() => boolean) | null>(null);
  sayReplyOnA.current = replyWithA && visitors && panel === null ? () => visitors.sayReply() : null;
  const [mapOpen, setMapOpen] = useState(false);
  const touch = isTouch();
  const [island, setIsland] = useState<Island | null>(null);
  // the notice board and switches from /admin/ (the crier calls each notice once), and your wishes since built
  const { notices, switches } = useBoard();
  const [heard, setHeard] = useState(heardIds);
  const wishes = useBuiltWishes();
  /** the hunt that's on (POCKET shows it) and every hunt as the switches have them (BURROW's shelf) */
  const [hunts, setHunts] = useState<{ on: Hunt | null; all: Hunt[] }>({ on: null, all: [] });

  // every plugin with switches hears them when they arrive, and again each minute so dates pass on time
  useEffect(() => {
    if (!island) return;
    const apply = () => applySwitches(island, switches) && setHunts({ on: island.hunt.hunt, all: island.hunt.hunts });
    apply();
    const t = setInterval(apply, 60_000);
    return () => clearInterval(t);
  }, [island, switches]);

  useEffect(() => bindKeyboard(), []);

  useEffect(() => {
    // Everyone else on the island, live. `?solo` walks alone; `?relay=` points at another
    // relay; in dev, `?island=<name>` uses a private room so tests don't walk onto the real one.
    const params = new URLSearchParams(location.search);
    const room = (import.meta.env.DEV && params.get('island')) || undefined;
    // dev: `?presence=N` → a hidden tab leaves after N s, idle fades after 2N and leaves after 4N
    const fast = import.meta.env.DEV ? Number(params.get('presence')) : 0;
    const timings = fast > 0 ? { hiddenGone: fast, idleAway: 2 * fast, idleGone: 4 * fast } : undefined;
    // everyone and everything on the island, by id (src/game/plugins/index.ts): App names none of them
    const isle = createIsland({ visitors: params.has('solo') ? null : [params.get('relay') ?? undefined, room, timings] });
    const { art, race, visitors: live } = isle;
    if (live) {
      live.onChange = () => setRabbitTick((n) => n + 1);
      live.onReply = setReply;
    }
    const plugins = pluginList(isle);
    /** plugins that say what {A} does on their targets */
    const actors = plugins.filter(isActor);
    const ids = pluginIds(isle);
    /** an Action (src/game/actions.ts) → the overlay that shows it */
    const runAction = (a: Action): void => {
      if (a.kind === 'talk') {
        setOverlay({
          kind: 'talk',
          lines: a.lines,
          ...(a.speaker ? { speaker: a.speaker } : {}),
          ...(a.portrait ? { portrait: a.portrait } : {}),
          ...(a.choices ? { choices: a.choices.map((c) => ({ label: c.label, onPick: () => runAction(c.next) })) } : {}),
          ...(a.then ? { then: () => runAction(a.then!) } : {}),
        });
      } else if (a.kind === 'ride') setOverlay(a.ride === 'whirl' ? { kind: 'ride', ride: 'whirl' } : { kind: 'ride' });
      else if (a.kind === 'view') setOverlay({ kind: 'view', view: a.view });
      else if (a.kind === 'minigame') setOverlay({ kind: 'minigame', then: (r) => (a.then ? runAction(a.then(r)) : setOverlay({ kind: 'none' })) });
      else if (a.kind === 'arcade') setOverlay({ kind: 'arcade' });
      else if (a.kind === 'scene') {
        const loc = art.places.find((l) => l.id === a.spot);
        setOverlay(loc ? { kind: 'scene', loc } : { kind: 'none' });
      } else if (a.kind === 'note') {
        const loc = art.places.find((l) => l.id === a.spot);
        setOverlay(loc ? { kind: 'note', loc } : { kind: 'none' });
      } else if (a.kind === 'emotes') setPanel((p) => (p === 'say' ? null : 'say'));
      else if (a.kind === 'close') setOverlay({ kind: 'none' });
      else {
        a.run();
        if (a.then) runAction(a.then);
      }
    };
    const g = new CityGame(canvas.current!, world, {
      start: world.project(START.lat, START.lon),
      voices: neighborVoices,
      plugins,
      events: {
        onStreet: setStreet,
        onStorefront: setStorefront,
        onNearby: setNearby,
        onInteract: (t) => {
          sounds.confirm();
          // what {A} does is the plugin's own act() (src/game/actions.ts); the city's plain
          // neighbors, which belong to no plugin, just say their lines
          for (const p of actors) {
            const a = p.act(t);
            if (a) {
              count(countKey(t, ids.get(p) ?? null));
              return runAction(a);
            }
          }
          if (t.npc) {
            count(countKey(t, null));
            setOverlay({ kind: 'talk', lines: t.npc.voice.lines, speaker: t.npc.voice.name, portrait: g.portraitOf(t.npc) });
          }
        },
      },
    });
    // when you cross the line, the winner says how you did
    race.onFinish = (r) =>
      runAction(talk(r.winnerKind === 'rabbit' ? 'The race marshal' : r.winner, raceResult(r.place, r.total, r.winner, r.seconds), { portrait: race.portraitOf(r.winnerKind) }));
    g.paused = true;
    if (import.meta.env.DEV) Object.assign(window, { __game: g, ...devHooks(isle) }); // test hooks: window.__<plugin id>
    // ?at=lat,lon (or ?atTile=x,y, or ?at=arcade) skips the title and drops you there (ui/openLink.ts);
    // ?audit scans the whole map for road-drawing glitches (scripts/city/road-audit.mjs).
    const q = new URLSearchParams(location.search);
    const at = startFromSearch(location.search);
    if (at) {
      const p = at.kind === 'arcade' ? isle.arcadeDoor.door : at.kind === 'latlon' ? world.project(at.lat, at.lon) : at;
      if (p) g.teleport(p);
      setStarted(true);
    }
    if (import.meta.env.DEV && q.has('audit')) {
      void import('./city/render/audit').then(({ auditRoads }) => {
        (window as unknown as { __audit: unknown }).__audit = auditRoads(world);
      });
    }
    const onResize = () => g.resize();
    window.addEventListener('resize', onResize);
    // Canvas text needs the pixel font before the first frame that draws labels.
    document.fonts.load('8px "Press Start 2P"').finally(() => g.start());
    setGame(g);
    setSpots(art);
    setIsland(isle);
    setHunts({ on: isle.hunt.hunt, all: isle.hunt.hunts });
    setVisitors(live);
    return () => {
      g.stop();
      window.removeEventListener('resize', onResize);
    };
  }, [world]);

  // Dress your rabbit (walking and on the bike), remember the look, and send it with your rabbit.
  useEffect(() => {
    saveLook(look);
    if (!game) return;
    const scarf = LOOK_SCARVES[look.scarf];
    game.setPlayerSprites(dress(buildRabbit(scarf), look), dress(buildBikeRabbit(scarf), look));
    if (visitors) visitors.look = lookCode(look);
  }, [game, visitors, look]);

  // Show up on everyone else's map once past the title screen.
  useEffect(() => {
    if (started) visitors?.join();
  }, [started, visitors]);

  const pelican = usePelican(started, overlay.kind === 'none');

  // The world only moves when nothing is on top of it.
  useEffect(() => {
    if (game) {
      game.paused = !started || overlay.kind !== 'none';
      // street sounds stay on while you chat on the street, hush inside an art scene
      game.quiet = !started || FULL_SCREEN.includes(overlay.kind);
    }
  }, [game, started, overlay]);

  // mini games (Cone Catch) start with their sound on, even if the map is muted
  useEffect(() => {
    sounds.gameSound(overlay.kind === 'minigame');
    return () => sounds.gameSound(false);
  }, [overlay.kind]);

  useEffect(
    () =>
      input.on((b) => {
        if (b === 'map') {
          input.consume('map');
          setMapOpen((o) => !o);
        } else if (b === 'menu' && overlayKind.current === 'none') {
          // Only from the open map; the menu closes itself on a second T.
          input.consume('menu');
          sounds.confirm();
          setOverlay({ kind: 'spots' });
        } else if (b === 'b' && overlayKind.current === 'none') {
          setPanel((p) => (p === 'say' ? null : p)); // {B} puts the SAY picker away
        } else if (b === 'a' && overlayKind.current === 'none' && sayReplyOnA.current) {
          // a quick reply is waiting and nothing else wants {A}: say it (before the game sees {A})
          input.consume('a');
          if (sayReplyOnA.current()) sounds.pop();
        }
      }),
    [],
  );

  // Number keys say the matching emote (only while walking around).
  useEffect(() => {
    if (!visitors) return;
    const onKey = (e: KeyboardEvent) => {
      const n = /^Digit([1-9])$/.exec(e.code);
      const q = e.code === 'KeyQ' && !e.metaKey && !e.ctrlKey && !e.altKey;
      if ((!n && !q) || e.repeat || !started || overlayKind.current !== 'none') return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea')) return;
      if (q) {
        // Q: open the SAY fan, or put it away
        e.preventDefault();
        setPanel((p) => (p === 'say' ? null : 'say'));
        return;
      }
      if (!n) return;
      if (visitors.emote(Number(n[1]) - 1)) sounds.pop();
      setPanel((p) => (p === 'say' ? null : p));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [visitors, started]);
  // The rabbit list shows streets, which change as they walk: refresh it while open.
  useEffect(() => {
    if (panel !== 'rabbits') return;
    const t = setInterval(() => setRabbitTick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [panel]);
  const others = visitors?.visitors.size ?? 0;

  /** hop there on the map and get back to walking (a map pick, GO THERE, another rabbit, a spot) */
  const hop = useCallback(
    (p: Vec) => {
      if (!game) return;
      game.teleport(p);
      input.clear();
      setMapOpen(false);
    },
    [game],
  );

  // Press start: Mike pops up beside you and says hello in a bubble while you walk off
  // (game/plugins/mikeHello.ts); on a first visit the hint arrow points at the nearest open spot.
  const start = useCallback(() => {
    setStarted(true);
    island?.mike.greet();
    if (game && spots && !hintSeen()) {
      markHintSeen();
      const near = nearestSpot(spots.open, game.player.pos.x, game.player.pos.y);
      if (near) game.showDirectionHint(near.loc);
    }
  }, [island, game, spots]);

  const closeOverlay = useCallback(() => {
    input.clear();
    game?.endTalk();
    setOverlay({ kind: 'none' });
  }, [game]);

  /** Shortcut travel: land beside the lemon, optionally straight into its scene. */
  const travel = useCallback(
    (loc: PlacedLocation, open: boolean) => {
      if (!game || !spots) return;
      hop(loc);
      spots.visited.add(loc.id);
      setOverlay(open && loc.experience ? { kind: 'scene', loc } : { kind: 'none' });
    },
    [game, spots, hop],
  );
  // ?open= (src/ui/openLink.ts): opens something through the same paths a visitor's {A} takes,
  // for review links and the story log's camera. A moment after the map starts, once everyone's placed.
  useEffect(() => {
    if (!game || !spots) return;
    const link = openFromSearch(location.search);
    if (!link) return;
    setStarted(true);
    const t = setTimeout(() => {
      input.clear();
      if (link.kind === 'target') {
        // a plugin's id first (?open=crow: the crow's own target), else any target by kind, key or name
        const owner = island && pluginById(island, link.name);
        const target = (owner && targetsOf(owner, game)[0]) || findTarget(game.allTargets(), link.name);
        if (target) game.interactWith(target);
        else console.warn(`?open=${link.name}: nothing by that name on the map`);
      } else if (link.kind === 'scene') {
        const loc = spots.places.find((l) => l.id === link.id);
        if (loc) travel(loc, true);
        else console.warn(`?open=scene:${link.id}: no such spot`);
      } else if (link.kind === 'arcade') {
        const door = island?.arcadeDoor.door;
        if (door) game.teleport(door);
        setOverlay(link.game ? { kind: 'arcade', game: link.game } : { kind: 'arcade' });
      } else if (link.kind === 'ride') {
        setOverlay(link.ride === 'whirl' ? { kind: 'ride', ride: 'whirl' } : { kind: 'ride' });
      } else if (link.kind === 'view') {
        setOverlay({ kind: 'view', view: link.view });
      } else if (link.kind === 'minigame') {
        setOverlay({ kind: 'minigame', then: () => setOverlay({ kind: 'none' }) });
      } else {
        setOverlay({ kind: link.panel });
      }
    }, 400);
    return () => clearTimeout(t);
  }, [game, spots, island, travel]);

  const openSpots = spots?.open ?? [];
  const landmarkPlaces = useMemo(() => (game ? mapLandmarks(game.world.landmarks) : []), [game]);

  const boardNow = clockNow();
  // one card at a time: your built wish first, then the crier's notices
  const wishBuilt = started && overlay.kind === 'none' ? (wishes.built[0] ?? null) : null;
  const calling = started && overlay.kind === 'none' && !wishBuilt ? toCall(notices, heard, boardNow) : null;

  const Scene = overlay.kind === 'scene' && overlay.loc.experience ? experiences[overlay.loc.experience] : null;

  return (
    <main className="app">
      <canvas
        ref={canvas}
        className="world"
        aria-label="A pixel map of West Seattle. Walk with the arrow keys."
        onClick={(e) => {
          // tap (or click) your own rabbit: the LOOK panel
          if (!game || !started || overlay.kind !== 'none') return;
          // tap anywhere else: put away whatever the corner has open
          if (hitsRabbit({ x: e.clientX, y: e.clientY }, game.screenPoint(game.player.pos), game.scale)) {
            sounds.confirm();
            setPanel((p) => (p === 'look' ? null : 'look'));
          } else setPanel(null);
        }}
      />

      {started && !FULL_SCREEN.includes(overlay.kind) && (
        <>
          <StreetSign name={street} storefront={storefront} />
          {overlay.kind === 'none' && <NearbyCard target={nearby} />}
          <div className="hud-right">
            <HudButtons
              touch={touch}
              open={overlay.kind === 'spots' || overlay.kind === 'idea' ? overlay.kind : null}
              mapOpen={mapOpen}
              onSpots={() => setOverlay({ kind: 'spots' })}
              onMap={() => setMapOpen((o) => !o)}
              onIdea={() => setOverlay({ kind: 'idea' })}
            />
            {game && spots && overlay.kind === 'none' && (
              <Compass game={game} spots={() => spots.open} onClick={() => { sounds.confirm(); setOverlay({ kind: 'spots' }); }} />
            )}
            {game && spots && (
              <Minimap
                game={game}
                open={mapOpen}
                markers={() => [
                  ...spots.places.map((loc) => ({
                    x: loc.x,
                    y: loc.y,
                    color: spots.visited.has(loc.id) ? '#ffffff' : loc.experience ? '#ffe066' : '#ff7eb6',
                  })),
                  ...(visitors?.markers() ?? []),
                ]}
                places={landmarkPlaces}
                onPick={(p) => {
                  // jump to the nearest street there, and get back to walking
                  sounds.confirm();
                  hop(p);
                }}
                legend={[
                  { color: '#ffe066', label: 'open' },
                  { color: '#ff7eb6', label: 'soon' },
                  { color: LANDMARK_COLOR, label: 'landmark' },
                  ...(visitors && others > 0 && !visitors.hidden ? [{ color: '#9b5de5', label: 'other rabbits' }] : []),
                ]}
              />
            )}
          </div>
          {wishBuilt && game && (
            <WishBuilt
              key={wishBuilt.issue}
              wish={wishBuilt}
              onGo={
                wishBuilt.at
                  ? () => {
                      sounds.confirm();
                      hop(world.project(wishBuilt.at!.lat, wishBuilt.at!.lon));
                    }
                  : wishBuilt.open
                    ? () => location.assign(`${import.meta.env.BASE_URL}?open=${encodeURIComponent(wishBuilt.open!)}`)
                    : null
              }
              onDone={() => wishes.heard(wishBuilt.issue)}
            />
          )}
          {calling && game && (
            <Crier
              key={calling.id}
              notice={calling}
              now={boardNow}
              onGo={
                calling.where
                  ? () => {
                      sounds.confirm();
                      hop(world.project(calling.where!.lat, calling.where!.lon));
                    }
                  : null
              }
              onDone={() => setHeard((h) => markHeard(calling.id, h))}
            />
          )}
          {reply && panel !== 'say' && overlay.kind === 'none' && game && visitors && (
            <QuickReply
              key={`${reply.from}:${reply.until}`}
              game={game}
              offer={reply}
              touch={touch}
              withA={replyWithA}
              onSay={() => {
                if (visitors.sayReply()) sounds.pop();
              }}
            />
          )}
          {panel === 'say' && overlay.kind === 'none' && game && visitors && (
            <SayFan game={game} visitors={visitors} touch={touch} onClose={() => setPanel(null)} />
          )}
          <RabbitCorner
            touch={touch}
            visitors={visitors}
            others={others}
            look={look}
            onLook={setLook}
            panel={panel}
            onPanel={setPanel}
            free={overlay.kind === 'none'}
            hunt={hunts.on}
            hunts={hunts.all}
            onGoTo={(id) => {
              const p = visitors?.where(id);
              if (!p) return;
              sounds.confirm();
              hop(p);
              setPanel(null);
            }}
          />
          <p className="attribution">{world.attribution}</p>
        </>
      )}

      {started && touch && !FULL_SCREEN.includes(overlay.kind) && <TouchPad />}

      {overlay.kind === 'talk' && (
        <div className="talk-layer">
          <DialogBox
            key={overlay.lines[0]}
            lines={overlay.lines}
            speaker={overlay.speaker}
            portrait={overlay.portrait}
            onDone={() => {
              closeOverlay();
              overlay.then?.();
            }}
            choices={overlay.choices}
          />
        </div>
      )}

      {overlay.kind === 'spots' && spots && (
        <SpotsMenu
          spots={openSpots}
          visited={spots.visited}
          onOpen={(loc) => travel(loc, true)}
          onGo={(loc) => travel(loc, false)}
          onClose={closeOverlay}
        />
      )}

      {overlay.kind === 'idea' && <IdeaBox street={street} onClose={closeOverlay} onJoin={() => setOverlay({ kind: 'join' })} />}
      {overlay.kind === 'join' && <JoinList onClose={closeOverlay} />}
      {overlay.kind === 'note' && <IdeaBox street={street} spot={{ id: overlay.loc.id, name: overlay.loc.name }} onClose={closeOverlay} onJoin={() => setOverlay({ kind: 'join' })} />}
      {started && <ListAsk clear={overlay.kind === 'none'} onJoin={() => setOverlay({ kind: 'join' })} />}

      {Scene && overlay.kind === 'scene' && (
        <FullScreen onError={closeOverlay}>
          <Scene location={overlay.loc} onExit={closeOverlay} />
        </FullScreen>
      )}

      {overlay.kind === 'minigame' && (
        <FullScreen onError={closeOverlay}>
          <ConeCatch
            onExit={(result) => {
              closeOverlay();
              overlay.then(result);
            }}
          />
        </FullScreen>
      )}

      {overlay.kind === 'arcade' && (
        <FullScreen onError={closeOverlay}>
          <DuckArcade onExit={closeOverlay} start={overlay.game} />
        </FullScreen>
      )}

      {overlay.kind === 'ride' && (
        <FullScreen onError={closeOverlay}>
          {overlay.ride === 'whirl' ? <GiantWhirl onExit={closeOverlay} /> : <FigureEight onExit={closeOverlay} />}
        </FullScreen>
      )}

      {overlay.kind === 'view' && (
        <FullScreen onError={closeOverlay}>
          <Viewfinder onExit={closeOverlay} />
        </FullScreen>
      )}

      {pelican.here && game && overlay.kind === 'none' && <Pelican game={game} onDone={pelican.gone} />}

      {!started && <TitleScreen onStart={start} board={<BoardCard on={onNow(notices, boardNow)} soon={comingUp(notices, boardNow)} now={boardNow} />} />}
    </main>
  );
}
