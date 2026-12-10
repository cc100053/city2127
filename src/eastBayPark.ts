// Road audit 2, group F (rex 2026-12-10, target ~/city2127-evidence/road-audit2/gen/F-2.jpg, the streets-kept version of F-1): the
// backdrop blocks round the vacant Q02-C lot on the east shore, the hero's left half, were pod-park canopies, depot sheds, bare paving
// and flat lawn squares. Each block in EAST_BAY_PARK_CELLS (groundMask.ts) is laid as the target draws it, block by block between the
// kept streets: a fan parterre by the deck's lift plaza, a narrow stream, a round lake with a wooded island and footbridge, a
// sinuous pond with a footbridge, terraced lawns, a round rose garden, organic lawns raised in white kerbs (src/parkKit.ts), dense
// groves, a terraced lawn under the arch and a café pavilion; skyway piers standing in a block get a planted collar. Blocks on the
// vacant lot go into the lot's VACANT_FILL group, so they fade with it when the fusion plant is shown (src/lotRuntime.ts); trees and flowers are instanced inside each group for the same reason.
// Plan and rectified comparison: ~/city2127-evidence/road-audit2/plan/.
import * as T from 'three';
import { EAST_BAY_PARK_CELLS } from './groundMask.ts';
import { LOTS } from './layout.ts';
import { blob, clipRect, curvyBeds, D, EDGE, grove, HA, HB, inCells, layParkBlocks, pondBlock, rounded, sector, spline, type Block, type P } from './parkBlocks.ts';
import { VACANT_LOT } from './urbanFill.ts';

/** True within `margin` m of an east bay park block (backdrop groves and the surveyed canopy keep off). */
export const inEastBayPark = (x: number, z: number, margin = 0) => inCells(EAST_BAY_PARK_CELLS, x, z, margin);

/** A round lake with a wooded island and a footbridge to it; four lawns fill the block's corners round the lake's walk. */
function lakeBlock(seed: number): Block {
  const H = HA - EDGE, V = HB - EDGE, ru = 16, rv = 11, lake = blob(0, -1, ru, rv, seed, .1), island = blob(4, 1, 5, 3.6, seed + 2, .15), corners: P[][] = [];
  for (const [su, sv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const c: P[] = [[su * 1.1, sv * V], [su * H, sv * V], [su * H, sv * 1.1]], a0 = .08, a1 = Math.PI / 2 - .08;
    for (let k = 0; k <= 14; k++) { const t = a0 + (a1 - a0) * k / 14; c.push([su * Math.cos(t) * (ru + 3.4), sv * Math.sin(t) * (rv + 3.4) - 1]); }
    const ring = clipRect(rounded(c, 1)); if (ring.length) corners.push(ring);
  }
  return { beds: [...corners, island], ponds: [lake], trees: [...corners.flatMap((c, n) => grove(c, 4.2, seed + 5 + n, 1.6)), ...grove(island, 2.6, seed + 9, 1)], bridge: [-8, 0, 2.4, 13, Math.PI / 2], benches: [[0, rv + 1.2, 0, 0], [3, -rv - 3, 0, 0]] };
}
/** The blocks, keyed `i,j` (backdrop grid). Shapes follow the rectified target block by block. */
function plan(i: number, j: number): Block | null {
  const key = `${i},${j}`, H = HA - EDGE, V = HB - EDGE;
  if (key === '3,-6') {
    // Fan parterre: its apex plaza by the lift plaza's corner (north-west), bands opening to the shore; flowers in the inner bands,
    // lawn in the outer one, a grove on the far corners the fan leaves.
    const apex: P = [-H + 1, V - 1], beds: P[][] = [], flowers: P[][] = [];
    const bands = [[7, 14.5], [16.5, 25], [27, 35.5], [37.5, 47], [49, 62]];
    bands.forEach(([r0, r1], n) => {
      const sectors = [2, 3, 4, 5, 6][n], gap = 1.8 / ((r0 + r1) / 2);
      for (let s = 0; s < sectors; s++) { const t0 = -90 * D + s * (90 * D / sectors) + gap / 2, t1 = -90 * D + (s + 1) * (90 * D / sectors) - gap / 2;
        const ring = clipRect(sector(apex[0], apex[1], r0, r1, t0, t1)); if (ring.length) (n < 3 && (n !== 1 || s % 2 === 0) ? flowers : beds).push(ring); }
    });
    const trees: [number, number][] = [];
    for (let t = -88; t <= -2; t += 6) { const u = apex[0] + Math.cos(t * D) * 43, v = apex[1] + Math.sin(t * D) * 43; if (Math.abs(u) < H - 1.5 && Math.abs(v) < V - 1.5) trees.push([u, v]); }
    beds.filter((_, n) => n >= beds.length - 6).forEach((b, n) => trees.push(...grove(b, 4.6, 31 + n, 1.8)));
    return { beds: [...beds, ...flowers], flowers, trees, fountains: [[apex[0] + 1.5, apex[1] - 1.5, 2.6, false]], benches: [[apex[0] + 1.5, apex[1] - 1.5, 5.2, 4]] };
  }
  // The pond runs across three blocks (the street between the first two keeps its crossing; the third has a footbridge).
  if (key === '3,-5') return pondBlock(i, spline([[-HA + 3, -12], [-14, -3], [-4, -10], [6, 1], [15, -3], [HA - 3, -6]], 70), t => 3.6 + 1.4 * Math.sin(t * Math.PI * 3 + .6), -3, 11);
  if (key === '4,-5') return lakeBlock(21);
  if (key === '5,-5') return pondBlock(i, spline([[-HA + 3, -8], [-11, 0], [1, -10], [12, -3], [HA - 3, -9]], 60), t => 7 + 3 * Math.sin(t * 7), 9, 31, true);
  if (key === '6,-5') {
    // Terraced lawns: a sunken middle walk between two lawns that each step up to a raised terrace of trees.
    const beds = curvyBeds([], [0], 9.1, 4), terraces = beds.map((b, n) => clipRect(blob(n ? 4 : -4, n ? 9 : -9, 15, 5.5, 41 + n, .12)));
    return { beds, terraces, trees: [...beds.flatMap((b, n) => grove(b, 5, 43 + n, 2)).filter(([, v]) => Math.abs(Math.abs(v) - 9) > 6), ...terraces.flatMap((t, n) => grove(t, 4.2, 47 + n, 1.4).map(([u, v]) => [u, v, .5] as [number, number, number]))], benches: [[-8, 0, 0, 0], [8, 0, 0, 0]] };
  }
  if (key === '6,-4') { const beds = curvyBeds([-10, 4], [-4], 9.7, 2); return { beds, trees: beds.flatMap((b, n) => grove(b, 4.2, 94 + n, 1.8)) }; }
  if (key === '7,-4') { const beds = curvyBeds([0], [-6, 6], 10.9, 2.4); return { beds, trees: beds.flatMap((b, n) => grove(b, 4.6, 104 + n, 1.8)), fountains: [[0, 0, 2.4, false]] }; }
  if (key === '7,-5') { const beds = curvyBeds([-5, 9], [3], 11.8); return { beds, trees: beds.flatMap((b, n) => grove(b, 4, 114 + n, 1.6)) }; }
  if (key === '2,-6') {
    // By the lift plaza: two lawns either side of a diagonal walk to the shore, a grove on each.
    const beds = curvyBeds([2], [], 12.4, 3);
    return { beds, trees: beds.flatMap((b, n) => grove(b, 4.6, 124 + n, 1.8)) };
  }
  if (key === '4,-6') {
    // A dense grove: four lawns between two crossing walks, crowded with trees.
    const beds = curvyBeds([-3], [1], 4.1);
    return { beds, trees: beds.flatMap((b, n) => grove(b, 3.9, 44 + n, 1.5)) };
  }
  if (key === '5,-6') {
    // A terraced lawn under the arch: four lawns, each with a raised inner terrace, trees on both.
    const beds = curvyBeds([2], [-2], 5.3), terraces = beds.map((b, n) => { const cu = b.reduce((s, p) => s + p[0], 0) / b.length, cv = b.reduce((s, p) => s + p[1], 0) / b.length;
      return clipRect(blob(cu, cv, 6.5, 5, 53 + n, .1)); });
    return { beds, terraces, trees: [...beds.flatMap((b, n) => grove(b, 5, 54 + n, 2)).filter(([u, v]) => terraces.every(t => !t.length || Math.hypot(u - t[0][0], v - t[0][1]) > 2)), ...terraces.flatMap((t, n) => grove(t, 4.5, 60 + n, 1.4).map(([u, v]) => [u, v, .5] as [number, number, number]))] };
  }
  if (key === '3,-4') {
    // Organic lawns between curving walks, groves on each.
    const beds = curvyBeds([-6, 9], [2], 6.2);
    return { beds, trees: beds.flatMap((b, n) => grove(b, 4.4, 64 + n, 1.8)) };
  }
  if (key === '4,-4') {
    // Round rose garden: a fountain, a ring of four flower beds, lawns with groves filling the block's corners round it.
    const ring: P[][] = [], corners: P[][] = [];
    for (let s = 0; s < 4; s++) ring.push(sector(0, 0, 6, 12.5, s * 90 * D + 6 * D, (s + 1) * 90 * D - 6 * D));
    for (const [su, sv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const r = 14.5, p = 1.1, a0 = Math.atan2(p, Math.sqrt(r * r - p * p)), a1 = Math.PI / 2 - a0, c: P[] = [[su * p, sv * V], [su * H, sv * V], [su * H, sv * p]];
      for (let k = 0; k <= 12; k++) { const t = a0 + (a1 - a0) * k / 12; c.push([su * Math.cos(t) * r, sv * Math.sin(t) * r]); }
      corners.push(rounded(c, 1));
    }
    return { beds: [...ring, ...corners], flowers: ring, trees: corners.flatMap((c, n) => grove(c, 4.2, 73 + n, 1.6)), fountains: [[0, 0, 3.2, true]], benches: [[0, 0, 13.6, 8]] };
  }
  if (key === '5,-4') {
    // A café pavilion on a small square in the middle, lawns and groves round it.
    const beds = curvyBeds([-6, 8], [-3, 7], 8.4).filter((_, n) => n !== 4);
    return { beds, trees: beds.flatMap((b, n) => grove(b, 4.4, 84 + n, 1.8)), objects: [['cafe', 1, 2, 0]] };
  }
  return null;
}

/** The east bay park: `vacant` holds the blocks on the Q02-C lot (added to its VACANT_FILL group, so they fade with the fusion plant),
 * `root` the rest. */
export function eastBayPark(environment: T.Object3D) {
  const lot = LOTS[VACANT_LOT];
  return layParkBlocks('east-bay-park', EAST_BAY_PARK_CELLS, plan, environment, (x, z) => Math.abs(x - lot.x) <= lot.size / 2 - 4 && Math.abs(z - lot.z) <= lot.size / 2 - 4);
}
