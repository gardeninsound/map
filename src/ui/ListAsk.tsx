import { useEffect, useState } from 'react';
import { LETTER } from '../content/letter';
import { onBadge } from '../game/badges';
import { askedList, askMoment, onAskMoment, saidNotNow, type AskWhy } from '../net/listAsk';
import { TOAST_FOR } from './BadgeToast';
import { sounds } from './sounds';

/** how long the card waits for an answer before it goes away by itself (ms) */
export const ASK_FOR = 20_000;

/**
 * "Want to hear when the next one starts?": a card after you finish a hunt or earn a badge, once the map is clear
 * again (after the dialog, after the "New badge!" card). JOIN THE LIST opens the list's form; NOT NOW counts
 * toward never asking again. When to ask: src/net/listAsk.ts.
 */
export function ListAsk({ clear, onJoin }: { clear: boolean; onJoin(): void }) {
  const [why, setWhy] = useState<AskWhy | null>(null);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const a = onAskMoment((w) => setWhy((had) => (had === 'hunt' ? had : w)));
    const b = onBadge(() => askMoment('badge'));
    return () => {
      a();
      b();
    };
  }, []);
  // wait for the map to be clear, and for the badge card to go
  useEffect(() => {
    if (!why || shown || !clear) return;
    const t = setTimeout(
      () => {
        setShown(true);
        askedList();
      },
      why === 'badge' ? TOAST_FOR + 500 : 800,
    );
    return () => clearTimeout(t);
  }, [why, shown, clear]);
  const done = () => {
    setWhy(null);
    setShown(false);
  };
  useEffect(() => {
    if (!shown) return;
    const t = setTimeout(done, ASK_FOR);
    return () => clearTimeout(t);
  }, [shown]);
  if (!why || !shown || !clear) return null;
  return (
    <div className="list-ask" role="status">
      <p>{LETTER.ask[why]}</p>
      <div>
        <button
          className="primary"
          onClick={() => {
            sounds.confirm();
            done();
            onJoin();
          }}
        >
          {LETTER.askYes}
        </button>
        <button
          onClick={() => {
            sounds.back();
            saidNotNow();
            done();
          }}
        >
          {LETTER.askNo}
        </button>
      </div>
    </div>
  );
}
