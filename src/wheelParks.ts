// Road audit 2, group H (rex 2026-12-10, target ~/city2127-evidence/road-audit2/gen/H-1.jpg, drawn by Gemini over the west view
// h0/h-west.png): round the Ferris wheel and the round hall, west of the district, open blocks were bare paved squares and flat lawn.
// The blocks the target redraws are laid block by block as it draws them, each different: a willow pond with two footbridges, a
// market square of stalls under trees beside the wheel's plaza, a hedge maze, a radial flower parterre and a hedged sculpture garden
// cut by the shore promenade, a café corner by a grove, a wood and a sunken garden of hedged beds. The four fountain-cross gardens by
// the shore (road audit A, src/backdropParks.ts) stay as they are. Shared builder: src/parkBlocks.ts.
import type * as T from 'three';
import { blob, clipRect, curvyBeds, D, EDGE, grove, HA, HB, inCells, inside, layParkBlocks, offsets, pond, rounded, sector, spline, type Block, type P } from './parkBlocks.ts';

/** Backdrop blocks (grid i, j) laid as the parks round the Ferris wheel. */
export const WHEEL_PARK_CELLS: readonly (readonly [number, number])[] = [[-12, -7], [-12, -5], [-14, -4], [-15, -3], [-14, -5], [-13, -2], [-10, 0], [-9, 1]];
/** True within `margin` m of one of these blocks (backdrop groves and the surveyed canopy keep off). */
export const inWheelPark = (x: number, z: number, margin = 0) => inCells(WHEEL_PARK_CELLS, x, z, margin);

const H = HA - EDGE, V = HB - EDGE, full = () => clipRect([[-H, -V], [H, -V], [H, V], [-H, V]]);
/** An ellipse ring (radii ru, rv) as a polyline from angle a0 to a1 (degrees). */
const arc = (ru: number, rv: number, a0: number, a1: number): P[] => { const n = Math.max(3, Math.round(Math.abs(a1 - a0) / 8));
  return Array.from({ length: n + 1 }, (_, k) => { const t = (a0 + (a1 - a0) * k / n) * D; return [Math.cos(t) * ru, Math.sin(t) * rv] as P; }); };

function plan(i: number, j: number): Block | null {
  const key = `${i},${j}`;
  if (key === '-12,-7') {
    // A willow pond: water curving from the west side up to the north-east corner, two timber footbridges over it, groves round it.
    const line = spline([[-H + 1, -6], [-12, -5], [-2, -1], [6, 4], [11, 11], [15, V - 1]], 50), w = (t: number) => 6.2 + 2 * Math.sin(t * Math.PI * 2.2 + .4);
    const water = pond(line, w), lawn = full();
    const trees = grove(lawn, 6.4, 401, 1.6).filter(([u, v]) => !inside(pond(line, t => w(t) + 3.2), u, v));
    const [, south] = offsets(line, t => w(t) + 1.6), a = line[34], b = line[12];
    return { beds: [lawn], wetland: [water], trees, blossom: .05, bridge: [a[0], a[1], 2.4, 2 * w(.68) + 4, -.9], boardwalks: [[[b[0] - 4, b[1] + 6], [b[0] + 1, b[1] - 6]]],
      benches: [[south[24][0], south[24][1], 0, 0]] };
  }
  if (key === '-12,-5') {
    // A market square beside the wheel's plaza (its curved edge cuts the block's east side): stalls and a café under trees in round
    // raised beds on open paving.
    const clip: P[] = [[-HA, -HB], [20, -HB], [17, -8], [14, 3], [10, 13], [6, HB], [-HA, HB]];
    const pits: [number, number][] = [[-18, 14], [-8, 16], [3, 13], [-20, 2], [-11, 5], [-1, 4], [7, -2], [-16, -9], [-6, -8], [4, -12], [-20, -17]];
    return { beds: pits.map(([u, v], n) => blob(u, v, 2.4, 2.4, 410 + n, .05)), trees: pits, clip,
      objects: [['stall', -14, 9, 0], ['stall', -5, 10, 0], ['stall', -14, -3, Math.PI / 2], ['stall', 1, -5, 0], ['stall', -10, -15, 0], ['cafe', 8, 6, 0], ['kiosk', -1, 18, 0]], benches: [[-3, -1, 0, 0]] };
  }
  if (key === '-14,-4') {
    // A hedge maze: four concentric hedge rings, each broken by two gaps that do not line up, a fountain at the middle.
    const hedges: P[][] = [];
    [[17, 15, 30], [13, 11, 140], [9, 7.5, 250], [5, 4, 10]].forEach(([ru, rv, g0]) => { hedges.push(arc(ru, rv, g0 + 12, g0 + 168), arc(ru, rv, g0 + 192, g0 + 348)); });
    hedges.push([[-H, -V], [H, -V], [H, V], [-H, V], [-H, -V]]);
    return { beds: [], trees: [], hedges, fountains: [[0, 0, 1.8, false]], benches: [[0, 0, 2.6, 4]] };
  }
  if (key === '-15,-3') {
    // A radial flower parterre: a round bed at the middle, eight flower beds round it, hedges along the walks; the shore promenade cuts
    // the block's south-west corner.
    const clip: P[] = [[-HA, 5], [-1, -HB], [HA, -HB], [HA, HB], [-HA, HB]];
    const ring: P[][] = []; for (let s = 0; s < 8; s++) ring.push(sector(2, 1, 6, 16, s * 45 * D + 4 * D, (s + 1) * 45 * D - 4 * D));
    const centre = blob(2, 1, 4.2, 4.2, 0, 0);
    return { beds: [...ring, centre], flowers: [...ring.filter((_, n) => n % 2 === 0), centre], trees: [[-20, 18], [-12, 18], [12, 18], [20, 18], [20, -16], [20, 4]], clip,
      hedges: ring.map(r => r.slice(0, Math.ceil(r.length / 2))), benches: [[2, 1, 18, 8]] };
  }
  if (key === '-14,-5') {
    // A hedged sculpture garden on the inland side of the shore promenade: a lawn in a hedge, two clipped yew rooms and a pergola.
    const clip: P[] = [[-16, HB], [17, -HB], [HA, -HB], [HA, HB]];
    const lawn = clipRect(rounded([[-6, V], [H, V], [H, -V], [16, -V]], 1)), rooms = [blob(10, 8, 4, 3, 421, .1), blob(14, -6, 3.4, 3, 423, .1)];
    return { beds: [lawn], terraces: rooms, trees: grove(lawn, 6, 425, 2).filter(([u, v]) => rooms.every(r => !inside(r, u, v))), clip,
      hedges: [[[-6, V], [H, V], [H, -V], [16, -V]]], objects: [['pergola', 6, -2, .6]] };
  }
  if (key === '-13,-2') {
    // A café corner: tables under umbrellas on paving to the west, a big grove in a raised lawn to the east, a row of trees on the north.
    const grovebed = clipRect(blob(7, -1, 15, 13, 431, .12)), row = clipRect([[-H, 15], [-6, 15], [-6, V], [-H, V]]);
    return { beds: [grovebed, row], trees: [...grove(grovebed, 3.8, 433, 1.6), ...grove(row, 4, 435, 1.4)], objects: [['cafe', -15, 2, 0], ['cafe', -14, -10, 0]], benches: [[-8, -16, 0, 0]] };
  }
  if (key === '-10,0') {
    // A wood: lawns between winding walks, crowded with tall trees.
    const beds = curvyBeds([-8, 9], [0], 1001, 2.2);
    return { beds, trees: beds.flatMap((b, n) => grove(b, 3.4, 441 + n, 1.4)) };
  }
  if (key === '-9,1') {
    // A sunken garden: six hedged beds either side of a long middle walk, flowers in two, trees at the four corners.
    const beds: P[][] = [];
    for (const su of [-1, 1]) for (const v of [-12, 0, 12]) beds.push(rounded([[su * 3, v - 4.5], [su * (H - 2), v - 4.5], [su * (H - 2), v + 4.5], [su * 3, v + 4.5]], 1));
    return { beds, flowers: [beds[1], beds[4]], trees: [[-H + 1, V - 1], [H - 1, V - 1], [-H + 1, -V + 1], [H - 1, -V + 1]], hedges: beds.map(b => [...b, b[0]]) };
  }
  return null;
}

/** The parks round the Ferris wheel (group H): one group. */
export function wheelParks(environment: T.Object3D) {
  return layParkBlocks('wheel-park', WHEEL_PARK_CELLS, plan, environment).root;
}
