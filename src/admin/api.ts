/**
 * Every call /admin/ makes: JSON back, or an Error that says why: the server's own `error` if it sent one,
 * then the words for that status (401: not signed in), else "HTTP <status>". A new card uses `adminFetch`
 * (with `send` for a body) rather than its own fetch. Tested in api.test.ts.
 */
export type AdminInit = Omit<RequestInit, 'body'> & {
  /** sent as JSON (Content-Type set for you); give `method` too, e.g. 'PUT' */
  send?: unknown;
  /** words for a status the server doesn't explain itself, e.g. GitHub's 403 */
  statusWords?: Record<number, string>;
};

const WORDS: Record<number, string> = { 401: 'not signed in' };

export async function adminFetch<T>(url: string, { send, statusWords, headers, ...init }: AdminInit = {}): Promise<T> {
  const r = await fetch(url, {
    cache: 'no-cache',
    ...init,
    ...(send !== undefined && { body: JSON.stringify(send), headers: { 'Content-Type': 'application/json', ...headers } }),
    ...(send === undefined && headers && { headers }),
  });
  const body = (await r.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!r.ok || body === null) throw new Error(body?.error ?? statusWords?.[r.status] ?? WORDS[r.status] ?? `HTTP ${r.status}`);
  return body;
}
