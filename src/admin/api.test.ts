import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminFetch } from './api';

const reply = (status: number, body: unknown) =>
  vi.fn(async (_url: string, _init?: RequestInit) => new Response(body === undefined ? 'not json' : JSON.stringify(body), { status }));

afterEach(() => vi.unstubAllGlobals());

describe('adminFetch', () => {
  it('returns the JSON, and sends JSON with its content type', async () => {
    const f = reply(200, { ok: 1 });
    vi.stubGlobal('fetch', f);
    expect(await adminFetch('/x', { method: 'PUT', send: { a: 1 } })).toEqual({ ok: 1 });
    const init = f.mock.calls[0]![1]!;
    expect(init.body).toBe('{"a":1}');
    expect(init.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(init.cache).toBe('no-cache');
  });

  it("says why it failed: the server's error, then words for the status, then the status", async () => {
    vi.stubGlobal('fetch', reply(400, { error: 'expected { notices }' }));
    await expect(adminFetch('/x')).rejects.toThrow('expected { notices }');
    vi.stubGlobal('fetch', reply(401, undefined));
    await expect(adminFetch('/x')).rejects.toThrow('not signed in');
    vi.stubGlobal('fetch', reply(403, { message: 'rate limited' }));
    await expect(adminFetch('/x', { statusWords: { 403: 'slow down' } })).rejects.toThrow('slow down');
    vi.stubGlobal('fetch', reply(500, undefined));
    await expect(adminFetch('/x')).rejects.toThrow('HTTP 500');
  });

  it('a 200 that is not JSON is a failure too', async () => {
    vi.stubGlobal('fetch', reply(200, undefined));
    await expect(adminFetch('/x')).rejects.toThrow('HTTP 200');
  });
});
