// Where the guest character (src/guestJourney.ts) stands at each of the 27 models and what it does there: world metres on the pivot lots,
// measured from the close-up cameras (free ground, in sight of the whole glide), 2026-12-08. Awaiting rex's corrections; a model without an
// entry keeps its stop exactly as it is, and the figure flies on past it.

/** What a resident does there: walk, look at the building, talk with the people beside, point something out, reach up (mist, snow). */
export type GuestAct = 'stroll' | 'gaze' | 'talk' | 'point' | 'stretch';
export type GuestAnchor = {
  /** Feet. */
  at: [x: number, y: number, z: number];
  act: GuestAct;
  /** The point it faces. */
  look: [x: number, z: number];
  /** Walks this far (m) from `at` first, then does `act`. */
  stroll?: [dx: number, dz: number];
  /** Degrees the first stop's close-up stands off the stop camera's own side, where the building is not behind the figure. */
  side?: number;
  /** Residents beside it (m from `at`, at the default `guest.crowd` spacing). */
  crowd?: [dx: number, dz: number][];
  /** No ground to stand on (out on the water): it stays in the air with the camera through the stay (rex 2026-12-10). */
  aloft?: true;
};

export const GUEST_ANCHORS: Readonly<Record<string, GuestAnchor>> = {
  // Q01 stations: waits for the pod, the ship, the train.
  Q01A: { at: [-447.42, 1.82, -70.75], act: 'gaze', look: [-440, -84], crowd: [[-1.9, .4]] },
  Q01B: { at: [-456.15, .63, -124.2], act: 'point', look: [-470, -140], crowd: [[.6, 1.9]] },
  Q01C: { at: [-464.48, 1.8, -100.8], act: 'gaze', look: [-452, -122], crowd: [[1.6, 1]] },
  // Q02 energy: listens to the falls, walks the shore, looks through the fence.
  Q02A: { at: [-345.2, 1.2, -173.78], act: 'gaze', look: [-372, -168], crowd: [[-1.2, 1.5]] },
  Q02B: { at: [-164.4, 2.8, -455], act: 'gaze', look: [-197, -480], aloft: true },
  Q02C: { at: [343.36, .12, -399.9], act: 'gaze', look: [318, -384], stroll: [-1.6, 3], crowd: [[.4, 3.4]] },
  // Q03 things to own or share.
  Q03A: { at: [-106.21, -.05, 61.57], act: 'point', look: [-103, 75], crowd: [[1.8, .5]] },
  Q03B: { at: [-102.98, -.08, 63.7], act: 'talk', look: [-104, 68.6], crowd: [[-1.6, .5], [1.5, .6]] },
  Q03C: { at: [-108.66, -.065, 63.8], act: 'talk', look: [-107.2, 66.9], crowd: [[1.6, .5], [-1.5, .6]] },
  // Q04 homes: alone, with the family, with the whole house.
  Q04A: { at: [-408.42, .1, 135.17], act: 'gaze', look: [-402, 165] },
  Q04B: { at: [-419.07, .09, 132.8], act: 'talk', look: [-417.5, 134.2], crowd: [[1.5, 1.4], [-.6, 1.9]] },
  Q04C: { at: [-425.02, .07, 141.6], act: 'talk', look: [-423.4, 143], crowd: [[1.6, 1.4], [-.4, 2.1], [2, -.6]] },
  // Q05 cool places: the lawn, the leaf's mist, the snow.
  Q05A: { at: [-199.1, .48, -136.5], act: 'gaze', look: [-210, -135], side: -40, crowd: [[1.3, 1.5]] },
  Q05B: { at: [-213.87, .48, -145.16], act: 'stretch', look: [-211, -136], crowd: [[1.9, -.6]] },
  Q05C: { at: [-210.56, .48, -151.2], act: 'stretch', look: [-212, -138], crowd: [[1.8, .4], [-1.9, .2]] },
  // Q06 storm days: home early, near home as ever, out to the gallery.
  Q06A: { at: [-439.35, .045, 232.4], act: 'gaze', look: [-409, 262], stroll: [1.5, 1.5], crowd: [[3.2, .2]] },
  Q06B: { at: [-258.22, 3.52, -220.49], act: 'gaze', look: [-285, -240], crowd: [[.7, 1.8]] },
  Q06C: { at: [-371.1, .1, -233.43], act: 'point', look: [-355, -270], crowd: [[-1.9, -.3], [1.8, .4]] },
  // Q07 renewing a building.
  Q07A: { at: [276.1, -.18, -94.58], act: 'point', look: [303, -107], crowd: [[-.6, -1.9]] },
  Q07B: { at: [323.7, -.18, -96.99], act: 'talk', look: [322, -98], crowd: [[-1.6, -1.1], [.3, -2]] },
  Q07C: { at: [321.87, -.18, -97.4], act: 'point', look: [304, -107], crowd: [[-.4, -1.9]] },
  // Q08 what things become.
  Q08A: { at: [607.76, 1.3, -287.64], act: 'gaze', look: [577, -251], crowd: [[-1.6, -.9], [1.2, 1.5]] },
  Q08B: { at: [567.39, .94, -273.03], act: 'talk', look: [565.9, -271.8], crowd: [[-1.5, 1.2], [1.7, .9]] },
  Q08C: { at: [584.74, .95, -315.81], act: 'gaze', look: [577, -251], stroll: [-2, 2.4], crowd: [[-3.9, 2.7]] },
  // Q09 gatherings.
  Q09A: { at: [42.93, -.27, -326.25], act: 'gaze', look: [43, -345], crowd: [[1.8, .5], [-1.8, .7]] },
  Q09B: { at: [37.4, -.23, -332.6], act: 'talk', look: [36, -331.2], crowd: [[-1.4, 1.4], [.6, 1.9]] },
  Q09C: { at: [37.2, -.23, -330.7], act: 'point', look: [40, -304], crowd: [[1.9, .2]] },
};
