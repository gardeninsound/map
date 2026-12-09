import { useEffect, useState } from 'react';
import type { Waiter } from './model';

/**
 * Who asked to hear when their wish is built (the idea box's "tell me when it's built"; wish/src/waiting.ts),
 * read from the wish Worker behind the same login. Shown under each wish in "Wishes waiting in the idea box";
 * "forget" deletes one address (someone asked, or it was a mistake). Never shown anywhere else.
 */
export function useWaiting(url: string) {
  const [list, setList] = useState<Waiter[] | null>(null);
  const [error, setError] = useState<string | null>(null);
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
  const forget = (email: string, issue: number) =>
    window.confirm(`Forget ${email} for #${issue}?`) && void call({ method: 'DELETE' }, `?email=${encodeURIComponent(email)}&issue=${issue}`);
  return { list, error, forget };
}

/** the addresses waiting on one wish, each with "forget" */
export function Waiters({ w, forget }: { w: Waiter; forget(email: string, issue: number): void }) {
  return (
    <ul className="admin-waiters" aria-label={`Waiting to hear about #${w.issue}`}>
      {w.emails.map((e) => (
        <li key={e}>
          <span aria-hidden>✉</span> {e}{' '}
          <button className="admin-forget" onClick={() => forget(e, w.issue)}>
            forget
          </button>
        </li>
      ))}
    </ul>
  );
}
