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

type Board = { notices: Notice[]; switches: Switch[] };

/** how often an open page reads the board again (the relay caches it a minute), so a tab left open hears changes */
export const BOARD_EVERY = 5 * 60_000;

/**
 * The notice board and the switches from /admin/: empty until they arrive, read again every BOARD_EVERY.
 * When the relay can't be reached, the last copy stays (a live hunt doesn't vanish in an outage).
 */
export function useBoard(): Board {
  const [board, setBoard] = useState<Board>({ notices: [], switches: [] });
  useEffect(() => {
    if (!boardHere(location.search, navigator.webdriver)) return;
    let live = true;
    const read = () =>
      void loadBoard(boardUrl(location.search)).then((b) => {
        if (live && b) setBoard((was) => (JSON.stringify(was) === JSON.stringify(b) ? was : b));
      });
    read();
    const t = setInterval(read, BOARD_EVERY);
    return () => {
      live = false;
      clearInterval(t);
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
