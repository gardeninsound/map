/**
 * The idea box: visitors say what they'd love to see added, and each idea becomes a GitHub
 * issue (labelled `suggestion`) on the public repo, through the `wish/` Worker. Words here are
 * drafts; Mike's to rewrite.
 */

export const IDEA_PROMPT = 'What would you love to add in the Garden in Sound?';
export const IDEA_HINT = 'A place, a sound, a character, a game, a memory. Anything!';
/** honest about where it goes: the repo is public */
export const IDEA_PUBLIC = 'Ideas are posted publicly on GitHub.';
/** the optional name field */
export const IDEA_NAME_LABEL = 'Your name (optional)';
export const IDEA_NAME_HINT = 'Shown with your idea. Leave it blank to stay anonymous.';
export const IDEA_NAME_PLACEHOLDER = 'e.g. Sam from Delridge';
export const IDEA_PLACEHOLDER = 'I would love…';
/** the optional "tell me when it's built" email: kept by the idea box's Worker, never posted (wish/src/waiting.ts) */
export const IDEA_EMAIL_LABEL = "Tell me when it's built (optional)";
export const IDEA_EMAIL_HINT = "Only Mike and Jim see this. It isn't posted with your idea.";
export const IDEA_EMAIL_PLACEHOLDER = 'you@example.com';
/** must match EMAIL_MAX in wish/src/issue.ts */
export const IDEA_EMAIL_MAX = 120;
/** on the map, when a wish this browser sent has been built (net/myWishes.ts) */
export const WISH_BUILT = {
  kicker: 'YOUR IDEA IS ON THE ISLAND!',
  /** before the wish's first words */
  intro: 'You asked for:',
  go: 'GO SEE IT',
  story: 'SEE THE STORY',
  ok: 'YAY',
};
/** the first line becomes "Thank you, Sam!" when a name was given */
export const IDEA_THANKS = ['Thank you!', 'Your idea is planted in the garden.'];
/** added to the thanks: when it's built, the map says so next time (and Mike and Jim write, if an email was given) */
export const IDEA_THANKS_LATER = "When it's built, the map will tell you next time you visit.";
export const IDEA_THANKS_EMAIL = "We'll write to you too.";

/** must match MIN_LENGTH / MAX_LENGTH in wish/src/issue.ts */
export const IDEA_MIN = 5;
export const IDEA_MAX = 1000;
/** must match NAME_MAX in wish/src/issue.ts */
export const IDEA_NAME_MAX = 60;

/** the `wish/` Worker. `?wish=http://127.0.0.1:8791` points at `npm run dev` there. */
export const IDEA_URL = 'https://wish.gardeninsound.website';

/** Cloudflare Turnstile (in the gardeninsound account). Public by design. */
export const TURNSTILE_SITEKEY = '0x4AAAAAAFz_9Sdm6lG7PzrP';
/** Cloudflare's always-pass test key, for a local Worker (whose secret is the test secret) */
export const TURNSTILE_TEST_SITEKEY = '1x00000000000000000000AA';
