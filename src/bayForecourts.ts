// West pilot forecourt gardens (rex 2026-12-09, road audit R2–R3, Gemini target road-fix-a/gen/towers-1.jpg).
// The frozen automation bays west of the pilot line stand across the block streets (bay 5 on a junction), as they always did. Rather than
// move them (their spots were searched against the real meshes), the blocks each one touches merge into one forecourt: the streets inside
// it close, the streets round it stay, and its blocks take no block use. The forecourt is a garden: lawn beds between paved walks, a paved
// apron round the bay, a round fountain square with benches, and trees in the beds and along the edge.
import * as T from 'three';
import { automationBays } from './automationBays.ts';
import { paint, trim } from './cityRig.ts';
import { inWestPilot, URBAN_FILL } from './layout.ts';
import { placeObject } from './lotSurroundings.ts';
import { routes } from './mobility.ts';
import { fillWorld } from './urbanFill.ts';

const [OX, OZ] = URBAN_FILL.origin, [UX, UZ] = URBAN_FILL.axis, [PU, PV] = URBAN_FILL.pitch, HALF_STREET = URBAN_FILL.street / 2;
/** Plan radius of a bay's foot (the hybrid column and its 60 % pavilion). */
const BAY_FOOT = 16;
/** Paved apron round the bay, fountain square radius, walk width, edge walk width (metres). */
const APRON = 12, SQUARE = 10, WALK = 3.4, EDGE = 2.5; // the bay's own built apron (groundMask BUILT_APRON) paves the rest of its foot
const local = (x: number, z: number) => ({ a: (x - OX) * UX + (z - OZ) * UZ, b: -(x - OX) * UZ + (z - OZ) * UX });

type Forecourt = { a: number; b: number; i0: number; i1: number; j0: number; j1: number;
  /** Inner rect (the outer street's inner kerb) in grid metres. */ a0: number; a1: number; b0: number; b1: number;
  /** Corner block centres, farthest from the seaside promenade first. */ corners: (readonly [number, number])[];
  /** Fountain square centre in grid metres (NaN for none): the first corner whose ground is open landscape, set by `buildForecourtGardens`
   * before the ground mask is painted (a skyway landing pad stands on one corner). */ fa: number; fb: number };

let promenadePoints: { x: number; z: number }[] | undefined;
/** Plan distance from grid point (a, b) to the nearest seaside promenade (sampled every 2 m or so). */
function promenadeDistance(a: number, b: number) {
  promenadePoints ??= routes().promenades.flatMap(c => c.getSpacedPoints(Math.ceil(c.getLength() / 2)));
  const { x, z } = fillWorld(a, b);
  return promenadePoints.reduce((d, p) => Math.min(d, Math.hypot(p.x - x, p.z - z)), Infinity);
}

export const westForecourts: Forecourt[] = automationBays().bays.filter(b => inWestPilot(b.x, b.z)).map(bay => {
  const { a, b } = local(bay.x, bay.z);
  const i0 = Math.floor((a - BAY_FOOT) / PU), i1 = Math.floor((a + BAY_FOOT) / PU), j0 = Math.floor((b - BAY_FOOT) / PV), j1 = Math.floor((b + BAY_FOOT) / PV);
  // The fountain takes the corner block farthest from the seaside promenade (the bays stand beside it), not the one on its deck.
  const corners: (readonly [number, number])[] = [i0, i1].flatMap(i => [j0, j1].map(j => [(i + .5) * PU, (j + .5) * PV] as const));
  corners.sort((p, q) => promenadeDistance(q[0], q[1]) - promenadeDistance(p[0], p[1]));
  return { a, b, i0, i1, j0, j1, a0: i0 * PU + HALF_STREET, a1: (i1 + 1) * PU - HALF_STREET, b0: j0 * PV + HALF_STREET, b1: (j1 + 1) * PV - HALF_STREET, corners, fa: NaN, fb: NaN };
});

export const inForecourtCell = (i: number, j: number) => westForecourts.some(f => i >= f.i0 && i <= f.i1 && j >= f.j0 && j <= f.j1);
/** Whether world (x, z) is inside a forecourt, `margin` metres out from its outer street's inner kerb. */
export function inForecourt(x: number, z: number, margin = 0) {
  const { a, b } = local(x, z);
  return westForecourts.some(f => a > f.a0 - margin && a < f.a1 + margin && b > f.b0 - margin && b < f.b1 + margin);
}
/** Forecourts as rects for the ground mask: centre and half sizes along / across the grid. */
export const forecourtRects = () => westForecourts.map(f => {
  const c = fillWorld((f.a0 + f.a1) / 2, (f.b0 + f.b1) / 2);
  return { x: c.x, z: c.z, ux: UX, uz: UZ, hu: (f.a1 - f.a0) / 2, hv: (f.b1 - f.b0) / 2 };
});

/** Paved walks of a forecourt at grid point (a, b): the edge walk, the apron, the fountain square, a walk from the bay to the square and a
 * gently curving walk across the long way, and the two cross walks on the closed street lines. */
function walk(f: Forecourt, a: number, b: number) {
  if (a < f.a0 + EDGE || a > f.a1 - EDGE || b < f.b0 + EDGE || b > f.b1 - EDGE) return true;
  if (Math.hypot(a - f.a, b - f.b) < APRON || Math.hypot(a - f.fa, b - f.fb) < SQUARE) return true;
  // Bay to fountain: distance to the segment.
  if (!isNaN(f.fa)) { const dx = f.fa - f.a, db = f.fb - f.b, t = Math.max(0, Math.min(1, ((a - f.a) * dx + (b - f.b) * db) / (dx * dx + db * db)));
  if (Math.hypot(a - f.a - t * dx, b - f.b - t * db) < WALK / 2) return true; }
  // Closed street lines become garden walks, the long one meandering.
  for (let i = f.i0 + 1; i <= f.i1; i++) if (Math.abs(a - i * PU - 3 * Math.sin(b / 9)) < WALK / 2) return true;
  for (let j = f.j0 + 1; j <= f.j1; j++) if (Math.abs(b - j * PV - 2.5 * Math.sin(a / 11)) < WALK / 2) return true;
  return false;
}
/** Lawn beds: inside a forecourt and off its walks (the ground mask paints them green). */
export function forecourtBed(x: number, z: number) {
  const { a, b } = local(x, z);
  return westForecourts.some(f => a > f.a0 && a < f.a1 && b > f.b0 && b < f.b1 && !walk(f, a, b));
}

type TreeInstance = { position: number[]; scale: number; type: string };
const rand = (k: number) => { const v = Math.sin(k * 91.17 + 7.31) * 43758.5453; return v - Math.floor(v); };
const water = paint('#7fb6cc', .12, .2), rim = paint('#ecebe5', .6);

/** The fountains, benches and lamps of the forecourts, and their trees (for `plantCanopy`, Blender axes). */
export function buildForecourtGardens(openGround: (x: number, z: number) => number | null) {
  const root = new T.Group(), trees: TreeInstance[] = []; root.name = 'west-forecourt-gardens';
  const yaw = Math.atan2(-UZ, UX);
  const open = (a: number, b: number, r: number) => [[0, 0], ...Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r])]
    .every(([p, q]) => { const w = fillWorld(a + p, b + q); return openGround(w.x, w.z) !== null; });
  for (const [n, f] of westForecourts.entries()) {
    const c = f.corners.find(([a, b]) => promenadeDistance(a, b) > SQUARE + 6 && open(a, b, SQUARE) && !westForecourts.slice(0, n).some(e => Math.hypot(e.fa - a, e.fb - b) < SQUARE * 2));
    [f.fa, f.fb] = c ?? [NaN, NaN];
  }
  westForecourts.forEach((f, n) => {
    // Trees: a loose grid in the beds (kept 2 m off every walk), and a row along the edge walk.
    for (let a = f.a0 + 4.5; a < f.a1 - 3; a += 5.5) for (let b = f.b0 + 4.5; b < f.b1 - 3; b += 5.5) {
      const k = n * 997 + Math.round(a * 3 + b * 7), ja = a + (rand(k) - .5) * 3, jb = b + (rand(k + 1) - .5) * 3;
      if (rand(k + 2) < .12 || promenadeDistance(ja, jb) < 9 || Math.hypot(ja - f.a, jb - f.b) < BAY_FOOT + 3 || [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([p, q]) => walk(f, ja + p, jb + q))) continue;
      const { x, z } = fillWorld(ja, jb), y = openGround(x, z); if (y === null) continue;
      trees.push({ position: [x, -z, y], scale: .5 + rand(k + 3) * .3, type: rand(k + 4) < .12 ? 'cherry' : 'broadleaf' });
    }
    // The fountain square: a basin with a tiered bowl, a ring of benches facing it and four lamps.
    if (isNaN(f.fa)) return;
    const c = fillWorld(f.fa, f.fb), y = openGround(c.x, c.z) ?? 0, g = new T.Group(); g.position.set(c.x, y, c.z); g.rotation.y = yaw; g.name = 'forecourt-fountain';
    const add = (geo: T.BufferGeometry, mat: T.Material, py: number) => { const m = new T.Mesh(geo, mat); m.position.y = py; m.castShadow = m.receiveShadow = true; g.add(m); };
    add(new T.CylinderGeometry(5.6, 5.8, .55, 40), rim, .275);
    add(new T.CylinderGeometry(5.05, 5.05, .06, 40), water, .5);
    add(new T.CylinderGeometry(.55, .75, 1.6, 16), rim, 1.3);
    add(new T.CylinderGeometry(1.9, .5, .4, 24), rim, 2.2);
    add(new T.CylinderGeometry(1.7, 1.7, .05, 24), water, 2.38);
    add(new T.CylinderGeometry(.18, .25, 1, 10), trim, 2.9);
    // Six benches whose seats face the basin, four lamps.
    for (let k = 0; k < 6; k++) { const t = k / 6 * Math.PI * 2 + Math.PI / 6; g.add(placeObject('bench', Math.cos(t) * 7.8, 0, Math.sin(t) * 7.8, Math.atan2(-Math.cos(t), -Math.sin(t)), k, { label: '' })); }
    for (let k = 0; k < 4; k++) { const t = k / 4 * Math.PI * 2; g.add(placeObject('slim-lamp', Math.cos(t) * 9.2, 0, Math.sin(t) * 9.2, 0, k, { label: '' })); }
    root.add(g);
    // Benches along the bay-to-fountain walk.
    for (const t of [.45, .7]) {
      const a = f.a + (f.fa - f.a) * t, b = f.b + (f.fb - f.b) * t, len = Math.hypot(f.fa - f.a, f.fb - f.b), na = -(f.fb - f.b) / len * 2.6, nb = (f.fa - f.a) / len * 2.6;
      for (const s of [-1, 1]) { const p = fillWorld(a + s * na, b + s * nb), py = openGround(p.x, p.z); if (py === null) continue;
        root.add(placeObject('bench', p.x, py, p.z, yaw - Math.atan2(f.fb - f.b, f.fa - f.a), 0, { label: '' })); }
    }
  });
  return { root, trees };
}
