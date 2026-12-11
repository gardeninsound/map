/**
 * Asking people to join the newsletter list at the moments they've just enjoyed something: a hunt finished, a
 * badge earned (`ListAsk.tsx` shows the card; words in src/content/letter.ts). Never once this browser has joined,
 * at most once every ASK_EVERY, and never again after NOS "not now"s. The rule is pure (`shouldAsk`, tested);
 * the rest keeps this browser's answers and tells the card when there's a moment.
 */
import { stored, store } from '../city/stored';

export type AskWhy = 'hunt' | 'badge';
export type ListMemory = { joined?: string; asked?: string; nos?: number };

/** at most one ask this often (ms) */
export const ASK_EVERY = 3 * 24 * 3600 * 1000;
/** stop asking after this many "not now"s */
export const NOS = 3;

export function shouldAsk(m: ListMemory, now: number): boolean {
  if (m.joined || (m.nos ?? 0) >= NOS) return false;
  return !m.asked || now - Date.parse(m.asked) >= ASK_EVERY;
}

const KEY = 'bearisland-list';
export function listMemory(): ListMemory {
  try {
    const m = JSON.parse(stored(KEY) ?? '{}') as ListMemory;
    return m && typeof m === 'object' ? m : {};
  } catch {
    return {};
  }
}
const remember = (m: ListMemory) => store(KEY, JSON.stringify({ ...listMemory(), ...m }));

/** this browser joined the list (the form, or the idea box's box): no more asks */
export const joinedList = () => remember({ joined: new Date().toISOString() });
/** the card was shown */
export const askedList = () => remember({ asked: new Date().toISOString() });
/** NOT NOW */
export const saidNotNow = () => remember({ nos: (listMemory().nos ?? 0) + 1 });

const listeners = new Set<(why: AskWhy) => void>();
/** hear each moment worth asking at (the card waits for the map to be clear) */
export function onAskMoment(f: (why: AskWhy) => void): () => void {
  listeners.add(f);
  return () => listeners.delete(f);
}
/** a moment worth asking at, if this browser should be asked */
export function askMoment(why: AskWhy, now = Date.now()): void {
  if (!shouldAsk(listMemory(), now)) return;
  for (const f of listeners) f(why);
}
