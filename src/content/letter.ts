/**
 * The newsletter list (wish/src/letter.ts): "tell me when the next weird thing happens". Words for the
 * title screen's form and the idea box's box. Drafts, Mike's to rewrite.
 *
 * CONSENT is what people agree to, and each address on the list records which version it saw. So a
 * wording, once live, never changes: to reword it, add a new version at the end (letter.test.ts checks).
 */
export const CONSENT = [
  { version: 1, text: 'Tell me when the next weird thing happens on the island. (An occasional email from Mike and Jim. Leave any time.)' },
] as const;
/** the wording shown now */
export const CONSENT_NOW = CONSENT[CONSENT.length - 1]!;

export const LETTER = {
  /** the title screen's link that opens the form */
  open: '✉ JOIN THE LIST',
  /** above it: why join */
  pitch: 'New hunts, island get-togethers, and what neighbors dream up next.',
  title: 'Hear about the next weird thing',
  label: 'Your email',
  placeholder: 'you@example.com',
  /** under the field */
  privacy: "Only Mike and Jim see it. We'll move it to a newsletter when there is one, and nowhere else.",
  join: 'JOIN',
  cancel: 'CANCEL',
  thanks: "You're on the list!",
  thanksMore: "We'll write when something weird is coming.",
  /** in the idea box, with the email: the box's label is CONSENT_NOW.text; this is added to the thanks */
  ideaThanks: "And you're on the list.",
  /** the card after a big moment (ListAsk.tsx), by what just happened */
  ask: {
    hunt: "That's the whole hunt! Want to hear when the next one starts?",
    badge: "Nice one! Want to hear when there's more to find on the island?",
  },
  askYes: '✉ JOIN THE LIST',
  askNo: 'NOT NOW',
  /** the idea box's thanks, for someone not on the list yet */
  ideaJoin: "Want to hear what neighbors are dreaming up next?",
};
