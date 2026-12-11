import { useCallback, useEffect, useRef, useState } from 'react';
import { mergeIntoPocket, myPocket, onPocket } from '../game/pocket';
import { lookCode, lookFromSave, lookStamp, type Look } from '../game/look';
import { myCode, readCode, rememberCode, saveUrl, startSave, syncSave, type Save } from '../net/saves';

/** wait this long after the pocket changes before saving (a badge and a find together: one save) */
const SETTLE = 1500;

export type SaveState = {
  code: string | null;
  busy: boolean;
  /** what went wrong last, in words */
  error: string | null;
  /** get a save code for this rabbit */
  start(): void;
  /** bring a rabbit over from another device by its code */
  use(typed: string): void;
};

/**
 * Save my rabbit (src/net/saves.ts): this browser's save code, and keeping the save in step. With a code, every
 * change to the pocket (and every look you pick) is merged into the save, and the save's things come back here: a look
 * picked later on another device is handed to `onLook`.
 */
export function useSave(look: Look, onLook: (l: Look) => void): SaveState {
  const [code, setCode] = useState(myCode);
  const wear = useRef(onLook);
  wear.current = onLook;
  /** what the relay answered: its things into the pocket, its look on your rabbit if it's newer */
  const take = useCallback((r: Save) => {
    mergeIntoPocket(r.pocket);
    const l = lookFromSave(r.look);
    if (l) wear.current(l);
  }, []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = saveUrl(location.search);

  const sync = useCallback(
    (c: string) =>
      syncSave(base, c, myPocket(), lookStamp()).then(
        (r) => (take(r), setError(null)),
        (e: Error) => setError(e.message),
      ),
    [base, take],
  );

  // with a code: catch up once, then after every change
  useEffect(() => {
    if (!code) return;
    void sync(code);
    let t: ReturnType<typeof setTimeout> | undefined;
    const off = onPocket(() => {
      clearTimeout(t);
      t = setTimeout(() => void sync(code), SETTLE);
    });
    return () => {
      off();
      clearTimeout(t);
    };
  }, [code, sync]);

  // a new look: saved too, once you stop trying them on (not on the first showing: the catch-up above has it)
  const lookNow = lookCode(look);
  const firstLook = useRef(lookNow);
  useEffect(() => {
    if (!code || lookNow === firstLook.current) return;
    firstLook.current = -1;
    const t = setTimeout(() => void sync(code), SETTLE);
    return () => clearTimeout(t);
  }, [code, lookNow, sync]);

  const start = () => {
    setBusy(true);
    startSave(base, myPocket(), lookStamp())
      .then((r) => {
        rememberCode(r.code);
        setCode(r.code);
        take(r);
        setError(null);
      }, (e: Error) => setError(e.message))
      .finally(() => setBusy(false));
  };

  const use = (typed: string) => {
    const c = readCode(typed);
    if (!c) return setError('That doesn\'t look like a save code (like FERN-ALKI-4821).');
    setBusy(true);
    syncSave(base, c, myPocket(), lookStamp())
      .then((r) => {
        take(r);
        rememberCode(c);
        setCode(c);
        setError(null);
      }, (e: Error) => setError(e.message))
      .finally(() => setBusy(false));
  };

  return { code, busy, error, start, use };
}
