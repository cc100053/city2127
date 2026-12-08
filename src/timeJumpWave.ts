// When the 2027→2127 wave is where on the ride (src/timeJumpRide.ts): its radius round Fuji TV by ride time, timed to what the gaze is on.
// rex 2026-12-08: the wave must be doing something on every beat, so it draws the train as the chase starts, is clear of Fuji TV before
// the look at the sphere, builds the giant loop, then keeps running over the north bay (drawing the airship) while the ride hangs there.
import { WAVE_REACH } from './timeJump.ts';

/** [ride seconds, metres]. */
export const WAVE_KEYS: readonly (readonly [number, number])[] = [
  [.3, 0], [1.2, 55], [2.3, 122],
  // Over the train, its lead car first (the cars stand 120–170 m out), then on past Fuji TV: the sphere is looked at 4.7–5 s.
  [3, 158], [3.7, 180], [5.2, 195],
  // The giant loop (130–355 m out), whole as the slow glide to it begins.
  [6, 212], [6.5, 236], [7, 275], [7.5, 320], [8, 360],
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
