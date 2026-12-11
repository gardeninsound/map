import { useEffect, useRef, useState } from 'react';
import { input } from '../city';
import { rememberWish } from '../net/myWishes';
import {
  IDEA_EMAIL_HINT,
  IDEA_EMAIL_LABEL,
  IDEA_EMAIL_MAX,
  IDEA_EMAIL_PLACEHOLDER,
  IDEA_HINT,
  IDEA_MAX,
  IDEA_MIN,
  IDEA_NAME_HINT,
  IDEA_NAME_LABEL,
  IDEA_NAME_MAX,
  IDEA_NAME_PLACEHOLDER,
  IDEA_PLACEHOLDER,
  IDEA_PROMPT,
  IDEA_PUBLIC,
  IDEA_THANKS,
  IDEA_THANKS_EMAIL,
  IDEA_THANKS_LATER,
} from '../content/ideas';
import { CONSENT_NOW, LETTER } from '../content/letter';
import { NOTE } from '../content/notes';
import { joinedList, listMemory } from '../net/listAsk';
import { sounds } from './sounds';
import { useTurnstile, wishEndpoint } from './turnstile';

type Status =
  | { s: 'writing' }
  | { s: 'sending' }
  | { s: 'sent' }
  | { s: 'error'; message: string };

/**
 * "What would you love to add in the Garden in Sound?" A text box over the map; the idea
 * goes to the `wish/` Worker, which files it as a GitHub issue, credited to the optional
 * name. A real form: Tab runs idea → name → email → captcha → SEND → CANCEL → ✕ and wraps round
 * (never onto the map behind); Enter in the name or email field sends, Cmd/Ctrl+Enter sends from
 * anywhere; Esc / {B} closes. With a `spot`, it's a note left at that art spot instead (✎ LEAVE A NOTE,
 * src/content/notes.ts): its own words, no "tell me when it's built", filed under the `note` label.
 */
export function IdeaBox({
  street,
  spot,
  onClose,
  onJoin,
}: {
  street: string | null;
  /** a note at this art spot, not an idea */
  spot?: { id: string; name: string };
  onClose(): void;
  /** open the list's form (offered in the thanks to someone not on it) */
  onJoin?(): void;
}) {
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [joinList, setJoinList] = useState(false);
  const [status, setStatus] = useState<Status>({ s: 'writing' });
  const area = useRef<HTMLTextAreaElement>(null);
  const dialog = useRef<HTMLFormElement>(null);
  const captcha = useRef<HTMLDivElement>(null);
  const { url, sitekey } = useRef(wishEndpoint()).current;
  const { token, failed: captchaFailed, reset: resetCaptcha } = useTurnstile(captcha, sitekey);

  const trimmed = text.trim();
  const canSend = trimmed.length >= IDEA_MIN && !!token && status.s !== 'sending';

  useEffect(() => {
    area.current?.focus();
  }, []);

  // {B} closes when the text box doesn't have focus (keys typed in it never reach the game)
  useEffect(
    () =>
      input.on((b) => {
        if (b === 'b' && status.s !== 'sending') {
          input.consume('b');
          sounds.back();
          onClose();
        }
      }),
    [onClose, status.s],
  );

  const send = async () => {
    if (!canSend) return;
    setStatus({ s: 'sending' });
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          spot
            ? { text: trimmed, name: name.trim() || undefined, token, street, spot }
            : { text: trimmed, name: name.trim() || undefined, email: email.trim() || undefined, letter: email.trim() && joinList ? CONSENT_NOW.version : undefined, token, street },
        ),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string; issue?: number } | null;
      if (!res.ok || !data?.ok) throw new Error(data?.error || 'The idea box is stuck right now. Try again later.');
      // this browser remembers it, to say so on the map once it's built (net/myWishes.ts)
      if (typeof data.issue === 'number' && !spot) rememberWish(data.issue, trimmed);
      sounds.confirm();
      if (email.trim() && joinList) joinedList();
      setStatus({ s: 'sent' });
    } catch (e) {
      sounds.back();
      // a Turnstile token works once: get a fresh one for the retry
      resetCaptcha();
      const message = e instanceof TypeError ? "Couldn't reach the idea box. Check your connection and try again." : (e as Error).message;
      setStatus({ s: 'error', message });
    }
  };

  const close = () => {
    if (status.s === 'sending') return;
    sounds.back();
    onClose();
  };

  /** Tab wraps inside the box: from the last control back to the first, and the other way. */
  const trapTab = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !dialog.current) return;
    const items = [...dialog.current.querySelectorAll<HTMLElement>('textarea, input, button, iframe')].filter(
      (el) => !(el as HTMLButtonElement).disabled && el.offsetParent !== null,
    );
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const thanks = name.trim() ? `Thank you, ${name.trim()}!` : spot ? NOTE.thanks[0] : IDEA_THANKS[0];

  // after sending, someone not on the list yet is offered it
  const askJoin = !!onJoin && status.s === 'sent' && !listMemory().joined;
  return (
    <div className="idea-layer" onClick={close}>
      <form
        ref={dialog}
        className="idea"
        role="dialog"
        aria-modal="true"
        aria-labelledby="idea-title"
        noValidate
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        onKeyDown={(e) => {
          trapTab(e);
          if (e.key === 'Escape') {
            e.preventDefault();
            close();
          } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            send();
          }
        }}
      >
        <h2 id="idea-title">{spot ? NOTE.prompt(spot.name) : IDEA_PROMPT}</h2>

        {status.s === 'sent' ? (
          <div className="idea-thanks" role="status">
            <p className="idea-thanks-big">{spot ? '✎' : '✿'} {thanks}</p>
            <p>{spot ? NOTE.thanks[1] : IDEA_THANKS[1]}</p>
            <p>
              {spot ? NOTE.thanksMore : IDEA_THANKS_LATER}
              {!spot && email.trim() ? ` ${IDEA_THANKS_EMAIL}` : ''}
              {email.trim() && joinList ? ` ${LETTER.ideaThanks}` : ''}
            </p>
            {askJoin && <p className="idea-join-ask">{LETTER.ideaJoin}</p>}
            <div className="idea-actions">
              {askJoin && (
                <button type="button" className="primary" onClick={onJoin} autoFocus>
                  {LETTER.askYes}
                </button>
              )}
              <button type="button" className={askJoin ? '' : 'primary'} onClick={onClose} autoFocus={!askJoin}>
                BACK TO THE MAP
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="idea-hint" id="idea-hint">{spot ? NOTE.hint : IDEA_HINT}</p>
            <textarea
              id="idea-text"
              ref={area}
              value={text}
              maxLength={IDEA_MAX}
              placeholder={spot ? NOTE.placeholder : IDEA_PLACEHOLDER}
              aria-labelledby="idea-title"
              aria-describedby="idea-hint idea-public"
              disabled={status.s === 'sending'}
              onChange={(e) => {
                setText(e.target.value);
                if (status.s === 'error') setStatus({ s: 'writing' });
              }}
            />
            <div className="idea-meta">
              <span id="idea-public">{spot ? NOTE.public : IDEA_PUBLIC}</span>
              <span className="idea-count">
                {text.length}/{IDEA_MAX}
              </span>
            </div>
            <div className="idea-name">
              <label htmlFor="idea-name">{IDEA_NAME_LABEL}</label>
              <input
                id="idea-name"
                type="text"
                value={name}
                maxLength={IDEA_NAME_MAX}
                placeholder={IDEA_NAME_PLACEHOLDER}
                autoComplete="nickname"
                enterKeyHint="send"
                aria-describedby="idea-name-hint"
                disabled={status.s === 'sending'}
                onChange={(e) => setName(e.target.value)}
              />
              <span id="idea-name-hint" className="idea-name-hint">{spot ? NOTE.nameHint : IDEA_NAME_HINT}</span>
            </div>
            {!spot && (
            <div className="idea-name">
              <label htmlFor="idea-email">{IDEA_EMAIL_LABEL}</label>
              <input
                id="idea-email"
                type="email"
                value={email}
                maxLength={IDEA_EMAIL_MAX}
                placeholder={IDEA_EMAIL_PLACEHOLDER}
                autoComplete="email"
                enterKeyHint="send"
                aria-describedby="idea-email-hint"
                disabled={status.s === 'sending'}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (status.s === 'error') setStatus({ s: 'writing' });
                }}
              />
              <span id="idea-email-hint" className="idea-name-hint">{IDEA_EMAIL_HINT}</span>
              {email.trim() && (
                <label className="idea-check">
                  <input type="checkbox" checked={joinList} disabled={status.s === 'sending'} onChange={(e) => setJoinList(e.target.checked)} />
                  <span>{CONSENT_NOW.text}</span>
                </label>
              )}
            </div>
            )}
            <div className="idea-captcha" ref={captcha} />
            {captchaFailed && (
              <p className="idea-error" role="alert">
                The "are you a person?" check didn't load. An ad blocker may be stopping it (it comes from
                challenges.cloudflare.com).
              </p>
            )}
            {status.s === 'error' && (
              <p className="idea-error" role="alert">
                {status.message}
              </p>
            )}
            <div className="idea-actions">
              <button type="submit" className="primary" disabled={!canSend}>
                {status.s === 'sending' ? (spot ? NOTE.sending : 'PLANTING…') : spot ? NOTE.send : 'SEND IDEA'}
              </button>
              <button type="button" onClick={close} disabled={status.s === 'sending'}>
                CANCEL
              </button>
            </div>
          </>
        )}
        {/* last in the tab order; drawn in the top corner */}
        <button type="button" className="spots-close idea-close" onClick={close} aria-label="Close">
          ✕
        </button>
      </form>
    </div>
  );
}
