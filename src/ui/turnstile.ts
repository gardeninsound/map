import { useEffect, useRef, useState, type RefObject } from 'react';
import { IDEA_URL, TURNSTILE_SITEKEY, TURNSTILE_TEST_SITEKEY } from '../content/ideas';

/**
 * Cloudflare Turnstile (the captcha) for forms that post to the idea box's Worker (`wish/`): the idea
 * box and the title screen's "join the list". Loaded the first time one opens.
 */
interface Turnstile {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

let loading: Promise<Turnstile> | null = null;
function loadTurnstile(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('no turnstile')));
    s.onerror = () => {
      loading = null; // let the next open try again
      reject(new Error('turnstile blocked'));
    };
    document.head.appendChild(s);
  });
  return loading;
}

/** the Worker's address: `?wish=` points at another (e.g. `npm run dev` in wish/); a local one uses Turnstile's test key */
export function wishEndpoint() {
  const url = new URLSearchParams(location.search).get('wish') ?? IDEA_URL;
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(url);
  return { url: url.replace(/\/$/, ''), sitekey: local ? TURNSTILE_TEST_SITEKEY : TURNSTILE_SITEKEY };
}

/** the captcha in `box`: usually passes on its own while you type. `reset()` gets a fresh token (each works once). */
export function useTurnstile(box: RefObject<HTMLDivElement | null>, sitekey: string) {
  const [token, setToken] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const widget = useRef<string | null>(null);
  useEffect(() => {
    let gone = false;
    loadTurnstile()
      .then((t) => {
        if (gone || !box.current) return;
        widget.current = t.render(box.current, {
          sitekey,
          theme: 'light',
          size: 'flexible',
          callback: (tok: string) => {
            setToken(tok);
            setFailed(false);
          },
          'expired-callback': () => setToken(null),
          'error-callback': () => {
            setToken(null);
            setFailed(true);
          },
        });
      })
      .catch(() => !gone && setFailed(true));
    return () => {
      gone = true;
      if (widget.current) window.turnstile?.remove(widget.current);
      widget.current = null;
    };
  }, [box, sitekey]);
  const reset = () => {
    setToken(null);
    if (widget.current) window.turnstile?.reset(widget.current);
  };
  return { token, failed, reset };
}
