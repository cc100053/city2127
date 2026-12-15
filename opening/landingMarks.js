// The guest's four lots answer the journey twice (rex 2026-12-11, "a more wow" time light): as the wave front crosses a lot, a white
// ring of light runs out over the water and streets round it; as its vote light lands, a ring in the light's colour, the pillar flares
// and its number (①–④) pops in over it, already on the ride. Pure in t, so a recording and the live screen draw the same frames.
// `mark.on` (survey/src/shared/showTuning.ts, staff console 光の着地) 0 leaves the journey as it was before.

/** Seconds a ring takes to run out and fade. */
export const RING_S = 1.2;
/** How far (m) a ring runs out from the lot's centre. */
export const RING_REACH = 70;
/** The wave's ring: the colour of the wave front's own band (src/timeJump.ts). */
export const WAVE_RING = '#e6f6ff';

/** The pillar's flare after its light lands: 1 at the landing, gone in about a second. */
export const burst = (t, at) => t < at ? 0 : Math.exp(-(t - at) / .3);

/** A ring started at `at`: its radius (m) and opacity at t, or null when it is not on screen. Fast out, slowing as it fades. */
export function ringAt(t, at) {
  const u = (t - at) / RING_S;
  if (!(u >= 0 && u < 1)) return null;
  return { radius: 6 + (RING_REACH - 6) * (1 - (1 - u) ** 3), opacity: (1 - u) ** 2 };
}

/** The number's pop: 0 before the landing, then from 1.7× down to its size. */
export const popScale = (t, at) => t < at ? 0 : 1 + .7 * Math.exp(-(t - at) / .22);

/** When (s, on the clock of `radiusAt`) the wave front first reaches `distance` m; null if it never does between `from` and `to`. */
export function passTime(distance, radiusAt, from, to, step = .02) {
  for (let t = from; t <= to; t += step) if (radiusAt(t) >= distance) return t;
  return null;
}

/** Of a lot's two rings (the wave's, then the landing's), the one drawn at t: the later one that is still running. */
export function ringOf(t, pass, land, color) {
  const landing = land === null ? null : ringAt(t, land);
  if (landing) return { ...landing, color };
  const wave = pass === null ? null : ringAt(t, pass);
  return wave ? { ...wave, color: WAVE_RING } : null;
}
