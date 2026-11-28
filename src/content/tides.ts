/**
 * The neon tide sign over the Alki bathhouse and the tide table at its door (src/game/plugins/tideSign.ts).
 * The tides themselves are NOAA's predictions (src/content/tidesData.json, `npm run tides`). Drafts — Mike's to rewrite.
 */
/** which landmark the sign stands on */
export const TIDE_SIGN_ON = 'alki-pavilion';

export const tideTable = {
  label: { name: 'Tide table', where: 'Alki Beach, today', verb: 'read' },
  title: 'Tide table',
  heading: "Today's tides at Alki (Seattle, Elliott Bay):",
  credit: 'Predictions from NOAA. Low ones are good for tide pools: go look under the rocks.',
  none: 'The tide table has run out. (Somebody run `npm run tides`.)',
};
