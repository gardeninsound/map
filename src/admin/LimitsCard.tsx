import { limitRow, resetTime, type Limits } from './model';

/** today's use of each of Cloudflare's free limits (relay/src/limits.ts), a bar for how full it is */
export function LimitsCard({ l }: { l: Limits }) {
  if ('error' in l) return <p className="admin-quiet">Couldn't read them: {l.error}</p>;
  return (
    <>
      <table className="admin-top admin-limits">
        <tbody>
          {l.limits.map((u) => {
            const r = limitRow(u);
            return (
              <tr key={u.key} className={r.close ? 'is-close' : ''}>
                <th scope="row">
                  {u.name}
                  <span className="admin-meta">
                    {r.of} · busiest in 7 days: {r.busiest}
                  </span>
                </th>
                <td className="admin-bar-cell">
                  <span className="admin-track">
                    <span className="admin-bar" style={{ width: `${r.fill}%` }} />
                  </span>
                </td>
                <td className="admin-n">
                  {r.close && '⚠ '}
                  {r.percent}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="admin-quiet admin-why">Today so far. They reset at {resetTime(l.day)} your time.</p>
    </>
  );
}
