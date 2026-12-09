import { useEffect, useMemo, useState } from 'react';
import { locations } from '../content/locations';
import { LIMITS } from '../../relay/src/board';
import { fromLocalInput, latLonOf, latLonText, newNotice, noticeState, toLocalInput, type Board, type Notice } from './model';

type Status = { kind: 'idle' } | { kind: 'saving' } | { kind: 'saved'; at: string } | { kind: 'error'; message: string };

/**
 * The notice board's editor (relay/src/board.ts): what's on the island, by date. The title screen shows
 * what's on now and this week; the crier calls each one out once on the map. Saved to the relay behind
 * the same login as the page; live on the site within a minute.
 */
export function BoardEditor({ url }: { url: string }) {
  const [notices, setNotices] = useState<Notice[] | null>(null);
  const [saved, setSaved] = useState<string>('');
  const [meta, setMeta] = useState<Pick<Board, 'updated_at' | 'by'>>({ updated_at: null, by: null });
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [loadError, setLoadError] = useState<string | null>(null);
  const now = useMemo(() => Date.now(), [notices]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    fetch(url, { cache: 'no-cache' })
      .then(async (r) => {
        const body = (await r.json().catch(() => null)) as (Board & { error?: string }) | null;
        if (!r.ok || !body) throw new Error(body?.error ?? `HTTP ${r.status}`);
        setNotices(body.notices);
        setSaved(JSON.stringify(body.notices));
        setMeta({ updated_at: body.updated_at, by: body.by });
      })
      .catch((e: Error) => setLoadError(e.message));
  }, [url]);

  if (loadError) return <p className="admin-quiet">Couldn't read the board ({loadError}).</p>;
  if (!notices) return <p className="admin-quiet">Reading the board…</p>;

  const dirty = JSON.stringify(notices) !== saved;
  const change = (i: number, n: Partial<Notice>) => setNotices(notices.map((x, j) => (j === i ? { ...x, ...n } : x)));
  const save = async () => {
    setStatus({ kind: 'saving' });
    try {
      const r = await fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ notices }) });
      const body = (await r.json().catch(() => null)) as (Board & { error?: string }) | null;
      if (!r.ok || !body) throw new Error(body?.error ?? `HTTP ${r.status}`);
      setNotices(body.notices);
      setSaved(JSON.stringify(body.notices));
      setMeta({ updated_at: body.updated_at, by: body.by });
      setStatus({ kind: 'saved', at: body.updated_at ?? '' });
    } catch (e) {
      setStatus({ kind: 'error', message: (e as Error).message });
    }
  };

  return (
    <div className="board-editor">
      {notices.length === 0 && <p className="admin-quiet">Nothing on the board. The site shows nothing until there is.</p>}
      {notices.map((n, i) => (
        <fieldset key={n.id} className={`board-notice is-${noticeState(n, now).replace(' ', '-')}`}>
          <legend>
            {n.title || 'New notice'} <span className="board-state">{noticeState(n, now)}</span>
          </legend>
          <label>
            Headline
            <input value={n.title} maxLength={LIMITS.title} onChange={(e) => change(i, { title: e.target.value })} placeholder="Rabbits in windows" />
          </label>
          <label>
            A few words
            <textarea value={n.body} maxLength={LIMITS.body} rows={2} onChange={(e) => change(i, { body: e.target.value })} placeholder="Put a rabbit in your window this month." />
          </label>
          <div className="board-row">
            <label>
              Starts
              <input type="datetime-local" value={toLocalInput(n.starts)} onChange={(e) => fromLocalInput(e.target.value) && change(i, { starts: fromLocalInput(e.target.value) })} />
            </label>
            <label>
              Ends
              <input type="datetime-local" value={toLocalInput(n.ends)} onChange={(e) => fromLocalInput(e.target.value) && change(i, { ends: fromLocalInput(e.target.value) })} />
            </label>
          </div>
          <Where n={n} onChange={(where) => change(i, { where })} />
          <button className="board-remove" onClick={() => setNotices(notices.filter((_, j) => j !== i))}>
            Take it down
          </button>
        </fieldset>
      ))}
      <div className="board-actions">
        <button onClick={() => setNotices([...notices, newNotice(Date.now())])} disabled={notices.length >= LIMITS.notices}>
          + Add a notice
        </button>
        <button className="board-save" onClick={save} disabled={!dirty || status.kind === 'saving'}>
          {status.kind === 'saving' ? 'Saving…' : 'Save the board'}
        </button>
        <span className="admin-meta" aria-live="polite">
          {status.kind === 'error' && <span className="board-error">Not saved: {status.message}</span>}
          {status.kind === 'saved' && !dirty && 'Saved. On the site within a minute.'}
          {status.kind !== 'error' && !(status.kind === 'saved' && !dirty) && (dirty ? 'Changes not saved yet.' : meta.updated_at ? `Last saved ${new Date(meta.updated_at).toLocaleString()}${meta.by ? ` by ${meta.by}` : ''}.` : '')}
        </span>
      </div>
      <p className="admin-quiet admin-why">
        Times are this computer's time (Seattle). "On now" shows on the title screen and the crier calls it out once to each visitor; "coming up" (within a week) shows on the title screen as SOON. Finished notices drop off the site by themselves.
      </p>
    </div>
  );
}

/** where it is: none, one of the spots, or a lat/lon (pasted from a map) with a label */
function Where({ n, onChange }: { n: Notice; onChange(w: Notice['where']): void }) {
  const [text, setText] = useState(latLonText(n.where));
  useEffect(() => setText(latLonText(n.where)), [n.where]);
  const spot = locations.find((l) => n.where && l.lat === n.where.lat && l.lon === n.where.lon);
  return (
    <div className="board-row">
      <label>
        Where
        <select
          value={spot?.id ?? (n.where ? 'custom' : '')}
          onChange={(e) => {
            const v = e.target.value;
            const l = locations.find((x) => x.id === v);
            if (l) onChange({ label: l.name, lat: l.lat, lon: l.lon });
            else if (v === '') onChange(null);
            else onChange(n.where ?? { label: '', lat: 47.5612, lon: -122.3868 });
          }}
        >
          <option value="">nowhere in particular</option>
          {locations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.name}
            </option>
          ))}
          <option value="custom">somewhere else (lat, lon)</option>
        </select>
      </label>
      {n.where && !spot && (
        <>
          <label>
            Place name
            <input value={n.where.label} maxLength={LIMITS.label} onChange={(e) => onChange({ ...n.where!, label: e.target.value })} placeholder="Alki Beach" />
          </label>
          <label>
            Lat, lon
            <input
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                const p = latLonOf(e.target.value);
                if (p) onChange({ ...n.where!, ...p });
              }}
              placeholder="47.5793, -122.4093"
            />
          </label>
        </>
      )}
    </div>
  );
}
