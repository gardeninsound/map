/**
 * Notes left at art spots: most of Mike's pieces aren't up anymore, so at each lemon, after his lines, anyone who saw
 * one can tell us about it (✎ LEAVE A NOTE). Each note becomes a GitHub issue labelled `note` (never `suggestion`, so it's
 * never taken for an idea), through the same `wish/` Worker as the idea box. Drafts; Mike's to rewrite.
 */
export const NOTE = {
  /** the choice at a lemon */
  leave: '✎ LEAVE A NOTE',
  /** the box's heading, with the spot's name */
  prompt: (spot: string) => `Did you see ${spot} when it was up?`,
  hint: 'Tell us about it: when you saw it, what it meant to you, anything.',
  placeholder: 'I remember…',
  /** honest about where it goes: the repo is public */
  public: 'Notes are posted publicly on GitHub. Mike reads every one.',
  nameHint: 'Shown with your note. Leave it blank to stay anonymous.',
  send: 'SEND NOTE',
  sending: 'PINNING…',
  /** the first line becomes "Thank you, Sam!" when a name was given */
  thanks: ['Thank you!', 'Your note is pinned to the wall.'],
  thanksMore: 'Mike reads every one, and some will show up on the island.',
};
