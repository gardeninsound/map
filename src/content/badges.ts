/**
 * Badges for things you've done on the island (hunts have their own, src/content/hunts.ts). Each one is earned
 * by the plugin that knows you did it (`earn` / `earnStep`, src/game/badges.ts), kept in your pocket and shown
 * on your burrow's shelf. Its art is in src/game/tokens.ts, by key. The plan: docs/ideas/badges.md.
 *
 * DRAFTS, Mike's to rewrite: the names, the hints, the lines and the art.
 */
import type { TokenKey } from '../game/tokens';

export type BadgeKind = 'place' | 'doing';

export type BadgeDef = {
  /** stable: it's what the pocket remembers (never rename one that's live) */
  id: string;
  /** its row on the shelf */
  kind: BadgeKind;
  name: string;
  /** under its outline until you earn it: where to look, not how */
  hint: string;
  /** on the "New badge!" card */
  earned: string;
  token: TokenKey;
  /** a badge earned a piece at a time (each mermaid): the pieces' ids; the shelf shows "1/3" */
  steps?: string[];
};

export const BADGES: BadgeDef[] = [
  {
    id: 'fairy-ring',
    kind: 'place',
    name: 'Fairy Ring',
    hint: 'Something waits in the middle of the woods.',
    earned: 'You found the fairy ring in the middle of the Schmitz Preserve maze.',
    token: 'fairyRing',
  },
  {
    id: 'finisher',
    kind: 'doing',
    name: 'Finisher',
    hint: 'Seven animals wait on their bikes in Admiral.',
    earned: 'You rode the whole race, Admiral to Alaska.',
    token: 'checkerFlag',
  },
  {
    id: 'cat-person',
    kind: 'doing',
    name: 'Cat Person',
    hint: 'Someone behind a house on 45th would like some attention.',
    earned: 'Ham let you give pets, and purred.',
    token: 'catFace',
  },
  {
    id: 'mermaid-friend',
    kind: 'doing',
    name: 'Mermaid Friend',
    hint: 'Three voices call from the rocks off Alki.',
    earned: 'You said hi to Marina, Coral and Pearl.',
    token: 'shell',
    steps: ['marina', 'coral', 'pearl'],
  },
];

/** what the burrow and the "New badge!" card say around the badges */
export const BADGE_WORDS = {
  rows: { hunt: 'HUNTS', place: 'PLACES', doing: 'DOINGS' },
  newBadge: 'NEW BADGE!',
  toast: 'See it in your burrow',
};
