import './pagesNav.css';

const base = import.meta.env.BASE_URL;

/** the pages Mike and Jim move between: the admin pages, the story log, the island from above and the map (one list, for every page's bar) */
export const PAGES = [
  { id: 'admin', href: `${base}admin/`, title: 'The island today', what: 'Visitors, to-dos, the notice board, switches' },
  { id: 'design', href: `${base}admin/design/`, title: 'Design', what: 'Every token, character and piece of UI' },
  { id: 'story', href: `${base}story/`, title: 'The story', what: 'How the island grew, change by change' },
  { id: 'overview', href: `${base}overview/`, title: 'From above', what: "The whole island, and who's out now" },
  { id: 'map', href: base, title: 'The map', what: 'Walk the island' },
] as const;

export type PageId = (typeof PAGES)[number]['id'];

/**
 * The big bar at the top of /admin/ and /admin/design/: one tile per page, the one you're on marked. Its own CSS
 * (pagesNav.css), so it looks the same on pages with different styles.
 */
export function PagesNav({ current }: { current: PageId }) {
  return (
    <nav className="pages-nav" aria-label="Admin pages">
      {PAGES.map((p) => (
        <a key={p.id} href={p.href} aria-current={p.id === current ? 'page' : undefined}>
          <b>{p.title}</b>
          <span>{p.what}</span>
        </a>
      ))}
    </nav>
  );
}
