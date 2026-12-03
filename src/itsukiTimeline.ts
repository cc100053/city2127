// 樹 (Itsuki), who knows the Q05-B giant leaf best: her DEV resident beat as pure functions of beat seconds (the Aoi pattern,
// src/aoiTimeline.ts). Day: K1 pulse at a stem (stem camera), cut, she walks out to the lowest leaf tip, K2 finds it dry and
// salted, K3 presses the flush panel on the service post beside the walk and blue water runs down the veins to the tip and
// washes the crust off (the leaf cleans itself; she is never the fixer, docs/BUILDING_STORIES.md rule 7; coordinator-requested
// 2026-12-03, awaiting rex, replacing her brushing), K4 the mist falls again, the thermometer drops 36 → 27 ℃ and two children
// walk in. Night: no mist (the pores close), she walks in, pats the leaf and leaves.
// src/devItsuki.ts maps the result onto the rigs, the set, the leaf's mist and the camera.
import { breathe, hold, overshoot, smooth, swing } from './aoiTimeline.ts';

type V3 = readonly [number, number, number];
const clamp01 = (u: number) => Math.min(1, Math.max(0, u));
const key = (t: number, from: number, to: number, curve: (u: number) => number = smooth) => {
  const u = (t - from) / (to - from);
  return u <= 0 ? 0 : u >= 1 ? 1 : curve(u);
};
const mix = (a: number, b: number, u: number) => a + (b - a) * u;

/** World points (three.js), measured on the accepted leaf GLB and the survey poses (artifacts/resident-itsuki/survey*). */
export const ITSUKI_TIP: V3 = [-233.67, 2.52, -129.41];
/** On the soil bed inside the root ring, screen-left of the stem bundle in the stem camera, so she faces the camera three-quarters
 *  with the stem at her left side (y = soil top). */
export const ITSUKI_STEM_SPOT: V3 = [-211.09, 1.72, -135.95];
/** The nearest stem she lays her palm on: the lowest leaf's, rising toward the tip side (bundle r ≈ 0.9 m). */
export const ITSUKI_STEM: V3 = [-211.42, 2.95, -135.48];
/** Her place on the ring walk under the tip (y is the ground found at load). */
export const ITSUKI_TIP_SPOT: readonly [number, number] = [-234.3, -129.74];
/** Her folding stool under the tip (top 1.25 m: the set's 1.0 m stool stretched, because the Polyfork figure's shoulder sits lower
 *  and its arm is shorter than the rigid rig's): the rim is 2.9 m above the walk, so from the stool, on her toes, her palm reaches
 *  the leaf for the night pat (by day she stays on the walk). */
export const ITSUKI_STOOL: V3 = [-233.72, 1.25, -129.6];
/** Underside path of the blue water from the nearest vein end down to the tip (as itsuki-set's tip_trickle stretches). */
export const ITSUKI_TRICKLE: readonly V3[] = [[-232.222, 4.132, -129.781], [-232.379, 4.005, -129.496], [-232.704, 3.719, -129.656],
  [-232.868, 3.574, -129.356], [-233.185, 3.298, -129.531], [-233.358, 3.128, -129.217], [-233.666, 2.515, -129.406]];
/** The salted rim (lower edge, south of the tip → past the tip); she pats its middle at night. */
export const ITSUKI_RIM: readonly V3[] = [[-233.41, 2.69, -129.88], [-233.67, 2.49, -129.41], [-233.76, 2.62, -129.2]];
/** The leaf's flush post beside the walk, screen-left of her in the tip-close camera (x, z; the panel button is POST_BUTTON
 *  metres above the walk, facing between her and the camera). */
export const ITSUKI_POST: readonly [number, number] = [-234.34, -130.16];
export const POST_BUTTON = 1.02;
/** Where she walks in from, off the tip camera's left on the same outer walk (and where the night walk leaves to). */
export const ITSUKI_ENTER: readonly [number, number] = [-235.29, -135.21];
/** The children come along the outer walk from beyond the tip, under the leaf, toward her (tip-close camera, right of her). */
export const ITSUKI_KIDS: readonly { from: readonly [number, number]; to: readonly [number, number]; start: number }[] = [
  { from: [-233.1, -125.4], to: [-233.8, -128.1], start: 20.4 },
  { from: [-233.4, -124.6], to: [-234.1, -127.3], start: 20.9 },
];

/** stem: from the root ring's inner edge on the survey-r1 side, at her eye height on the soil, the stems and the lowest leaf above;
 *  tip: survey pose s8 (the walk-in and K2); tipClose: on the s8 line, 4.2 m from her, for the repair and the payoff. */
export const ITSUKI_CAMERAS = {
  stem: { position: [-214.12, 3.35, -138.79] as V3, target: [-211.25, 3.1, -135.7] as V3, fov: 44, push: .04 },
  tip: { position: [-239.5, 2.1, -133] as V3, target: [-230, 2.0, -127.5] as V3, fov: 50, push: .03 },
  tipClose: { position: [-237.17, 1.75, -131.23] as V3, target: [-233.75, 1.45, -129.6] as V3, fov: 48, push: .035 },
} as const;
/** Beat seconds where the day cuts: stem → tip (the walk) → tipClose (the repair). */
export const ITSUKI_CUTS = [6.5, 12.8] as const;
/** The thermometer insert (36 → 27 ℃): framed on her left hand at run time (devItsuki), between these beat seconds. */
export const ITSUKI_INSERT = [22.0, 23.9] as const;
export type ItsukiShot = keyof typeof ITSUKI_CAMERAS | 'insert';

export const ITSUKI_DAY = 27;
export const ITSUKI_NIGHT = 6.5;
export const ITSUKI_CUT = ITSUKI_CUTS[0];
export const ITSUKI_CAPTION = '葉が汗をかくから涼しい。育つのに、十二年かかった。';
export const ITSUKI_CAPTION_FROM = { day: 22.4, night: 4.0 } as const;
/** The thermometer reads 36 ℃ until this beat second, then 27 ℃. */
export const ITSUKI_COOL_AT = 22.6;
/** Flakes (washed off) leave the rim between these seconds. */
export const ITSUKI_FLAKES = [16.0, 18.4] as const;
/** K3: her hand on the flush panel (reach, press, hold, back). */
export const ITSUKI_PRESS = [13.3, 14.1, 14.9, 15.6] as const;

export const itsukiDuration = (night: boolean) => night ? ITSUKI_NIGHT : ITSUKI_DAY;

/** One gait cycle (two steps) covers this many metres: the step phase follows distance walked, so feet do not slide. */
export const ITSUKI_STRIDE = 1.35;
/** Walk progress along a path of `length` metres: eased start and stop, and the step phase (radians) locked to the distance. */
function walk(t: number, from: number, to: number, length = 5.85, stride = ITSUKI_STRIDE) {
  const u = key(t, from, to);
  const moving = t > from && t < to ? Math.sin(Math.PI * clamp01((t - from) / (to - from))) ** .5 : 0;
  return { u, moving, phase: 2 * Math.PI * u * length / stride };
}

/** Joint channels (radians unless noted) and set state at beat second `t`. 0 is the rest pose for every channel. */
export function itsukiPose(t: number, night = false) {
  const duration = itsukiDuration(night);
  t = Math.min(Math.max(t, 0), duration);
  const insert = !night && t >= ITSUKI_INSERT[0] && t < ITSUKI_INSERT[1];
  const shot: ItsukiShot = night ? 'tipClose' : insert ? 'insert' : t < ITSUKI_CUTS[0] ? 'stem' : t < ITSUKI_CUTS[1] ? 'tip' : 'tipClose';
  const shotStart = night || shot === 'stem' ? 0 : shot === 'tip' ? ITSUKI_CUTS[0] : shot === 'insert' ? ITSUKI_INSERT[0] : t >= ITSUKI_INSERT[1] ? ITSUKI_INSERT[1] : ITSUKI_CUTS[1];
  const shotEnd = night ? duration : shot === 'stem' ? ITSUKI_CUTS[0] : shot === 'tip' ? ITSUKI_CUTS[1] : shot === 'insert' ? ITSUKI_INSERT[1] : t < ITSUKI_INSERT[0] ? ITSUKI_INSERT[0] : duration;
  const breath = breathe(t, 4), drift = breathe(t, 6.7);

  // Where she is: the stem spot (K1), then the walk out and her place under the tip; at night only the tip camera.
  // At night she is already 70 % of the way in at 0 s, inside the tip-close frame from the first frame.
  const night0 = walk(t, 0, 1.8, .3 * 5.85);
  const inWalk = night ? { ...night0, u: .7 + .3 * night0.u } : walk(t, ITSUKI_CUT, 10);
  // The night beat ends as she reaches the frame's edge on her way out (no empty tail).
  const outWalk = night ? walk(t, 5.2, 8.4) : { u: 0, moving: 0, phase: 0 };
  const atStem = !night && t < ITSUKI_CUT;
  // Night: she steps up onto the stool to pat the leaf and back down; by day she stays on the walk.
  const up = night ? hold(t, [2.2, 2.8], [4.5, 5.1]) : 0;
  const x0 = atStem ? ITSUKI_STEM_SPOT[0] : outWalk.u > 0 ? mix(ITSUKI_TIP_SPOT[0], ITSUKI_ENTER[0], outWalk.u) : mix(ITSUKI_ENTER[0], ITSUKI_TIP_SPOT[0], inWalk.u);
  const z0 = atStem ? ITSUKI_STEM_SPOT[2] : outWalk.u > 0 ? mix(ITSUKI_TIP_SPOT[1], ITSUKI_ENTER[1], outWalk.u) : mix(ITSUKI_ENTER[1], ITSUKI_TIP_SPOT[1], inWalk.u);
  const x = mix(x0, ITSUKI_STOOL[0], up), z = mix(z0, ITSUKI_STOOL[2], up);
  const step = Math.sin(Math.PI * clamp01(up)) * (up > 0 && up < 1 ? 1 : 0);   // the knee lifts while stepping up or down
  const moving = Math.max(inWalk.moving, outWalk.moving);
  const phase = outWalk.u > 0 ? outWalk.phase : inWalk.phase;
  // Facing (0 = toward the camera's three-quarter, 1 = toward the tip / stem, 2 = walking direction): blended by devItsuki.
  const toWork = atStem ? 1 - key(t, 5.6, 6.4) : night ? hold(t, [2.4, 3.0], [4.5, 5.1]) : key(t, 10, 10.6) * (1 - .55 * key(t, 19.6, 20.4));
  // At night she is already walking at 0 s: face along the walk from the first frame, not the camera.
  const heading = night && t < 1.8 ? Math.max(moving, 1 - key(t, 1.2, 1.8)) : moving;

  // Gait.
  const gait = Math.sin(phase) * moving;
  const legs = { swing: .42 * gait - .7 * step, knee: .5 * Math.max(0, Math.sin(phase + Math.PI / 2)) * moving + 1.1 * step };
  const bob = .025 * Math.abs(Math.sin(phase)) * moving;

  // Gestures (0 rest, 1 pose; overshoot / anticipation allowed).
  let palm = 0, lookUp = 0, reachMist = 0, halfRaise = 0, press = 0, tiptoe = 0, showThermo = 0, pat = 0, tilt = 0;
  if (!night) {
    palm = hold(t, [.5, 1.4], [5.6, 6.3], u => overshoot(u, 1));
    lookUp = .9 * hold(t, [1.0, 2.0], [5.4, 6.2]) + .8 * hold(t, [10.2, 11.0], [12.6, 13.2], u => overshoot(u, .8)) + .9 * hold(t, [13.2, 14.0], [18.2, 19.0])
      + .35 * hold(t, [19.0, 19.8], [20.2, 21.0]);
    reachMist = hold(t, [1.8, 2.9], [5.3, 6.1], u => swing(u, 1.4));
    halfRaise = hold(t, [10.6, 11.4], [12.6, 13.1], u => overshoot(u, 1.1));
    tilt = hold(t, [10.4, 11.2], [12.4, 13.0]);
    press = hold(t, [ITSUKI_PRESS[0], ITSUKI_PRESS[1]], [ITSUKI_PRESS[2], ITSUKI_PRESS[3]]);
    // up on her toes to watch the water reach the tip and wash the crust off
    tiptoe = .6 * hold(t, [15.6, 16.2], [18.2, 18.8]);
    showThermo = hold(t, [20.3, 21.3], [26.6, 27.4], u => overshoot(u, 1.1));
  } else {
    tiptoe = hold(t, [2.8, 3.2], [4.1, 4.5]);
    lookUp = .7 * hold(t, [2.4, 3.1], [4.4, 5.0]);
    pat = hold(t, [2.9, 3.4], [4.1, 4.5], u => overshoot(u, 1.2)) + .12 * Math.sin(2 * Math.PI * (t - 3.4) / .5) * hold(t, [3.4, 3.5], [3.9, 4.1]);
  }
  // The panel lights as she presses it (0 → 1) and stays lit while the water runs.
  const panel = night ? 0 : key(t, ITSUKI_PRESS[1] - .1, ITSUKI_PRESS[1] + .15) * (1 - key(t, 18.4, 19.2));
  // The blue water's front, travelling down the underside to the tip (0 → 1), for the emphasis glow.
  const flow = night ? 0 : key(t, 14.6, 17.0, u => u);
  // Props: the brush stays on her belt; the thermometer comes out in K4.
  const brushInHand = false;
  const thermoInHand = !night && t >= 20.1;
  const mouth: 'calm' | 'smile' | 'open' = night ? (t > 3.5 && t < 6.2 ? 'smile' : 'calm')
    : t >= 10.8 && t < 11.6 ? 'open' : (t >= 22.8 || (t >= 2.4 && t < 5.4)) ? 'smile' : 'calm';

  // Set: the dry tip (mist gap), the crust, the trickle, flakes, kids.
  const gap = night ? 1 : 1 - key(t, 18.9, 21.6);
  const crust = night ? 0 : 1 - key(t, 16.0, 18.0);
  const trickle = night ? 0 : key(t, 14.8, 17.2, u => u);
  const flakes = night ? 0 : key(t, ITSUKI_FLAKES[0], ITSUKI_FLAKES[1], u => u);
  const kids = ITSUKI_KIDS.map(({ start, from, to }) => night ? { u: 0, moving: 0, phase: 0, shown: false }
    : { ...walk(t, start, start + 4.8, Math.hypot(to[0] - from[0], to[1] - from[1]), .95), shown: t >= start });
  const caption = t >= ITSUKI_CAPTION_FROM[night ? 'night' : 'day'];

  return {
    up,
    along: outWalk.u > 0 ? 1 - outWalk.u : night || !atStem ? inWalk.u : 0,
    t, shot, shotU: clamp01((t - shotStart) / (shotEnd - shotStart)), x, z, atStem, moving, heading, toWork,
    breath, drift, bob, legs, palm, lookUp, reachMist, halfRaise, press, tiptoe, showThermo, pat, tilt,
    panel, flow, brushInHand, thermoInHand, reading: t < ITSUKI_COOL_AT ? 36 : 27, mouth,
    gap, crust, trickle, flakes, kids, caption, done: t >= duration,
  };
}
export type ItsukiPose = ReturnType<typeof itsukiPose>;
