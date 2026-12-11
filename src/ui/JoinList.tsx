import { useEffect, useRef, useState } from 'react';
import { IDEA_EMAIL_MAX } from '../content/ideas';
import { CONSENT_NOW, LETTER } from '../content/letter';
import { joinedList } from '../net/listAsk';
import { sounds } from './sounds';
import { useTurnstile, wishEndpoint } from './turnstile';

/**
 * "Join the list", from the title screen: an email for the newsletter list, kept privately by the idea
 * box's Worker until there's a newsletter (wish/src/letter.ts). Opened from the title screen, the card after a
 * big moment (ListAsk.tsx) and the idea box's thanks. What they agree to is CONSENT_NOW, sent as
 * its version. Looks like the idea box (its CSS); Esc or CANCEL closes.
 */
export function JoinList({ onClose }: { onClose(): void }) {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<{ s: 'writing' | 'sending' | 'sent' } | { s: 'error'; message: string }>({ s: 'writing' });
  const captcha = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const { url, sitekey } = useRef(wishEndpoint()).current;
  const { token, failed, reset } = useTurnstile(captcha, sitekey);
  const canSend = /\S+@\S+\.\S+/.test(email.trim()) && !!token && status.s !== 'sending';

  useEffect(() => field.current?.focus(), []);

  const send = async () => {
    if (!canSend) return;
    setStatus({ s: 'sending' });
    try {
      const res = await fetch(`${url}/join`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), consent: CONSENT_NOW.version, token }),
      });
      const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
      if (!res.ok || !data?.ok) throw new Error(data?.error || 'The list is stuck right now. Try again later.');
      sounds.confirm();
      joinedList();
      setStatus({ s: 'sent' });
    } catch (e) {
      sounds.back();
      reset();
      setStatus({ s: 'error', message: e instanceof TypeError ? "Couldn't reach the list. Check your connection and try again." : (e as Error).message });
    }
  };
  const close = () => {
    if (status.s === 'sending') return;
    sounds.back();
    onClose();
  };

  return (
    <div className="idea-layer" onClick={close}>
      <form
        className="idea join"
        role="dialog"
        aria-modal="true"
        aria-labelledby="join-title"
        noValidate
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            close();
          }
        }}
      >
        <h2 id="join-title">{LETTER.title}</h2>
        {status.s === 'sent' ? (
          <div className="idea-thanks" role="status">
            <p className="idea-thanks-big">✉ {LETTER.thanks}</p>
            <p>{LETTER.thanksMore}</p>
            <div className="idea-actions">
              <button type="button" className="primary" onClick={onClose} autoFocus>
                OK
              </button>
            </div>
          </div>
        ) : (
          <>
            <p className="idea-hint">{CONSENT_NOW.text}</p>
            <div className="idea-name">
              <label htmlFor="join-email">{LETTER.label}</label>
              <input
                id="join-email"
                ref={field}
                type="email"
                value={email}
                maxLength={IDEA_EMAIL_MAX}
                placeholder={LETTER.placeholder}
                autoComplete="email"
                enterKeyHint="send"
                aria-describedby="join-privacy"
                disabled={status.s === 'sending'}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (status.s === 'error') setStatus({ s: 'writing' });
                }}
              />
              <span id="join-privacy" className="idea-name-hint">{LETTER.privacy}</span>
            </div>
            <div className="idea-captcha" ref={captcha} />
            {failed && (
              <p className="idea-error" role="alert">
                The "are you a person?" check didn't load. An ad blocker may be stopping it (it comes from challenges.cloudflare.com).
              </p>
            )}
            {status.s === 'error' && (
              <p className="idea-error" role="alert">
                {status.message}
              </p>
            )}
            <div className="idea-actions">
              <button type="submit" className="primary" disabled={!canSend}>
                {status.s === 'sending' ? 'JOINING…' : LETTER.join}
              </button>
              <button type="button" onClick={close} disabled={status.s === 'sending'}>
                {LETTER.cancel}
              </button>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
