/**
 * The Power Box time-lapse (experiences/PowerBoxLapse.tsx): the utility box on Fauntleroy Way SW
 * by LA Fitness, photographed from the front through every version. Each photo's box face is
 * marked by its four corners, and `npm run power-box` straightens them all onto the same frame
 * (public/power-box/<id>.webp) so the versions flip in place. Mike's lines are drafts, his to rewrite.
 */

/** A corner of the box face, as a fraction of the photo's width and height. */
export type Corner = [x: number, y: number];

export interface BoxFrame {
  /** asset id in artManifest['fauntleroy-power-box'] */
  id: string;
  /** the box face's corners in the photo: top-left, top-right, bottom-right, bottom-left */
  face: [Corner, Corner, Corner, Corner];
}

/** The straightened frame: its size, and where the box face lands in it (px). */
export const BOX_OUT = { w: 450, h: 600, face: { x: 36, y: 36, w: 378, h: 528 } };

export const BOX_SET = 'fauntleroy-power-box';

/**
 * Front-on photos, oldest first (dates from the manifest). Left out: side and corner shots
 * (img-4561, 4990, 5578, 5707, 5709, 5919), close-ups or ones that cut the box off (oeey7123, kbqm0888, img-4181,
 * 4861, 4899, 5334), the posters laid out at home (img-6025) and the videos.
 */
export const boxFrames: BoxFrame[] = [
  { id: 'img-3985', face: [[0.114, 0.11], [0.863, 0.11], [0.792, 0.843], [0.153, 0.846]] },
  { id: 'img-4067', face: [[0.067, 0.026], [0.955, 0.026], [0.827, 0.881], [0.177, 0.881]] },
  { id: 'img-4073', face: [[0.004, 0.02], [0.95, 0.02], [0.82, 0.873], [0.165, 0.871]] },
  { id: 'img-4131', face: [[0.09, 0.1], [0.89, 0.1], [0.8, 0.83], [0.19, 0.83]] },
  { id: 'img-4144', face: [[0.075, 0.05], [0.87, 0.05], [0.842, 0.91], [0.112, 0.912]] },
  { id: 'img-e4177', face: [[0.1, 0.026], [0.931, 0.026], [0.836, 0.883], [0.115, 0.883]] },
  { id: 'img-4223', face: [[0.1, 0.051], [0.921, 0.051], [0.856, 0.895], [0.12, 0.895]] },
  { id: 'img-3364', face: [[0.166, 0.047], [0.875, 0.055], [0.8, 0.75], [0.25, 0.75]] },
  { id: 'img-4448', face: [[0.113, 0.076], [0.905, 0.076], [0.798, 0.878], [0.15, 0.872]] },
  { id: 'img-4510', face: [[0.14, 0.05], [0.893, 0.048], [0.81, 0.825], [0.175, 0.825]] },
  { id: 'img-4515', face: [[0.07, 0.01], [0.91, 0.01], [0.835, 0.92], [0.11, 0.92]] },
  { id: 'img-4601', face: [[0.112, 0.08], [0.951, 0.08], [0.84, 0.87], [0.19, 0.87]] },
  { id: 'img-4678', face: [[0.13, 0.068], [0.933, 0.079], [0.821, 0.85], [0.18, 0.85]] },
  { id: 'img-4716', face: [[0.105, 0.069], [0.88, 0.069], [0.79, 0.798], [0.211, 0.798]] },
  { id: 'img-4745', face: [[0.05, 0.04], [0.96, 0.04], [0.854, 0.918], [0.16, 0.92]] },
  { id: 'img-4755', face: [[0.128, 0.038], [0.86, 0.045], [0.796, 0.787], [0.19, 0.785]] },
  { id: 'img-4803', face: [[0.025, 0.044], [0.971, 0.052], [0.877, 0.954], [0.13, 0.954]] },
  { id: 'img-4919', face: [[0.059, 0.056], [0.947, 0.056], [0.902, 0.961], [0.13, 0.961]] },
  { id: 'img-4993', face: [[0.075, 0.04], [0.95, 0.04], [0.925, 0.97], [0.09, 0.97]] },
  { id: 'img-5185', face: [[0.062, 0.134], [0.866, 0.134], [0.77, 0.854], [0.176, 0.854]] },
  { id: 'img-5186', face: [[0.13, 0.22], [0.8, 0.22], [0.78, 0.93], [0.14, 0.93]] },
  { id: 'img-5221', face: [[0.025, 0.035], [0.9, 0.035], [0.875, 0.95], [0.05, 0.95]] },
  { id: 'img-5392', face: [[0.06, 0.04], [0.875, 0.04], [0.83, 0.901], [0.101, 0.901]] },
  { id: 'img-5461', face: [[0.057, 0.028], [0.95, 0.04], [0.836, 0.871], [0.161, 0.871]] },
  { id: 'img-8807', face: [[0.1, 0.09], [0.875, 0.09], [0.824, 0.861], [0.163, 0.845]] },
];

/**
 * The little box on the map shows each version's poster as a tiny pixel face, all of them side by side
 * in one sheet, oldest first (made by `npm run power-box` from the frames).
 */
export const MAP_FACE = { w: 10, h: 13, sheet: 'power-box/map-faces.png' };

/** Where a straightened frame is served from. */
export const boxFramePath = (id: string) => `power-box/${id}.avif`;

/** Mike's words for the scene (drafts). The version count and dates are added from the frames. */
export const powerBoxWords = {
  title: 'The Power Box',
  intro: [
    'A utility box is just a very small wall. This one stands on Fauntleroy, by LA Fitness.',
    'We kept changing it. Rabbits, a frog, a squirrel, a sloth with flowers, a giraffe, a zebra.',
    "Here's every version, lined up where it stood. {A} plays them. Drag the timeline, or ← → one at a time.",
  ],
  labels: {
    play: 'PLAY',
    pause: 'PAUSE',
    speed: 'Speed',
    timeline: 'Every version of the box, oldest to newest',
    photo: 'The power box on Fauntleroy, one of its versions',
    loading: 'LOADING',
  },
};
