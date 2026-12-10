import { useCallback, useEffect, useRef, useState } from 'react';
import { PELICAN_AFTER } from '../game/pelican';

/**
 * The pelican's visit (ui/Pelican.tsx): once a session, PELICAN_AFTER s after you join, as soon as nothing's open
 * (a dialog, a scene…); opening anything while it's here (the idea box it points at) ends its visit.
 * Returns whether it's here, and `gone()` for when it's done.
 */
export function usePelican(started: boolean, free: boolean): { here: boolean; gone(): void } {
  const [here, setHere] = useState(false);
  const [due, setDue] = useState(false);
  const came = useRef(false);
  useEffect(() => {
    if (!started) return;
    const t = setTimeout(() => setDue(true), PELICAN_AFTER * 1000);
    return () => clearTimeout(t);
  }, [started]);
  useEffect(() => {
    if (!free) setHere(false);
    else if (due && !came.current) {
      came.current = true;
      setHere(true);
    }
  }, [free, due]);
  return { here, gone: useCallback(() => setHere(false), []) };
}
