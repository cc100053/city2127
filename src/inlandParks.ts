// Road audit 2, group G (rex 2026-12-10, target ~/city2127-evidence/road-audit2/gen/G-1.jpg, drawn by Gemini over the inland view
// r0/g-inland.png): the open backdrop blocks north of the district were flat lawn squares with one clump of trees. The blocks the target
// redraws are laid block by block as it draws them, each different: a wetland with a timber boardwalk over two blocks (the street
// between them keeps its crossing), a stepped lawn with a café on its corner, a pergola garden of curving walks round a big grove, a
// long pool under rows of cherries, a round garden with a fountain, and lawns with groves. The far blocks the target leaves too small to
// trace keep the ground shader's lawn and the backdrop groves. Shared builder: src/parkBlocks.ts.
import type * as T from 'three';
import { blob, clipRect, curvyBeds, D, EDGE, grove, HA, HB, inCells, inside, layParkBlocks, rounded, sector, type Block, type P } from './parkBlocks.ts';
import { BED_HEIGHT } from './parkKit.ts';

/** Backdrop blocks (grid i, j) laid as the inland parks. */
export const INLAND_PARK_CELLS: readonly (readonly [number, number])[] = [[-5, 6], [-5, 5], [-5, 4], [-6, 3], [-7, 2], [-10, 5], [-5, 9], [-6, 7]];
/** True within `margin` m of an inland park block (backdrop groves and the surveyed canopy keep off). */
export const inInlandPark = (x: number, z: number, margin = 0) => inCells(INLAND_PARK_CELLS, x, z, margin);

const H = HA - EDGE, V = HB - EDGE;
/** A rectangle inside the block's border walk with its corners cut by `c` m. */
const chamfer = (u0: number, u1: number, v0: number, v1: number, cut: number): P[] => { const c = Math.min(cut, (u1 - u0) / 2 - 1, (v1 - v0) / 2 - 1); return [[u0 + c, v0], [u1 - c, v0], [u1, v0 + c], [u1, v1 - c], [u1 - c, v1], [u0 + c, v1], [u0, v1 - c], [u0, v0 + c]]; };
const lift = (pts: [number, number][], h: number) => pts.map(([u, v]) => [u, v, h] as [number, number, number]);

function plan(i: number, j: number): Block | null {
  const key = `${i},${j}`;
  if (key === '-5,6') {
    // Wetland, north half: a pond with reed islands set into the lawn; the boardwalk comes in at the north walk, runs down the east bank
    // and turns west along the south walk to the crossing.
    const lawn = clipRect([[-H, -V], [H, -V], [H, V], [-H, V]]);
    const water = rounded([[-20, 14], [-8, 18], [4, 17], [11, 11], [12, 2], [8, -7], [0, -13], [-10, -15], [-20, -11], [-21, 1]], 2);
    const reeds = [blob(-12, -3, 3.2, 2.4, 3, .2), blob(2, 6, 2.6, 2, 5, .2), blob(-4, -10, 2.2, 1.6, 7, .2)];
    const trees = grove(lawn, 4.2, 301, 1.6).filter(([u, v]) => !inside(blob(-4, 2, 20, 18, 0, 0), u, v) && Math.abs(u - 16) > 2.2);
    return { beds: [lawn], wetland: [water], steps: reeds.map(r => [r, BED_HEIGHT + .12]), trees: [...trees, ...lift([[-12, -3], [2, 6]], .12)],
      boardwalks: [[[-6, V + 2], [0, 19], [10, 18], [16, 10], [17, 0], [16, -10], [12, -17], [0, -18], [-10, -19], [-H - 2, -19]]], benches: [[19, 4, 0, 0]] };
  }
  if (key === '-5,5') {
    // Wetland, south half: open water over most of the block, the boardwalk down its west and south sides and back up the east bank,
    // a wooded lawn east of it.
    const lawn = clipRect([[-H, -V], [H, -V], [H, V], [-H, V]]);
    const water = rounded([[-20, 17], [9, 17], [12, 9], [15, 0], [13, -8], [8, -14], [0, -17], [-20, -17]], 2);
    const reeds = [blob(-14, 9, 4.2, 2.6, 11, .25), blob(-9, -12, 2.2, 1.4, 13, .2), blob(4, 3, 3, 1.8, 17, .25), blob(-3, 12, 1.6, 1.2, 19, .2), blob(-17, -3, 1.8, 2.8, 23, .25)];
    const trees = grove(lawn, 4.2, 311, 1.6).filter(([u, v]) => u > 13 + (v > 9 ? -3 : 3));
    return { beds: [lawn], wetland: [water], steps: reeds.map(r => [r, BED_HEIGHT + .12]), trees: [...trees, ...lift([[-15, 9], [-12.5, 8.5], [4.5, 3]], .12)],
      boardwalks: [[[-H - 1, V + 2], [-22, 10], [-22, -19], [-18, -20], [4, -20], [10, -17], [13, -11], [17, -3], [16, 7], [12, 13], [10, V + 2]]] };
  }
  if (key === '-5,4') {
    // A stepped lawn: five low terraces rising to a top lawn, the block's south-east corner cut by the diagonal street; a café with its
    // tables on a paved corner to the north-west.
    const clip: P[] = [[-HA, -HB], [11, -HB], [HA, -7.5], [HA, HB], [-HA, HB]];
    const outer: P[] = [[-12, -V], [7, -V], [H, -8], [H, 16], [-1, 16], [-12, 5]], cu = outer.reduce((t, p) => t + p[0], 0) / outer.length, cv = outer.reduce((t, p) => t + p[1], 0) / outer.length;
    const steps: [P[], number][] = [1, .84, .68, .52, .36].map((f, k) => [outer.map(([u, v]) => [cu + (u - cu) * f, cv + (v - cv) * f] as P), BED_HEIGHT + k * .3]);
    const trees = grove(clipRect([[-H, -V], [-16, -V], [-16, 2], [-H, 2]]), 4, 321, 1.2);
    return { beds: [clipRect([[-H, -V], [-16, -V], [-16, 2], [-H, 2]])], steps, trees, clip, objects: [['cafe', -17, 15, 0], ['kiosk', -20, 9, 0], ['pergola', -9, 18, 0]], benches: [[-4, 18, 0, 0], [-15, 0, 0, 0]] };
  }
  if (key === '-6,3') {
    // A pergola garden: curving walks round a big grove in the middle, a pergola on a paved corner to the north-west, trees thick on
    // the north strip; the station kiosk on the south walk keeps its paving.
    const beds = curvyBeds([-13, 9], [6], 603, 2.6).filter((_, n) => n !== 1);
    // The big grove stands in the middle-south bed; the others are open lawn with a few trees, a dense strip on the north.
    const trees = beds.flatMap((b, n) => grove(b, n === 3 ? 3.6 : n === 2 || n === 4 ? 4.2 : 9, 331 + n, 1.6)).filter(([u, v]) => !(u > -14 && u < 0 && v < -14));
    return { beds, trees, objects: [['pergola', -18, 13, 0]], benches: [[-2, 7, 0, 0], [12, 4, 0, 0]] };
  }
  if (key === '-7,2') {
    // Lawns either side of a walk that curves from the north-west corner to the east, a grove on the west lawn, benches on the walk.
    const beds = curvyBeds([-2], [8], 702, 3.4);
    return { beds, trees: beds.flatMap((b, n) => grove(b, n === 1 ? 3.8 : 9, 341 + n, 1.8)), benches: [[4, 9, 0, 0], [12, 7, 0, 0]] };
  }
  if (key === '-10,5') {
    // A long pool on a paved deck, a row of cherries along the north walk and a stand of them in the south-east corner.
    const row = clipRect([[-H, 15], [H, 15], [H, V], [-H, V]]), corner = clipRect(rounded([[10, -V], [H, -V], [H, -4], [10, -4]], 1));
    return { beds: [row, corner], ponds: [rounded([[-20, 9], [H - 1, 9], [H - 1, -1], [-20, -1]], 1)], blossom: .9,
      trees: [...Array.from({ length: 9 }, (_, k) => [-20 + k * 5, 17] as [number, number]), ...grove(corner, 4.2, 353, 1.4)], benches: [[-8, 12, 0, 0], [4, 12, 0, 0]] };
  }
  if (key === '-5,9') {
    // A round garden: a tiered fountain in a ring of six beds, flowers in every other one, groves in the corners round it.
    const ring: P[][] = [];
    for (let s = 0; s < 6; s++) ring.push(sector(0, 0, 6.5, 13, s * 60 * D + 5 * D, (s + 1) * 60 * D - 5 * D));
    const corners: P[][] = [];
    for (const [su, sv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const c: P[] = [[su * 1.2, sv * V], [su * H, sv * V], [su * H, sv * 1.2]];
      for (let k = 0; k <= 12; k++) { const t = .08 + (Math.PI / 2 - .16) * k / 12; c.push([su * Math.cos(t) * 15.5, sv * Math.sin(t) * 15.5]); }
      corners.push(rounded(c, 1));
    }
    return { beds: [...ring, ...corners], flowers: ring.filter((_, n) => n % 2 === 0), trees: corners.flatMap((c, n) => grove(c, 4.4, 361 + n, 1.6)), fountains: [[0, 0, 3.4, true]], benches: [[0, 0, 14.6, 6]] };
  }
  if (key === '-6,7') {
    const beds = curvyBeds([-6], [2], 607, 2.4);
    return { beds, trees: beds.flatMap((b, n) => grove(b, 4.6, 371 + n, 1.8)) };
  }
  return null;
}

/** The inland parks (group G): one group, no lot to fade with. */
export function inlandParks(environment: T.Object3D) {
  return layParkBlocks('inland-park', INLAND_PARK_CELLS, plan, environment).root;
}
