// Road audit A, rest (rex 2026-12-09), redrawn in road audit 2 (2026-12-10, target ~/city2127-evidence/road-audit2/gen/A-2.jpg, drawn by
// Gemini over a0/a-close.png): the backdrop park blocks by the shore west of the district, trimmed to the road plan inland of
// the waterfront walk (rex 2026-12-10). They were first laid as one fountain-cross
// garden repeated block after block, which read as a kit; each is now its own park, as the target draws them: a playground in a
// sinuous lawn, a rose garden inside a ring of pergolas, a long reflecting pool between two tree avenues, a stepped lawn amphitheatre
// facing the sea, and a grove with a curving walk on the block the district edge cuts. One more block the old rule picked lay in the
// sea and is gone. Shared builder: src/parkBlocks.ts. The accepted round 7 west park (src/westParkPlan.ts) is a separate file.
import type * as T from 'three';
import { DISTRICT } from './layout.ts';
import { BED_HEIGHT } from './parkKit.ts';
import { blob, clipRect, curvyBeds, D, EDGE, grove, HA, HB, inCells, inside, layParkBlocks, rounded, sector, type Block, type P } from './parkBlocks.ts';
import { shoreDistance } from './shoreBank.ts';
import { fillWorld } from './urbanFill.ts';

/** Backdrop blocks (grid i, j) by the shore west of the district, each laid as its own park. */
export const designedParkCells: readonly (readonly [number, number])[] = [[-13, -7], [-13, -6], [-12, -6], [-11, -7], [-11, -6]];
/** True within `margin` m of a designed block (groves keep off). */
export const inDesignedPark = (x: number, z: number, margin = 0) => inCells(designedParkCells, x, z, margin);

const H = HA - EDGE, V = HB - EDGE;
/** World x the parks stop at, where the district's own paving begins. */
const DISTRICT_EDGE = DISTRICT.minX - 8;
/** Shore distance (src/shoreBank.ts, negative inland) of the waterfront walk's inland kerb, where the blocks in line with it stop. */
const WALK_KERB = -13;
/** The part of block (i, j) on land inside the road plan, west of the district edge and inland of the waterfront walk (rex 2026-12-10:
 *  no block reaches over the walk towards the sea), as a convex clip ring: the hull of a 1 m grid of the points that qualify. Undefined
 *  when the whole block qualifies. */
function landClip(i: number, j: number): P[] | undefined {
  const ok = (u: number, v: number) => { const w = fillWorld((i + .5) * 64 + u, (j + .5) * 56 + v); return w.x < DISTRICT_EDGE - 1.5 && shoreDistance(w.x, w.z) <= WALK_KERB; };
  const pts: P[] = []; let all = true;
  for (let u = -HA; u <= HA + 1e-6; u += 1) for (let v = -HB; v <= HB + 1e-6; v += 1) { if (ok(u, v)) pts.push([u, v]); else all = false; }
  if (all) return undefined;
  // Monotone-chain convex hull, counter-clockwise.
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (list: P[]) => {
    const h: P[] = []; for (const p of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(pts), ...half(pts.slice().reverse())];
}

function plan(i: number, j: number): Block | null {
  const key = `${i},${j}`, clip = landClip(i, j);
  if (key === '-13,-7') {
    // A playground on the part of the block inland of the waterfront walk (the walk cuts the block on the diagonal): two coloured
    // play rounds with frames, a grove at the north-west end and a lawn with trees down the east side.
    const pads: [P[], string][] = [[blob(7, 13, 5, 4.5, 501, .08), '#5aa7dc'], [blob(16, 5, 4.5, 4, 503, .1), '#f1cf5a']];
    const west = clipRect(blob(-3, 16, 6, 4, 505, .16)), east = clipRect(blob(21, -6, 3, 8, 507, .14));
    return { beds: [west, east], pads, play: [[7, 13, .3], [16, 5, -.5], [12, 9, 1.4]], clip,
      trees: [...grove(west, 4, 511, 1.4), ...grove(east, 4.2, 513, 1.2), [14, 18], [22, 14]], benches: [[2, 10, 0, 0], [18, -2, 0, 0]] };
  }
  if (key === '-13,-6') {
    // A rose garden: a broken ring of pergolas round flower beds that curving walks cross, groves in the four corners.
    const beds: P[][] = [];
    [[0, 70], [80, 150], [160, 250], [260, 350]].forEach(([a0, a1]) => beds.push(sector(0, 0, 3.5, 11.5, (a0 + 6) * D, (a1 - 6) * D)));
    const corners = [[-H + 4, V - 4], [H - 4, V - 4], [-H + 4, -V + 4], [H - 4, -V + 4]].map(([u, v], n) => clipRect(blob(u, v, 5, 4.5, 521 + n, .14)));
    const pergolas: [string, number, number, number][] = [];
    for (let a = 20; a < 360; a += 32) if (a % 180 > 30 && a % 180 < 150) { const t = a * D; pergolas.push(['pergola', Math.cos(t) * 15, Math.sin(t) * 14, -t + Math.PI / 2]); }
    return { beds: [...beds, ...corners], flowers: beds, objects: pergolas, trees: corners.flatMap((b, n) => grove(b, 3.6, 531 + n, 1.4)), clip, benches: [[0, 0, 2.4, 4]] };
  }
  if (key === '-12,-6') {
    // A reflecting pool: a long pool down the block's middle, a pergola at its inland head, a tree avenue in a planted strip either
    // side and lawn panels beyond the walks.
    const pool: P[] = [[-4, -V + 1], [4, -V + 1], [4, V - 5], [-4, V - 5]];
    const strips = [-1, 1].map(s => [[s * 8, -V], [s * 10.5, -V], [s * 10.5, V - 2], [s * 8, V - 2]] as P[]);
    const panels = [-1, 1].flatMap(s => [[[s * 15, -V], [s * H, -V], [s * H, -2], [s * 15, -2]], [[s * 15, 2], [s * H, 2], [s * H, V], [s * 15, V]]] as P[][]);
    const avenue: [number, number][] = []; for (const s of [-1, 1]) for (let v = -V + 2; v <= V - 3; v += 4.2) avenue.push([s * 9.25, v]);
    return { beds: [...strips, ...panels], ponds: [pool], trees: avenue, objects: [['pergola', 0, V - 2, 0]], clip, benches: [[-6, -8, 0, 0], [6, 6, 0, 0]] };
  }
  if (key === '-11,-7') {
    // An amphitheatre: five stepped lawn tiers rising inland round a stage on the sea side, groves at its back corners.
    const cv = -V + 3, steps: [P[], number][] = [0, 1, 2, 3, 4].map(k => [sector(0, cv, 5 + k * 3.2, 7.4 + k * 3.2, 8 * D, 172 * D), BED_HEIGHT + k * .38]);
    const stage: P[] = rounded([[-4.5, cv - 3], [4.5, cv - 3], [4.5, cv + 2], [-4.5, cv + 2]], 1);
    const corners = [clipRect(blob(-18, 13, 7, 7, 541, .16)), clipRect(blob(18, 13, 7, 7, 543, .16)), clipRect(blob(-19, -12, 5, 6, 545, .16)), clipRect(blob(19, -12, 5, 6, 547, .16))];
    return { beds: corners, steps, terraces: [stage], trees: corners.flatMap((b, n) => grove(b, 4, 551 + n, 1.6)), clip, benches: [[-10, V - 1, 0, 0], [10, V - 1, 0, 0]] };
  }
  if (key === '-11,-6') {
    // The block the district edge cuts: a grove in a raised lawn, a curving walk through it to a small flower bed.
    const beds = curvyBeds([-5], [3], 561, 2.4), bed = blob(-15, 12, 3, 2.6, 562, .1);
    return { beds, flowers: [bed], clip, trees: beds.flatMap((r, n) => grove(r, 4.2, 563 + n, 1.6)).filter(([u, v]) => !inside(bed, u, v)) };
  }
  return null;
}

/** The designed park blocks west of the district: one group (trees are planted by the builder; none go to the canopy). */
export function backdropParks(environment: T.Object3D) {
  return { root: layParkBlocks('backdrop-parks', designedParkCells, plan, environment).root, trees: [] as { position: number[]; scale: number; type: string }[] };
}
