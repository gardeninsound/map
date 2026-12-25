import { useEffect, useRef, useState } from 'react';
import { currentSection, SECTIONS } from './model';

/** where "you're in" a section: its heading has scrolled up past this line */
const LINE = 120;

/**
 * The page's contents: a sidebar beside the cards on a wide screen, a bar along the top on a narrow
 * one. Jumps to a card; marks the one you're reading (`currentSection`, tested).
 */
export function AdminNav() {
  const [at, setAt] = useState(0);
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    const look = () => {
      const tops = SECTIONS.map((s) => document.getElementById(s.id)?.getBoundingClientRect().top ?? Infinity);
      const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
      setAt(currentSection(tops, LINE, atBottom, SECTIONS.findIndex((s) => `#${s.id}` === window.location.hash)));
    };
    look();
    window.addEventListener('scroll', look, { passive: true });
    window.addEventListener('resize', look);
    window.addEventListener('hashchange', look); // picked while already at the bottom: nothing scrolls
    return () => {
      window.removeEventListener('scroll', look);
      window.removeEventListener('resize', look);
      window.removeEventListener('hashchange', look);
    };
  }, []);
  // as a bar along the top, slide it sideways so the current one stays in sight
  useEffect(() => {
    const bar = nav.current;
    const link = bar?.querySelectorAll('a')[at];
    if (!bar || !link || bar.scrollWidth <= bar.clientWidth) return;
    const l = link.offsetLeft - bar.offsetLeft;
    if (l < bar.scrollLeft || l + link.offsetWidth > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = l - 16;
  }, [at]);
  return (
    <nav ref={nav} className="admin-nav" aria-label="On this page">
      <ul>
        {SECTIONS.map((s, i) => (
          <li key={s.id}>
            <a href={`#${s.id}`} aria-current={i === at ? 'location' : undefined}>
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
