/**
 * Save my rabbit, from the site's side (the rules and the relay's endpoint: relay/src/saves.ts). Your pocket kept
 * on the relay under a save code, so your finds and badges (and your rabbit's look) follow you to another device. This browser remembers
 * its code; while it has one, every change to the pocket is merged in there (src/ui/useSave.ts).
 */
import { readCode, type Pocket, type SavedLook } from '../../relay/src/saves';
import { stored, store } from '../city/stored';
import { APP_ID } from './counts';
import { RELAY_URL } from './relay';

export { readCode } from '../../relay/src/saves';


/** where saves live: `?save=<url>` (tests), else the relay's (`?relay=` moves it too) */
export function saveUrl(search: string): string {
  const q = new URLSearchParams(search);
  const own = q.get('save');
  if (own) return own.replace(/\/$/, '');
  return `${(q.get('relay') ?? RELAY_URL).replace(/^ws/, 'http').replace(/\/$/, '')}/save/${APP_ID}`;
}

const CODE_KEY = 'bearisland-save-code';
/** this browser's save code, if it has one */
export const myCode = (): string | null => readCode(stored(CODE_KEY) ?? '');
export const rememberCode = (code: string) => store(CODE_KEY, code);

/** the relay's answer, or its error in words */
async function call<T>(url: string, method: string, body?: unknown): Promise<T> {
  let r: Response;
  try {
    r = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body), signal: AbortSignal.timeout(8000) });
  } catch {
    throw new Error("couldn't reach the island");
  }
  const json = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(json.error ?? `HTTP ${r.status}`);
  return json;
}

/** a whole save: the pocket, and the look picked last (null until one's sent; missing from a relay that predates looks) */
export type Save = { pocket: Pocket; look?: SavedLook | null };

/** start a save with this pocket and look: a new code */
export const startSave = (base: string, pocket: Pocket, look: SavedLook | null) => call<Save & { code: string }>(base, 'POST', { pocket, look });

/** merge this pocket and look into a save, and get the whole one back */
export const syncSave = (base: string, code: string, pocket: Pocket, look: SavedLook | null) => call<Save>(`${base}/${encodeURIComponent(code)}`, 'PUT', { pocket, look });
