// The zebra over the avenue at the Q09 lot, in line with the court's east side: dark stripes, as the avenue itself is pale ceramic. One place for
// all three options, since the planted beds along the avenue leave a gap only there.
import type { Material } from 'three';
import type { P2 } from './drapedGround.ts';
import { FOOTWAY } from './q09aCourt.ts';

export const Q09_CROSSING_FOOT: P2 = [65, -282.6];
/** Stripe outlines and the level they lie at. */
export function q09Crossing(add: (poly: P2[], level: number, m: Material) => void, stripe: Material) {
  const [x, z] = Q09_CROSSING_FOOT, p = (s: number, u: number): P2 => [x + .555 * s + .832 * u, z + .832 * s - .555 * u];
  for (let t = 8.6; t < 17; t += 1.05) add([p(t, -2), p(t + .55, -2), p(t + .55, 2), p(t, 2)], FOOTWAY + .04, stripe);
}
