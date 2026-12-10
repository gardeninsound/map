import { useMemo, useState, type ReactNode } from 'react';
import { buildArrows, buildBikeRabbit, buildPerson, buildRabbit, PAL } from '../../city';
import { DialogBox } from '../../ui/MikeDialog';
import { BurrowPanel } from '../../ui/BurrowPanel';
import { PocketPanel } from '../../ui/PocketPanel';
import { HudButtons } from '../../ui/HudButtons';
import { HUNTS } from '../../content/hunts';
import { BADGES, BADGE_WORDS } from '../../content/badges';
import { shelf } from '../../game/burrow';
import { badgeKey, badgeShelf, stepKey } from '../../game/badges';
import { thingId } from '../../game/pocket';
import { tokenUrl } from '../../game/tokens';
import { dress, FURS, HATS, LOOK_SCARVES } from '../../game/look';
import * as s from '../../game/sprites';
import { buildPony } from '../../game/ponySprites';
import { buildMermaid } from '../../game/mermaidSprites';
import { buildSquirrel } from '../../game/squirrelSprites';
import { drawTiny, TINY_H, tinyWidth } from '../../game/tinyFont';
import { ponies } from '../../content/ponies';
import { mermaids } from '../../content/mermaids';
import { raceAnimals } from '../../content/bikeRace';
import { canvasesIn, installations, playables, spotShot, tokenUses, type Installation, type Playable } from './sheet';
import { artUrl } from '../../content/art';
import { PagesNav } from '../PagesNav';
import { KeepSpecimens, MapSpecimens, SceneSpecimens, ScreenSpecimens, TalkSpecimens } from './Specimens';

const isCanvas = (v: unknown): v is HTMLCanvasElement => v instanceof HTMLCanvasElement;
const ZOOM = 3;

/** every sprite builder on the island, as /admin/design/ shows it (the same list pixelArt.test.ts checks) */
const SPRITES: { name: string; note: string; build(): unknown }[] = [
  { name: 'Your rabbit', note: 'buildRabbit: walking down, up, right', build: () => buildRabbit() },
  { name: 'On the bike', note: 'buildBikeRabbit (Shift)', build: () => buildBikeRabbit() },
  { name: 'A neighbor', note: 'buildPerson, colours per neighbor', build: () => buildPerson({ h: '#3b2a20', s: '#e8b48a', c: '#3a86ff', j: '#ff2e93', b: '#2b2350' }) },
  { name: 'Mike', note: 'buildMike', build: () => s.buildMike() },
  { name: 'Lemons', note: 'buildLemons: ripe (open) and unripe (coming soon)', build: () => s.buildLemons() },
  { name: 'Hearts', note: 'buildHearts, over the lemons', build: () => s.buildHearts() },
  { name: 'The snack crow', note: 'buildCrow', build: () => s.buildCrow() },
  { name: 'Gull', note: 'buildGull', build: () => s.buildGull() },
  { name: 'The chicken', note: 'buildChicken', build: () => s.buildChicken() },
  { name: 'Pegasus', note: 'buildPegasus', build: () => s.buildPegasus() },
  { name: 'Ham', note: 'buildHam', build: () => s.buildHam() },
  { name: 'The pelican', note: 'buildPelican', build: () => s.buildPelican() },
  { name: 'The rowboat', note: 'buildRowboat, round your rabbit', build: () => s.buildRowboat(buildRabbit()) },
  ...raceAnimals.map((a) => ({ name: `Racer: ${a.name}`, note: `buildAnimalBike('${a.kind}')`, build: () => s.buildAnimalBike(a.kind, a.jersey) })),
  ...ponies.map((p) => ({ name: `Pony: ${p.name}`, note: 'buildPony', build: () => buildPony(p.coat, p.mane) })),
  ...mermaids.map((m) => ({ name: `Mermaid: ${m.name}`, note: 'buildMermaid', build: () => buildMermaid(m.hair, m.tail) })),
  { name: 'Squirrel', note: 'buildSquirrel', build: () => buildSquirrel() },
  { name: 'Hint arrows', note: 'buildArrows', build: () => buildArrows() },
];

/** the map's CSS colours (src/city/ui/ui.css) */
const CSS_COLORS = ['--ink', '--paper', '--pink', '--teal', '--yellow', '--orange', '--sky'];

function Section({ id, title, why, children }: { id: string; title: string; why: string; children: ReactNode }) {
  return (
    <section className="design-section" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      <p className="design-why">{why}</p>
      {children}
    </section>
  );
}

function Frames({ of }: { of: unknown }) {
  const urls = useMemo(() => canvasesIn(of, isCanvas).map((c) => ({ url: c.toDataURL(), w: c.width, h: c.height })), [of]);
  return (
    <div className="design-frames">
      {urls.map((f, i) => (
        <img key={i} src={f.url} width={f.w * ZOOM} height={f.h * ZOOM} alt="" />
      ))}
    </div>
  );
}

function TinyText({ text }: { text: string }) {
  const url = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = tinyWidth(text) + 2;
    c.height = TINY_H + 2;
    drawTiny(c.getContext('2d')!, text, 1, 1, '#2b2350');
    return c.toDataURL();
  }, [text]);
  return <img className="design-tiny" src={url} alt={text} />;
}

const SITE = import.meta.env.BASE_URL;
const year = (d: string | null) => d?.slice(0, 4) ?? '';

/** One of Mike's pieces: its photo, whether it's open, what its scene is, and links straight to it on the map. */
function InstallationCard({ it }: { it: Installation }) {
  const { loc } = it;
  const span = it.from && year(it.from) !== year(it.to) ? `${year(it.from)}–${year(it.to)}` : year(it.from);
  const media = [it.stills && `${it.stills} photo${it.stills === 1 ? '' : 's'}`, it.videos && `${it.videos} video${it.videos === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
  return (
    <figure className={`design-install${it.open ? ' is-open' : ''}`} data-shot={it.open ? spotShot(loc.id) : undefined}>
      <div className="design-install-cover" style={{ background: it.cover?.color ?? `linear-gradient(135deg, ${loc.colors.p}, ${loc.colors.t})` }}>
        {it.cover && <img src={artUrl(loc.set, it.cover.id, true)} alt="" loading="lazy" />}
        <span className="design-install-status">{it.open ? 'OPEN' : 'COMING SOON'}</span>
        {it.cover && it.shot && <span className="design-install-tag">the real thing</span>}
      </div>
      {it.shot && (
        <div className="design-install-cover is-game">
          <img src={SITE + it.shot} alt="" loading="lazy" />
          <span className="design-install-tag">in the game</span>
        </div>
      )}
      <figcaption>
        <b>{loc.name}</b>
        <small>{loc.where}</small>
        <span>{it.scene ? `Scene: ${it.scene}` : 'No scene yet: Mike says his lines, the lemon is green'}</span>
        <span>{media ? `${media}${span ? `, ${span}` : ''}` : <em className="is-unused">no photos yet</em>}</span>
        {it.sharesWith.length > 0 && (
          <span className="is-unused">
            Photos from the shared "{loc.set}" folder, with {it.sharesWith.join(', ')}: not its own yet
          </span>
        )}
        {it.hunts.length > 0 && <span>On the hunt: {it.hunts.join(', ')}</span>}
        {loc.approx && <span className="is-unused">The pin is a guess: Mike to confirm</span>}
        {loc.greeting[0] && <q>{loc.greeting[0]}</q>}
        <span className="design-install-links">
          <a href={`${SITE}?at=${loc.lat},${loc.lon}`}>On the map</a>
          {it.open && (
            <a href={`${SITE}?open=scene:${loc.id}`} data-shoot>
              Open the scene
            </a>
          )}
        </span>
      </figcaption>
    </figure>
  );
}

/** One file a game ships: a picture (with its size once it loads) or a sound to play. */
function ShippedFile({ path }: { path: string }) {
  const [size, setSize] = useState('');
  const name = path.split('/').pop()!;
  if (/\.(mp3|ogg|wav)$/.test(path))
    return (
      <li className="design-file is-sound">
        <audio controls preload="none" src={SITE + path} />
        <small>{name}</small>
      </li>
    );
  return (
    <li className="design-file">
      <a href={SITE + path} target="_blank" rel="noreferrer">
        <img src={SITE + path} alt="" loading="lazy" onLoad={(e) => setSize(`${e.currentTarget.naturalWidth}×${e.currentTarget.naturalHeight}`)} />
      </a>
      <small>
        {name} {size && <em>{size}</em>}
      </small>
    </li>
  );
}

/** A game or ride: a still of it running (or its cabinet, drawn in its colours), what it is, its files, and a link to play. */
function PlayableCard({ p }: { p: Playable }) {
  return (
    <figure className={`design-play${p.ready ? ' is-ready' : ''}`} data-shot={p.open ? p.id : undefined}>
      <div className="design-play-cover">
        {p.shot ? (
          <img src={SITE + p.shot} alt="" loading="lazy" />
        ) : p.colors ? (
          <div className="design-cabinet" style={{ background: p.colors.body, borderColor: p.colors.trim }}>
            <span className="design-cabinet-marquee" style={{ color: p.colors.trim }}>
              {p.name}
            </span>
            <span className="design-cabinet-screen" style={{ background: p.colors.screen }} />
          </div>
        ) : (
          <span className="design-play-none">no still yet: npm run design:shots</span>
        )}
        <span className="design-install-status">{p.ready ? p.kind.toUpperCase() : 'COMING SOON'}</span>
      </div>
      <figcaption>
        <b>{p.name}</b>
        <small>{p.how.replace(/\{A\}/g, 'A')}</small>
        <span>{p.blurb}</span>
        {p.colors && (
          <span className="design-play-colors">
            {Object.entries(p.colors).map(([k, c]) => (
              <i key={k} style={{ background: c }} title={`${k} ${c}`} />
            ))}
            <small>body, screen, trim</small>
          </span>
        )}
        {p.files.length > 0 && (
          <ul className="design-files">
            {p.files.map((f) => (
              <ShippedFile key={f} path={f} />
            ))}
          </ul>
        )}
        {p.open && (
          <span className="design-install-links">
            <a href={SITE + p.open} data-shoot>
              Play
            </a>
          </span>
        )}
      </figcaption>
    </figure>
  );
}

/** a pocket made up for the specimens: one badge earned, the mermaids one of three, a hunt half done */
const SAMPLE_AT = '2026-12-10T12:00:00Z';
const samplePocket = {
  [badgeKey('fairy-ring')]: SAMPLE_AT,
  [stepKey('mermaid-friend', 'coral')]: SAMPLE_AT,
  ...Object.fromEntries((HUNTS[0]?.finds ?? []).slice(0, 4).map((f) => [thingId(HUNTS[0]!.id, f.id), SAMPLE_AT])),
};

/**
 * /admin/design/: the island's art and UI in one place, for Mike and Jim (and anyone drawing something new) to see
 * what's there and keep new work in step. Everything is drawn by the map's own code and CSS.
 */
export function DesignPage() {
  const sprites = useMemo(() => SPRITES.map((sp) => ({ ...sp, frames: sp.build() })), []);
  const looks = useMemo(() => FURS.map((_, fur) => dress(buildRabbit(LOOK_SCARVES[fur % LOOK_SCARVES.length]), { fur, scarf: fur % LOOK_SCARVES.length, hat: (fur + 1) % HATS.length }).down), []);
  const [dialog, setDialog] = useState(0);
  const hunt = HUNTS[0]!;
  const pieces = useMemo(() => installations(), []);
  const open = pieces.filter((p) => p.open).length;
  const games = useMemo(() => playables(), []);

  return (
    <div className="design-page">
      <header className="design-head">
        <PagesNav current="design" />
        <p className="design-kicker">Garden in Sound · for Mike and Jim</p>
        <h1>The island's design</h1>
        <p className="design-why">
          Every piece of art and UI on the map, drawn by the map's own code: change a sprite or a style and it changes here too. Pixel art is drawn at 1 px per pixel and shown here {ZOOM}× (the map
          scales it the same way).
        </p>
        <nav className="design-nav">
          {[
            ['installations', 'Installations'],
            ['games', 'Games & rides'],
            ['colors', 'Colours'],
            ['type', 'Type'],
            ['badges', 'Badges'],
            ['tokens', 'Tokens'],
            ['sprites', 'Characters'],
            ['looks', 'Looks'],
            ['ui', 'UI'],
            ['ui-map', 'On the map'],
            ['ui-talk', 'Talking'],
            ['ui-scenes', 'Scenes'],
            ['ui-screens', 'Screens'],
          ].map(([id, label]) => (
            <a key={id} href={`#${id}`}>
              {label}
            </a>
          ))}
        </nav>
      </header>

      <Section
        id="installations"
        title="Installations"
        why={`Mike's pieces around West Seattle, each a lemon on the map (content/places.csv → npm run places; photos in public/art/<set>/). ${open} of ${pieces.length} are open, with a scene; the rest are coming soon.`}
      >
        <div className="design-installs">
          {pieces.map((it) => (
            <InstallationCard key={it.loc.id} it={it} />
          ))}
        </div>
      </Section>

      <Section
        id="games"
        title="Games & rides"
        why={`The Duck Arcade and its cabinets (content/duckArcade.ts), Luna Park's rides and the viewfinder: ${games.filter((g) => g.ready).length} ready, ${games.filter((g) => !g.ready).length} coming soon. Stills by npm run design:shots; a cabinet's files are its \`files\` there. The art spots' own scenes are under Installations.`}
      >
        <div className="design-installs">
          {games.map((p) => (
            <PlayableCard key={p.id} p={p} />
          ))}
        </div>
      </Section>

      <Section id="colors" title="Colours" why="The UI's colours (src/city/ui/ui.css) and the map's palette (PAL, src/city/render/palette.ts). Pixel art outlines are ink: #2b2350.">
        <div className="design-swatches">
          {CSS_COLORS.map((v) => (
            <figure key={v}>
              <span style={{ background: `var(${v})` }} />
              <figcaption>{v}</figcaption>
            </figure>
          ))}
        </div>
        <div className="design-swatches is-small">
          {Object.entries(PAL)
            .filter(([, c]) => typeof c === 'string')
            .map(([k, c]) => (
              <figure key={k}>
                <span style={{ background: c as string }} />
                <figcaption>{k}</figcaption>
              </figure>
            ))}
        </div>
      </Section>

      <Section id="type" title="Type" why="Press Start 2P for labels, buttons and titles; Pixelify Sans for reading; the 3×5 tiny font for bubbles and name tags on the map.">
        <p className="design-sample is-pixel">PRESS START 2P · GO CHECK IT OUT SUNSHINE!</p>
        <p className="design-sample is-body">Pixelify Sans: the words you read in dialogs, hints and the idea box.</p>
        <div className="design-sample">
          <TinyText text="TINY FONT: HELLO RABBIT" />
        </div>
      </Section>

      <Section id="badges" title="Badges" why={`The burrow's badges (src/content/badges.ts, art in src/game/tokens.ts), earned and as their outline. ${BADGE_WORDS.rows.place} and ${BADGE_WORDS.rows.doing}; hunt medals are below.`}>
        <div className="design-cards">
          {BADGES.map((b) => (
            <figure key={b.id} className="design-card">
              <div className="design-pair">
                <img src={tokenUrl(b.token)} width={16 * ZOOM} height={16 * ZOOM} alt="" />
                <img className="is-outline" src={tokenUrl(b.token)} width={16 * ZOOM} height={16 * ZOOM} alt="" />
              </div>
              <figcaption>
                <b>{b.name}</b>
                <small>{b.kind}{b.steps ? ` · ${b.steps.length} steps` : ''} · token {b.token}</small>
                <span>{b.earned}</span>
                <em>{b.hint}</em>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section id="tokens" title="Tokens" why="Every 16×16 token (src/game/tokens.ts) and where it's used: the hunts' finds and medals, and the badges.">
        <div className="design-cards is-tokens">
          {tokenUses().map((t) => (
            <figure key={t.key} className="design-card">
              <img src={tokenUrl(t.key)} width={16 * ZOOM} height={16 * ZOOM} alt="" />
              <figcaption>
                <b>{t.key}</b>
                {t.uses.length ? t.uses.map((u) => <small key={u}>{u}</small>) : <small className="is-unused">not used yet</small>}
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section id="sprites" title="Characters" why="Every sprite builder's frames (src/game/sprites.ts and friends; pixelArt.test.ts checks the same list).">
        <div className="design-sprites">
          {sprites.map((sp) => (
            <figure key={sp.name} className="design-sprite">
              <Frames of={sp.frames} />
              <figcaption>
                <b>{sp.name}</b> <small>{sp.note}</small>
              </figcaption>
            </figure>
          ))}
        </div>
      </Section>

      <Section id="looks" title="Looks" why={`Your rabbit in each fur, with a scarf and a hat (LOOK; src/game/look.ts): ${FURS.length} furs, ${LOOK_SCARVES.length} scarves, ${HATS.length} hats.`}>
        <div className="design-sprites">
          {looks.map((frames, i) => (
            <figure key={i} className="design-sprite">
              <Frames of={frames} />
            </figure>
          ))}
        </div>
      </Section>

      <Section id="ui" title="UI" why="The real components with made-up data: what each looks like on the map.">
        <div className="design-ui">
          <figure className="specimen">
            <figcaption>Buttons: the HUD and the rabbit corner</figcaption>
            <div className="design-buttons">
              <HudButtons touch={false} open={null} mapOpen={false} onSpots={() => {}} onMap={() => {}} onIdea={() => {}} />
              <div className="rabbit-corner">
                <div className="rabbit-corner-buttons">
                  <button>LOOK</button>
                  <button className="corner-pocket">✦ POCKET 4/9</button>
                  <button className="corner-burrow" aria-pressed="true">
                    ⌂ BURROW
                  </button>
                  <button>♥ SAY</button>
                </div>
              </div>
            </div>
          </figure>
          <figure className="specimen is-dialog">
            <figcaption>Dialog (DialogBox): click it to go on</figcaption>
            <DialogBox
              key={dialog}
              speaker="Mike"
              lines={['Hey there sunshine! This is how anyone on the island talks to you.', 'Press {A} to go on, and pick an answer when there are choices.']}
              choices={[
                { label: 'Sounds good', onPick: () => setDialog((d) => d + 1) },
                { label: 'Again', onPick: () => setDialog((d) => d + 1) },
              ]}
              onDone={() => setDialog((d) => d + 1)}
            />
          </figure>
          <figure className="specimen">
            <figcaption>"New badge!" (BadgeToast)</figcaption>
            <div className="badge-toast">
              <img src={tokenUrl('fairyRing')} alt="" />
              <span>
                <small>{BADGE_WORDS.newBadge}</small>
                <b>FAIRY RING</b>
                <span className="badge-toast-line">{BADGES[0]!.earned}</span>
                <small className="badge-toast-more">{BADGE_WORDS.toast}</small>
              </span>
            </div>
          </figure>
          <figure className="specimen">
            <figcaption>The burrow (BurrowPanel): a found badge, outlines, progress</figcaption>
            <BurrowPanel hunts={shelf(HUNTS, samplePocket, Date.parse(SAMPLE_AT), hunt.id)} others={badgeShelf(samplePocket)} onClose={() => {}} />
          </figure>
          <figure className="specimen">
            <figcaption>The pocket (PocketPanel): {hunt.title}, with your own pocket</figcaption>
            <PocketPanel hunt={hunt} onClose={() => {}} />
          </figure>
          <KeepSpecimens />
        </div>
      </Section>

      <Section id="ui-map" title="On the map" why="What sits over the map while you walk: signs, the compass, the cards, the crier, the LOOK panel, the touch D-pad and SPOTS (src/ui/, src/city/ui/).">
        <div className="design-ui">
          <MapSpecimens />
        </div>
      </Section>

      <Section id="ui-talk" title="Talking" why="The talking tools between rabbits, behind the talk switch on /admin/ (src/ui/CLAUDE.md).">
        <div className="design-ui">
          <TalkSpecimens />
        </div>
      </Section>

      <Section id="ui-scenes" title="Scenes" why="The pieces the photo scenes share (src/experiences/sceneParts.tsx): the slideshows and the Power Box time-lapse.">
        <div className="design-ui">
          <SceneSpecimens />
        </div>
      </Section>

      <Section id="ui-screens" title="Screens" why="The screens that take over the whole map. They take the keys or load the captcha, so each waits for SHOW.">
        <div className="design-ui">
          <ScreenSpecimens />
        </div>
      </Section>
    </div>
  );
}

