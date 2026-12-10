import { adminFetch } from './api';
import { useEffect, useMemo, useState } from 'react';
import { huntsWithSwitches, KNOWN_SWITCHES } from '../net/switches';
import { HUNTS } from '../content/hunts';
import { clashes } from '../game/hunt';
import { fromLocalInput, switchWords, toLocalInput, type Board, type Switch } from './model';

type Status = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved' } | { kind: 'error'; message: string };
type Mode = 'default' | 'on' | 'off';

/**
 * The switches (relay/src/switches.ts): turn a feature on or off by date, without a deploy. Kept beside
 * the notice board (same URL, same login); this editor sends only the switches, the board's editor only
 * the notices. Live on the site within a minute. Which features have one: src/net/switches.ts.
 */
export function SwitchesEditor({ url }: { url: string }) {
  const [switches, setSwitches] = useState<Switch[] | null>(null);
  const [saved, setSaved] = useState('');
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [loadError, setLoadError] = useState<string | null>(null);
  const now = useMemo(() => Date.now(), [switches]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    adminFetch<Board>(url)
      .then((body) => {
        setSwitches(body.switches ?? []);
        setSaved(JSON.stringify(body.switches ?? []));
      })
      .catch((e: Error) => setLoadError(e.message));
  }, [url]);

  if (loadError) return <p className="admin-quiet">Couldn't read the switches ({loadError}).</p>;
  if (!switches) return <p className="admin-quiet">Reading the switches…</p>;

  const dirty = JSON.stringify(switches) !== saved;
  const set = (key: string, s: Switch | null) => setSwitches([...switches.filter((x) => x.key !== key), ...(s ? [s] : [])].sort((a, b) => a.key.localeCompare(b.key)));
  const save = async () => {
    setStatus({ kind: 'saving' });
    try {
      const body = await adminFetch<Board>(url, { method: 'PUT', send: { switches } });
      setSwitches(body.switches);
      setSaved(JSON.stringify(body.switches));
      setStatus({ kind: 'saved' });
    } catch (e) {
      setStatus({ kind: 'error', message: (e as Error).message });
    }
  };
  // features the site no longer has, still with a switch: shown so they can be cleared
  // only one hunt shows at a time: say so when two would be on together
  const clash = clashes(huntsWithSwitches(HUNTS, switches), now);
  const known = [...KNOWN_SWITCHES, ...switches.filter((s) => !KNOWN_SWITCHES.some((k) => k.key === s.key)).map((s) => ({ key: s.key, label: s.key, byDefault: 'gone from the site' }))];

  return (
    <div className="board-editor switches-editor">
      {known.map((k) => {
        const s = switches.find((x) => x.key === k.key);
        const mode: Mode = !s ? 'default' : s.on ? 'on' : 'off';
        const w = switchWords(s, k.byDefault, now);
        return (
          <fieldset key={k.key} className={`board-notice is-${w.state}`}>
            <legend>
              {k.label} <span className="board-state">{w.words}</span>
            </legend>
            <div className="board-row">
              <label>
                Switch
                <select
                  value={mode}
                  onChange={(e) => {
                    const m = e.target.value as Mode;
                    set(k.key, m === 'default' ? null : { key: k.key, on: m === 'on', starts: m === 'on' ? (s?.starts ?? null) : null, ends: m === 'on' ? (s?.ends ?? null) : null });
                  }}
                >
                  <option value="default">no switch (the code says {k.byDefault})</option>
                  <option value="on">on</option>
                  <option value="off">off</option>
                </select>
              </label>
              {s?.on && (
                <>
                  <label>
                    From (blank: now)
                    <input type="datetime-local" value={s.starts ? toLocalInput(s.starts) : ''} onChange={(e) => set(k.key, { ...s, starts: fromLocalInput(e.target.value) || null })} />
                  </label>
                  <label>
                    Until (blank: no end)
                    <input type="datetime-local" value={s.ends ? toLocalInput(s.ends) : ''} onChange={(e) => set(k.key, { ...s, ends: fromLocalInput(e.target.value) || null })} />
                  </label>
                </>
              )}
            </div>
          </fieldset>
        );
      })}
      {clash.map(([a, b]) => (
        <p key={`${a.id}+${b.id}`} className="board-error" role="alert">
          {a.title} and {b.title} overlap. Only one hunt shows at a time, so {b.title} won't appear until {a.title} is over. Give them dates that don't overlap.
        </p>
      ))}
      <div className="board-actions">
        <button className="board-save" onClick={save} disabled={!dirty || status.kind === 'saving'}>
          {status.kind === 'saving' ? 'Saving…' : 'Save the switches'}
        </button>
        <span className="admin-meta" aria-live="polite">
          {status.kind === 'error' && <span className="board-error">Not saved: {status.message}</span>}
          {status.kind === 'saved' && !dirty && 'Saved. On the site within a minute.'}
          {status.kind !== 'error' && dirty && 'Changes not saved yet.'}
        </span>
      </div>
      <p className="admin-quiet admin-why">
        A switch decides instead of the code: "on" between its dates (either can be blank), or "off". With an end date, a hunt's pocket counts down to it; post a notice on the board too, so people hear it's ending. To try one out before switching it on, add <code>?on=hunt:spine</code> to the address.
      </p>
    </div>
  );
}
