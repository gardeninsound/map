import { useCallback, useEffect, useState } from 'react';
import { mergeIntoPocket, myPocket, onPocket } from '../game/pocket';
import { myCode, readCode, rememberCode, saveUrl, startSave, syncSave } from '../net/saves';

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
 * change to the pocket is merged into the save, and the save's things come back here. `on`: the switch.
 */
export function useSave(on: boolean): SaveState {
  const [code, setCode] = useState(myCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const base = saveUrl(location.search);

  const sync = useCallback(
    (c: string) =>
      syncSave(base, c, myPocket()).then(
        (p) => (mergeIntoPocket(p), setError(null)),
        (e: Error) => setError(e.message),
      ),
    [base],
  );

  // with a code: catch up once, then after every change
  useEffect(() => {
    if (!on || !code) return;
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
  }, [on, code, sync]);

  const start = () => {
    setBusy(true);
    startSave(base, myPocket())
      .then((r) => {
        rememberCode(r.code);
        setCode(r.code);
        mergeIntoPocket(r.pocket);
        setError(null);
      }, (e: Error) => setError(e.message))
      .finally(() => setBusy(false));
  };

  const use = (typed: string) => {
    const c = readCode(typed);
    if (!c) return setError('That doesn\'t look like a save code (like FERN-ALKI-4821).');
    setBusy(true);
    syncSave(base, c, myPocket())
      .then((p) => {
        mergeIntoPocket(p);
        rememberCode(c);
        setCode(c);
        setError(null);
      }, (e: Error) => setError(e.message))
      .finally(() => setBusy(false));
  };

  return { code, busy, error, start, use };
}
