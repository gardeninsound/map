import { useEffect, useState } from 'react';
import { ageDays, ageLabel, type GhIssue, type Waiter } from './model';

/**
 * Who asked to hear when their wish is built (the idea box's "tell me when it's built"; wish/src/waiting.ts).
 * When a wish is closed as done, the idea box emails Mike and Jim these addresses and forgets them; until
 * then they're here. "Forget" deletes one (someone asked, or it was a mistake). Never shown anywhere else.
 */
export function WaitingList({ url, issues }: { url: string; issues: GhIssue[] | null }) {
  const [list, setList] = useState<Waiter[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const now = Date.now();

  const call = (init?: RequestInit, q = '') =>
    fetch(`${url}${q}`, { cache: 'no-cache', ...init })
      .then(async (r) => {
        const body = (await r.json().catch(() => null)) as { waiting?: Waiter[]; error?: string } | null;
        if (!r.ok || !body?.waiting) throw new Error(body?.error ?? `HTTP ${r.status}`);
        setList(body.waiting);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  useEffect(() => void call(), [url]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error && !list) return <p className="admin-quiet">Couldn't read it ({error}).</p>;
  if (!list) return <p className="admin-quiet">Reading…</p>;
  if (!list.length) return <p className="admin-quiet">Nobody's waiting to hear back.</p>;
  const titleOf = (n: number) => issues?.find((i) => i.number === n)?.title.replace(/^(\[preview [^\]]+\] )?Idea: /, '');
  return (
    <ul className="admin-list">
      {list.map((w) => (
        <li key={w.issue}>
          <a href={`https://github.com/gardeninsound/map/issues/${w.issue}`}>#{w.issue}</a> {titleOf(w.issue) ?? ''}{' '}
          <span className="admin-meta">· waiting {ageLabel(ageDays(w.since, now))}</span>
          <ul className="admin-waiters">
            {w.emails.map((e) => (
              <li key={e}>
                {e}{' '}
                <button
                  className="admin-forget"
                  onClick={() => window.confirm(`Forget ${e} for #${w.issue}?`) && void call({ method: 'DELETE' }, `?email=${encodeURIComponent(e)}&issue=${w.issue}`)}
                >
                  forget
                </button>
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
