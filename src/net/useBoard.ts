/**
 * What the relay and the idea box tell the map, as React state: the notice board with its switches
 * (src/net/board.ts, src/net/switches.ts) and the wishes this browser sent that have since been built
 * (src/net/myWishes.ts). Each is read once when the map opens; neither is read by the smoke test's own
 * browser unless a link asks (`?board=`, `?wishes=`).
 */
import { useCallback, useEffect, useState } from 'react';
import { boardHere, boardUrl, loadBoard, type Notice } from './board';
import { loadBuilt, lookForBuilt, markWishHeard, myWishes, type Built } from './myWishes';
import type { Switch } from './switches';

/** the notice board and the switches from /admin/ (empty until they arrive, or if the relay can't be reached) */
export function useBoard(): { notices: Notice[]; switches: Switch[] } {
  const [board, setBoard] = useState<{ notices: Notice[]; switches: Switch[] }>({ notices: [], switches: [] });
  useEffect(() => {
    if (!boardHere(location.search, navigator.webdriver)) return;
    let live = true;
    void loadBoard(boardUrl(location.search)).then((b) => live && setBoard({ notices: b.notices, switches: b.switches }));
    return () => {
      live = false;
    };
  }, []);
  return board;
}

/** wishes you sent that are built now, and `heard(issue)` once the map has said so */
export function useBuiltWishes(): { built: Built[]; heard(issue: number): void } {
  const [built, setBuilt] = useState<Built[]>([]);
  useEffect(() => {
    const mine = myWishes();
    if (!lookForBuilt(mine, location.search, navigator.webdriver)) return;
    let live = true;
    void loadBuilt(mine, location.search).then((b) => live && setBuilt(b));
    return () => {
      live = false;
    };
  }, []);
  const heard = useCallback((issue: number) => {
    markWishHeard(issue);
    setBuilt((b) => b.filter((w) => w.issue !== issue));
  }, []);
  return { built, heard };
}
