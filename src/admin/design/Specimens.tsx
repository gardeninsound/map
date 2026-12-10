import { useState, type ReactNode } from 'react';
import { Compass, NearbyCard, StreetSign, TouchPad, type CityGame, type Target } from '../../city';
import { Crier, BoardCard, WishBuilt } from '../../ui/Crier';
import { SpotsMenu } from '../../ui/SpotsMenu';
import { LookPicker } from '../../ui/LookPicker';
import { SaveBox } from '../../ui/SaveBox';
import { SayFan } from '../../ui/SayFan';
import { QuickReply } from '../../ui/QuickReply';
import { TitleScreen } from '../../ui/TitleScreen';
import { IdeaBox } from '../../ui/IdeaBox';
import { JoinList } from '../../ui/JoinList';
import { locations } from '../../content/locations';
import { emoteIndex } from '../../game/sayFan';
import type { Look } from '../../game/look';
import type { Visitors } from '../../game/plugins/visitors';
import type { PlacedLocation } from '../../game/plugins/artSpots';
import type { Notice } from '../../net/board';
import { boxFramePath, boxFrames } from '../../content/powerBox';
import { artManifest } from '../../content/artManifest';
import { SPEEDS, START_SPEED } from '../../experiences/boxLapse';
import { Filmstrip, Quip, SceneBar, SpeedButtons, StatChips, Timeline } from '../../experiences/sceneParts';

/**
 * /admin/design/'s UI specimens past the first few: the real components with made-up data. Overlays that sit on the
 * whole screen are drawn inside a Stage (a box that holds `position: fixed` children). Ones that take over the keys
 * (the SAY fan, the title screen) or load the captcha (the idea box, the list) wait behind SHOW IT.
 */

const noop = () => {};
/** a stand-in for the game, for the overlays that follow your rabbit: it stands in the middle of the stage */
const fakeGame = (x: number, y: number) =>
  ({ screenPoint: () => ({ x, y }), scale: 3, player: { pos: { x: 0, y: 0 } }, world: { tileMeters: 2.4 } }) as unknown as CityGame;
const fakeVisitors = { emote: () => true } as unknown as Visitors;

const SOON = Date.parse('2026-12-10T12:00:00Z');
const notice: Notice = {
  id: 'sample',
  title: 'Paint night at the Power Box',
  body: 'Bring a brush. We start at dusk.',
  where: { label: 'Fauntleroy Way SW', lat: 47.5615, lon: -122.3818 },
  starts: '2026-12-10T10:00:00Z',
  ends: '2026-12-10T20:00:00Z',
};
const later: Notice = { ...notice, id: 'later', title: 'Low tide at Alki', body: '', where: { label: 'Alki', lat: 47.5793, lon: -122.4093 }, starts: '2026-12-14T18:00:00Z', ends: '2026-12-14T20:00:00Z' };
/** SPOTS lists the open ones, as on the map */
const placed: PlacedLocation[] = locations.filter((l) => l.experience).map((l) => ({ ...l, x: 0, y: 0 }));
const target = { key: 'sample', kind: 'spot', x: 0, y: 0, label: { name: 'The Power Box', where: 'Fauntleroy Way SW · by LA Fitness', verb: 'take a look' } } as Target;

function Stage({ height, width, children, className = '' }: { height: number; width?: number; children: ReactNode; className?: string }) {
  return (
    <div className={`design-stage ${className}`.trim()} style={{ height, width }}>
      {children}
    </div>
  );
}

/** a button that mounts its specimen only when asked */
function ShowIt({ label, height, width, children }: { label: string; height: number; width?: number; children(close: () => void): ReactNode }) {
  const [on, setOn] = useState(false);
  if (!on) return <button className="design-show" onClick={() => setOn(true)}>▶ SHOW {label}</button>;
  return (
    <Stage height={height} width={width}>
      {children(() => setOn(false))}
    </Stage>
  );
}

function Specimen({ caption, wide = false, children }: { caption: string; wide?: boolean; children: ReactNode }) {
  return (
    <figure className={`specimen${wide ? ' is-wide' : ''}`}>
      <figcaption>{caption}</figcaption>
      {children}
    </figure>
  );
}

export function MapSpecimens() {
  const [look, setLook] = useState<Look>({ fur: 0, scarf: 0, hat: 1 });
  return (
    <>
      <Specimen caption="The street sign and the shop you're outside (StreetSign)">
        <Stage height={130} width={360}>
          <StreetSign name="California Ave SW" storefront="Easy Street Records" />
        </Stage>
      </Specimen>
      <Specimen caption="The nearest art spot (Compass)">
        <Stage height={110} width={300}>
          <Compass game={fakeGame(0, 0)} spots={() => [{ id: 'rush-hour', name: 'Rush Hour', x: 60, y: -80 }]} />
        </Stage>
      </Specimen>
      <Specimen caption="What you're next to (NearbyCard)">
        <Stage height={150} width={460}>
          <NearbyCard target={target} />
        </Stage>
      </Specimen>
      <Specimen caption="The crier: a notice from /admin/ (Crier)">
        <Stage height={340} width={440}>
          <Crier notice={notice} now={SOON} onGo={noop} onDone={noop} />
        </Stage>
      </Specimen>
      <Specimen caption="Your idea is built (WishBuilt)">
        <Stage height={250} width={420}>
          <WishBuilt wish={{ issue: 41, text: 'A giant swing at Luna Park', at: null, open: 'ride:whirl', story: 'pr-90' }} onGo={noop} onDone={noop} />
        </Stage>
      </Specimen>
      <Specimen caption="LOOK: fur, scarf and hat (LookPicker)">
        <LookPicker look={look} onChange={setLook} onClose={noop} />
      </Specimen>
      <Specimen caption="The D-pad on touch screens (TouchPad)">
        <Stage height={240} width={560}>
          <TouchPad showB />
        </Stage>
      </Specimen>
      <Specimen caption="SPOTS: every installation (SpotsMenu)" wide>
        <Stage height={560}>
          <SpotsMenu spots={placed} visited={new Set(['cup', 'rush-hour'])} onOpen={noop} onGo={noop} onClose={noop} />
        </Stage>
      </Specimen>
    </>
  );
}

export function TalkSpecimens() {
  return (
    <>
      <Specimen caption="The SAY fan, round your rabbit (SayFan; it takes the arrow keys while it's open)">
        <ShowIt label="THE FAN" height={280} width={460}>
          {(close) => <SayFan game={fakeGame(230, 150)} visitors={fakeVisitors} touch={false} onClose={close} />}
        </ShowIt>
      </Specimen>
      <Specimen caption="A quick reply under your rabbit's feet (QuickReply)">
        <Stage height={120} width={300}>
          <QuickReply game={fakeGame(150, 40)} offer={{ from: 'sample-rabbit', emote: emoteIndex('Hi!'), until: Infinity }} touch={false} withA onSay={noop} />
        </Stage>
      </Specimen>
    </>
  );
}

export function KeepSpecimens() {
  return (
    <Specimen caption="Save my rabbit, at the bottom of the burrow (SaveBox): with a code, and without">
      <div className="design-buttons">
        <SaveBox save={{ code: 'MOSS-LEMON-42', busy: false, error: null, start: noop, use: noop }} />
        <SaveBox save={{ code: null, busy: false, error: null, start: noop, use: noop }} />
      </div>
    </Specimen>
  );
}

/** the Power Box's first few versions, as the photo scenes show them */
const sampleFrames = boxFrames.slice(0, 8).map((f) => {
  const a = artManifest['fauntleroy-power-box']?.find((x) => x.id === f.id);
  return { id: f.id, date: a?.date ?? '2024-01-01', color: a?.color ?? '#888', thumb: `${import.meta.env.BASE_URL}${boxFramePath(f.id)}` };
});

export function SceneSpecimens() {
  const [at, setAt] = useState(3);
  const [speed, setSpeed] = useState<number>(START_SPEED);
  const dates = sampleFrames.map((f) => f.date);
  return (
    <>
      <Specimen caption="Across the top of a scene (SceneBar)" wide>
        <div className="design-scene">
          <SceneBar title="The Power Box" where="Fauntleroy Way SW · by LA Fitness" at={at} total={sampleFrames.length} date={dates[at]!} />
        </div>
      </Specimen>
      <Specimen caption={`The time-lapse's timeline and speeds (Timeline, SpeedButtons: ${SPEEDS.map((s) => `${s.label} ${s.fps}/s`).join(', ')}); drag it`} wide>
        <div className="design-scene">
          <Timeline dates={dates} at={at} label="Sample timeline" onScrub={setAt} />
          <div className="scene-controls">
            <button aria-label="Previous version" onClick={() => setAt((i) => Math.max(0, i - 1))}>◀</button>
            <button className="primary">▶ PLAY</button>
            <button aria-label="Next version" onClick={() => setAt((i) => Math.min(dates.length - 1, i + 1))}>▶</button>
            <SpeedButtons speed={speed} label="Speed" onPick={setSpeed} />
            <button>LEAVE</button>
          </div>
        </div>
      </Specimen>
      <Specimen caption="Every version as a thumbnail (Filmstrip, the photo slideshows)" wide>
        <div className="design-scene">
          <Filmstrip frames={sampleFrames} shown={at} label="Sample filmstrip" onPick={setAt} />
        </div>
      </Specimen>
      <Specimen caption="Mike pipes up (Quip) and the facts over an intro (StatChips)">
        <div className="design-scene is-quip">
          <StatChips items={['25 versions', 'OCT 2023 – MAY 2026']} />
          <Quip line="Every week or two, a new word. The neighbors started checking on it like the weather." className="is-still" />
        </div>
      </Specimen>
    </>
  );
}

export function ScreenSpecimens() {
  return (
    <>
      <Specimen caption="The title screen, with the notice board (TitleScreen, BoardCard; it takes {A} while it's open)" wide>
        <ShowIt label="THE TITLE SCREEN" height={760}>
          {() => <TitleScreen onStart={noop} board={<BoardCard on={[notice]} soon={[later]} now={SOON} />} />}
        </ShowIt>
      </Specimen>
      <Specimen caption="The idea box (IdeaBox; loads the captcha)" wide>
        <ShowIt label="THE IDEA BOX" height={680}>
          {(close) => <IdeaBox street="California Ave SW" onClose={close} />}
        </ShowIt>
      </Specimen>
      <Specimen caption="Join the list, from the title screen (JoinList; loads the captcha)">
        <ShowIt label="THE LIST" height={460} width={560}>
          {(close) => <JoinList onClose={close} />}
        </ShowIt>
      </Specimen>
    </>
  );
}
