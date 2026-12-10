/**
 * Save my rabbit, from the site's side (the rules and the relay's endpoint: relay/src/saves.ts). Your pocket kept
 * on the relay under a save code, so your finds and badges follow you to another device. This browser remembers
 * its code; while it has one, every change to the pocket is merged in there (src/ui/useSave.ts).
 */
import { readCode, type Pocket } from '../../relay/src/saves';
import { stored, store } from '../city/stored';
import { APP_ID } from './counts';
import { RELAY_URL } from './relay';

export { readCode } from '../../relay/src/saves';

/** the switch that shows SAVE MY RABBIT in the burrow (src/net/switches.ts): off until the relay has /save */
export const SAVE_SWITCH = 'save';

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

/** start a save with this pocket: a new code */
export const startSave = (base: string, pocket: Pocket) => call<{ code: string; pocket: Pocket }>(base, 'POST', { pocket });

/** merge this pocket into a save, and get the whole one back */
export const syncSave = (base: string, code: string, pocket: Pocket) => call<{ pocket: Pocket }>(`${base}/${encodeURIComponent(code)}`, 'PUT', { pocket }).then((r) => r.pocket);
