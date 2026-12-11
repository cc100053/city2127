// When the 2027→2127 wave is where on the ride (src/timeJumpRide.ts): its radius round Fuji TV by ride time, timed to what the gaze is on.
// rex 2026-12-08: the wave must be doing something on every beat, so it clears 2027's mall ahead of the dive, is far past Fuji TV before
// the look at the sphere, closes the giant loop, then keeps running over the north bay (drawing the airship) while the ride hangs there.
import { WAVE_REACH } from './timeJump.ts';

/** [ride seconds, metres]. */
export const WAVE_KEYS: readonly (readonly [number, number])[] = [
  // rex 2026-12-09: the dive runs through where 2027's AQUA CiTY stands, so the wave overtakes the camera (200 m out) as it comes down,
  // eats the building ahead of it, and stays outside the camera from there on (the ride keeps within 210 m until 8.5 s).
  [.2, 0], [.7, 45], [1.2, 135], [1.7, 208], [2.2, 227], [3, 236], [4, 243], [5.2, 253],
  // The giant loop (130–355 m out): its far half, whole as the slow glide to it begins.
  [6, 262], [6.5, 272], [7, 292], [7.5, 322], [8, 360],
  // Steadily on while the ride hangs before the loop and goes through; the sky ring's berth is whole before it comes into view.
  [9, 403], [10, 445], [11, 484], [12, 520],
  // The bright arc on the water under the landing, then away to the horizon.
  [13, 565], [14, 670], [15, 930], [16, 1570], [17, WAVE_REACH],
];

// Monotone cubic (Fritsch–Carlson): through every key, never back and no step in speed at one (straight lines between keys stepped).
const SLOPES = (() => {
  const chord = WAVE_KEYS.slice(1).map(([t, r], i) => (r - WAVE_KEYS[i][1]) / (t - WAVE_KEYS[i][0]));
  return WAVE_KEYS.map((_, i) => i === 0 ? chord[0] : i === chord.length ? chord[i - 1] : 2 * chord[i - 1] * chord[i] / (chord[i - 1] + chord[i]));
})();

/** The wave's radius (m) at ride time t: 0 until just out of the glass, WAVE_REACH (all 2127) from the last key on. */
export function waveRadius(t: number) {
  const i = WAVE_KEYS.findIndex(([at]) => at > t);
  if (i === 0) return 0;
  if (i < 0) return WAVE_REACH;
  const [t0, r0] = WAVE_KEYS[i - 1], [t1, r1] = WAVE_KEYS[i], dt = t1 - t0, u = (t - t0) / dt;
  return (2 * u ** 3 - 3 * u ** 2 + 1) * r0 + (u ** 3 - 2 * u ** 2 + u) * dt * SLOPES[i - 1] + (3 * u ** 2 - 2 * u ** 3) * r1 + (u ** 3 - u ** 2) * dt * SLOPES[i];
}

/** The returning wave of the ending (rex 2026-12-10): its radius (m) `u` s after it starts back, in from the horizon fast, then slow
 *  across the district so the front reads crossing each lot. [s, m] keys, straight between them. */
const BACK_KEYS: readonly (readonly [number, number])[] = [[0, WAVE_REACH], [.6, 1150], [1.5, 640], [2.5, 270], [3.2, 0]];
export function waveBack(u: number) {
  if (u <= 0) return WAVE_REACH;
  const i = BACK_KEYS.findIndex(([at]) => at >= u);
  if (i < 0) return 0;
  const [a, ra] = BACK_KEYS[i - 1], [b, rb] = BACK_KEYS[i];
  return ra + (rb - ra) * (u - a) / (b - a);
}
