import { useEffect, useState } from 'react';
import { letterCsv, type Subscriber } from './model';

/**
 * The newsletter list (wish/src/letter.ts): how many, a CSV to import into a newsletter when there is one
 * (with each one's consent record), and the addresses with "forget". Behind the same login as the rest.
 */
export function LetterList({ url }: { url: string }) {
  const [list, setList] = useState<Subscriber[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const call = (init?: RequestInit, q = '') =>
    fetch(`${url}${q}`, { cache: 'no-cache', ...init })
      .then(async (r) => {
        const body = (await r.json().catch(() => null)) as { list?: Subscriber[]; error?: string } | null;
        if (!r.ok || !body?.list) throw new Error(body?.error ?? `HTTP ${r.status}`);
        setList(body.list);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  useEffect(() => void call(), [url]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !list) return <p className="admin-quiet">Couldn't read it ({error}).</p>;
  if (!list) return <p className="admin-quiet">Reading…</p>;
  const download = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([letterCsv(list)], { type: 'text/csv' }));
    a.download = `garden-list-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const where = (s: string) => (s === 'title' ? 'title screen' : s === 'idea-box' ? 'idea box' : s);
  return (
    <>
      <p className="admin-letter-count">
        <b>{list.length}</b> on the list{' '}
        {list.length > 0 && (
          <button className="admin-forget" onClick={download}>
            download CSV
          </button>
        )}
      </p>
      {list.length > 0 && (
        <details>
          <summary>Show the addresses</summary>
          <ul className="admin-waiters">
            {list.map((s) => (
              <li key={s.email}>
                {s.email} <span className="admin-meta">· {where(s.source)}, {new Date(s.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span>{' '}
                <button className="admin-forget" onClick={() => window.confirm(`Take ${s.email} off the list?`) && void call({ method: 'DELETE' }, `?email=${encodeURIComponent(s.email)}`)}>
                  forget
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
