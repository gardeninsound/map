import { whenLabel, type Notice } from '../net/board';
import { crier } from '../content/board';

/**
 * The crier: calls out a notice from the board once on the map (net/board.ts `toCall`), in a card
 * under the street sign. It never stops you walking. GO THERE hops you to the notice's place;
 * OK puts it away for good (this browser remembers it heard it).
 */
export function Crier({ notice, now, onGo, onDone }: { notice: Notice; now: number; onGo: (() => void) | null; onDone(): void }) {
  return (
    <aside className="crier" aria-live="polite" aria-label="The crier">
      <p className="crier-kicker">{crier.kicker}</p>
      <h2 className="crier-title">{notice.title}</h2>
      {notice.body && <p className="crier-body">{notice.body}</p>}
      <p className="crier-when">
        {whenLabel(notice, now)}
        {notice.where?.label ? ` · ${notice.where.label}` : ''}
      </p>
      <div className="crier-buttons">
        {onGo && (
          <button
            onClick={() => {
              onGo();
              onDone();
            }}
          >
            {crier.go}
          </button>
        )}
        <button onClick={onDone}>{crier.ok}</button>
      </div>
    </aside>
  );
}

/** "On the island now" on the title screen: what's on and what's coming up this week */
export function BoardCard({ on, soon, now }: { on: Notice[]; soon: Notice[]; now: number }) {
  if (!on.length && !soon.length) return null;
  return (
    <section className="title-board" aria-label={crier.heading}>
      <h2>{crier.heading}</h2>
      <ul>
        {[...on, ...soon].map((n) => (
          <li key={n.id} className={on.includes(n) ? 'is-on' : 'is-soon'}>
            <b>{n.title}</b>
            <span>
              {on.includes(n) ? '' : `${crier.soon} · `}
              {whenLabel(n, now)}
              {n.where?.label ? ` · ${n.where.label}` : ''}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

