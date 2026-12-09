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
/** Garden blocks (rex 2026-12-09 R4, Gemini target towers-1): the two rows of blocks inland of the forecourts (higher grid j, away from the
 * promenade) and the blocks either side of them turn into gardens wherever the city left them spare (pod parks and yards before). Their
 * streets stay. */
export const inGardenCell = (i: number, j: number) => !inForecourtCell(i, j) && westForecourts.some(f => j >= f.j0 && j <= f.j1 + 2 && i >= f.i0 - 1 && i <= f.i1 + 1);
/** Whether world (x, z) is in a forecourt or a garden-row cell (`margin` m out), for keeping other planting off. */
export function inGardenArea(x: number, z: number, margin = 0) {
  if (inForecourt(x, z, margin)) return true;
  const { a, b } = local(x, z);
  return westForecourts.some(f => b > f.j0 * PV - margin && b < (f.j1 + 3) * PV + margin && a > (f.i0 - 1) * PU - margin && a < (f.i1 + 2) * PU + margin);
}
type GardenBlock = { i: number; j: number; a: number; b: number; round: boolean };
/** The garden blocks actually built (spare cells of the garden row), set by `buildForecourtGardens` before the ground mask is painted. */
const gardenBlocks: GardenBlock[] = [];
const HU = PU / 2 - HALF_STREET, HV = PV / 2 - HALF_STREET, R_PLAZA = 7, R_LAWN = 10.5, R_RING = 14;
/** Paved walks of a garden block at (s, t) metres from its centre along / across the grid. Round: a fountain plaza, a ring walk and four
 * diagonal walks to the corners; parterre: a cross of walks, a pool square in the middle and a walk along the edge. */
function gardenWalk(g: GardenBlock, s: number, t: number) {
  if (Math.abs(s) > HU - 1.8 || Math.abs(t) > HV - 1.8) return true;
  const r = Math.hypot(s, t);
  // Round (rex 2026-12-09, Gemini towers-1 circled): a paved plaza to 7 m round the fountain, a lawn ring with trees to 10.5 m cut by four
  // walks on the axes, a paved ring to 14 m holding four arc pools, lawn corners with trees crossed by diagonal walks.
  if (g.round) return r < R_PLAZA || (r > R_LAWN && r < R_RING) || (r <= R_LAWN && (Math.abs(s) < 1.5 || Math.abs(t) < 1.5)) ||
    (r >= R_RING && Math.abs(Math.abs(s) * HV - Math.abs(t) * HU) / Math.hypot(HU, HV) < 1.4);
  return Math.abs(s) < 1.6 || Math.abs(t) < 1.6 || r < 6;
}
const gardenAt = (a: number, b: number) => gardenBlocks.find(g => Math.abs(a - g.a) < HU && Math.abs(b - g.b) < HV);

/** Lawn beds: inside a forecourt or a garden block and off its walks (the ground mask paints them green). */
export function forecourtBed(x: number, z: number) {
  const { a, b } = local(x, z), g = gardenAt(a, b);
  if (g) return !gardenWalk(g, a - g.a, b - g.b);
  return westForecourts.some(f => a > f.a0 && a < f.a1 && b > f.b0 && b < f.b1 && !walk(f, a, b));
}

type TreeInstance = { position: number[]; scale: number; type: string };
const rand = (k: number) => { const v = Math.sin(k * 91.17 + 7.31) * 43758.5453; return v - Math.floor(v); };
const water = paint('#7fb6cc', .12, .2), rim = paint('#ecebe5', .6);

/** A round basin (radius r) with, if `tiers`, a pedestal and a raised bowl; built at the group origin. */
function fountain(g: T.Group, r: number, tiers: boolean) {
  const add = (geo: T.BufferGeometry, mat: T.Material, py: number) => { const m = new T.Mesh(geo, mat); m.position.y = py; m.castShadow = m.receiveShadow = true; g.add(m); };
  add(new T.CylinderGeometry(r, r + .2, .55, 40), rim, .275);
  add(new T.CylinderGeometry(r - .45, r - .45, .06, 40), water, .57);
  if (!tiers) return;
  add(new T.CylinderGeometry(.55, .75, 1.6, 16), rim, 1.3);
  add(new T.CylinderGeometry(1.9, .5, .4, 24), rim, 2.2);
  add(new T.CylinderGeometry(1.7, 1.7, .05, 24), water, 2.42);
  add(new T.CylinderGeometry(.18, .25, 1, 10), trim, 2.9);
}
/** A pool on an arc of the ring between radii r0 and r1, from angle a0 to a1 (radians, in the group's plane): a stone kerb and its water. */
function arcPool(g: T.Group, r0: number, r1: number, a0: number, a1: number) {
  const shape = (p: number, d: number) => { const sh = new T.Shape(); sh.absarc(0, 0, r1 - p, a0 + p / r1, a1 - p / r1, false); sh.absarc(0, 0, r0 + p, a1 - p / r0, a0 + p / r0, true);
    const geo = new T.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 24 }); geo.rotateX(-Math.PI / 2); return geo; };
  const kerb = new T.Mesh(shape(0, .5), rim), pool = new T.Mesh(shape(.35, .06), water); pool.position.y = .5;
  kerb.castShadow = kerb.receiveShadow = pool.receiveShadow = true; g.add(kerb, pool);
}
/** Benches on a ring of radius r whose seats face its centre, and lamps between them. */
function benchRing(g: T.Group, r: number, n: number, lamps = 4) {
  for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2 + Math.PI / n; g.add(placeObject('bench', Math.cos(t) * r, 0, Math.sin(t) * r, Math.atan2(-Math.cos(t), -Math.sin(t)), k, { label: '' })); }
  for (let k = 0; k < lamps; k++) { const t = k / lamps * Math.PI * 2; g.add(placeObject('slim-lamp', Math.cos(t) * (r + 1.4), 0, Math.sin(t) * (r + 1.4), 0, k, { label: '' })); }
}

/** The fountains, benches, lamps and planters of the forecourts and garden blocks, and their trees (for `plantCanopy`, Blender axes).
 * `pad(x, z)`: the top of a low paved pad (a skyway landing) standing there, or null. */
export function buildForecourtGardens(openGround: (x: number, z: number) => number | null, spare: readonly { i: number; j: number; a: number; b: number }[] = [],
  pad: (x: number, z: number) => number | null = () => null) {
  const root = new T.Group(), trees: TreeInstance[] = []; root.name = 'west-forecourt-gardens';
  const yaw = Math.atan2(-UZ, UX);
  const tree = (a: number, b: number, k: number, y?: number | null) => { const { x, z } = fillWorld(a, b); y ??= openGround(x, z); if (y === null) return;
    trees.push({ position: [x, -z, y], scale: .5 + rand(k + 3) * .3, type: rand(k + 4) < .12 ? 'cherry' : 'broadleaf' }); };
  const group = (a: number, b: number, y: number, name: string) => { const c = fillWorld(a, b), g = new T.Group(); g.position.set(c.x, y, c.z); g.rotation.y = yaw; g.name = name; root.add(g); return g; };
  const open = (a: number, b: number, r: number) => [[0, 0], ...Array.from({ length: 8 }, (_, k) => [Math.cos(k * Math.PI / 4) * r, Math.sin(k * Math.PI / 4) * r])]
    .every(([p, q]) => { const w = fillWorld(a + p, b + q); return openGround(w.x, w.z) !== null; });
  for (const [n, f] of westForecourts.entries()) {
    const c = f.corners.find(([a, b]) => promenadeDistance(a, b) > SQUARE + 6 && open(a, b, SQUARE) && westForecourts.every(e => Math.hypot(a - e.a, b - e.b) > BAY_FOOT + SQUARE) && !westForecourts.slice(0, n).some(e => Math.hypot(e.fa - a, e.fb - b) < SQUARE * 2));
    [f.fa, f.fb] = c ?? [NaN, NaN];
  }
  // Garden blocks: the spare cells of the garden rows; the block just inland of the bay nearest the hero camera (the first) is the round
  // fountain plaza, where the Gemini target puts it (left of the front tower).
  gardenBlocks.length = 0;
  // A block a bay's foot reaches into (bay 5 stands on a junction) stays plain paving: the raster cannot see the bays (instanced).
  for (const blk of spare) if (inGardenCell(blk.i, blk.j) && !westForecourts.some(f => Math.abs(blk.a - f.a) < HU + BAY_FOOT && Math.abs(blk.b - f.b) < HV + BAY_FOOT) && !gardenBlocks.some(g => g.i === blk.i && g.j === blk.j)) gardenBlocks.push({ i: blk.i, j: blk.j, a: blk.a, b: blk.b, round: false });
  const plaza = westForecourts[0] && gardenBlocks.find(g => g.i === westForecourts[0].i1 && g.j === westForecourts[0].j1 + 1); if (plaza) plaza.round = true;
  westForecourts.forEach((f, n) => {
    // Trees: a loose grid in the beds (kept 1.6 m off every walk); a skyway landing pad on a corner takes planters with trees and benches.
    for (let a = f.a0 + 4.5; a < f.a1 - 3; a += 5.5) for (let b = f.b0 + 4.5; b < f.b1 - 3; b += 5.5) {
      const k = n * 997 + Math.round(a * 3 + b * 7), ja = a + (rand(k) - .5) * 3, jb = b + (rand(k + 1) - .5) * 3;
      if (rand(k + 2) < .12 || promenadeDistance(ja, jb) < 9 || Math.hypot(ja - f.a, jb - f.b) < BAY_FOOT + 3 || [[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].some(([p, q]) => walk(f, ja + p, jb + q))) continue;
      tree(ja, jb, k);
    }
    for (const [ca, cb] of f.corners) {
      const c = fillWorld(ca, cb), top = pad(c.x, c.z);
      if (top === null || westForecourts.slice(0, n).some(e => e.corners.some(([p, q]) => p === ca && q === cb))) continue;
      const g = group(ca, cb, top, 'forecourt-pad-garden');
      // Four 12 × 3 m seat beds in a pinwheel round a small basin, two trees in each, benches facing the basin.
      for (let k = 0; k < 4; k++) {
        const t = k * Math.PI / 2, ox = Math.cos(t) * 8 - Math.sin(t) * 3, oz = Math.sin(t) * 8 + Math.cos(t) * 3;
        g.add(placeObject('seat-bed', ox, 0, oz, -t + Math.PI / 2, k, { label: '' }));
        for (const d of [-3.5, 3.5]) { const tx = ox - Math.sin(t) * d, tz = oz + Math.cos(t) * d, w = new T.Vector3(tx, top + .55, tz).applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
          const p = local(c.x + w.x, c.z + w.z); tree(p.a, p.b, n * 31 + k * 7 + (d > 0 ? 1 : 0), top + .55); }
      }
      fountain(group(ca, cb, top, 'forecourt-pad-basin'), 3.2, false);
      benchRing(g, 5, 4, 0);
    }
    // The fountain square: a basin with a tiered bowl, a ring of benches facing it and four lamps.
    if (isNaN(f.fa)) return;
    const c = fillWorld(f.fa, f.fb), g = group(f.fa, f.fb, openGround(c.x, c.z) ?? 0, 'forecourt-fountain');
    fountain(g, 5.6, true); benchRing(g, 7.8, 6);
    // Benches along the bay-to-fountain walk.
    for (const t of [.45, .7]) {
      const a = f.a + (f.fa - f.a) * t, b = f.b + (f.fb - f.b) * t, len = Math.hypot(f.fa - f.a, f.fb - f.b), na = -(f.fb - f.b) / len * 2.6, nb = (f.fa - f.a) / len * 2.6;
      for (const s of [-1, 1]) { const p = fillWorld(a + s * na, b + s * nb), py = openGround(p.x, p.z); if (py === null) continue;
        root.add(placeObject('bench', p.x, py, p.z, yaw - Math.atan2(f.fb - f.b, f.fa - f.a), 0, { label: '' })); }
    }
  });
  // Garden blocks: trees in the beds, a fountain (round plaza) or a pool (parterre) in the middle with benches round it.
  gardenBlocks.forEach((g, n) => {
    for (let s = -HU + 3.5; s <= HU - 3.5; s += 4.5) for (let t = -HV + 3.5; t <= HV - 3.5; t += 4.5) {
      const k = 5000 + n * 991 + Math.round(s * 5 + t * 3), js = s + (rand(k) - .5) * 1.5, jt = t + (rand(k + 1) - .5) * 1.5;
      if (g.round) continue; // the round plaza places its own trees
      if (rand(k + 2) < .3 || [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5]].some(([p, q]) => gardenWalk(g, js + p, jt + q))) continue;
      tree(g.a + js, g.b + jt, k);
    }
    if (g.round) for (let k = 0; k < 8; k++) { const t = (k + .5) / 8 * Math.PI * 2; tree(g.a + Math.cos(t) * 8.8, g.b + Math.sin(t) * 8.8, 7000 + n * 13 + k); }
    // Corner lawns of the round plaza: a tree either side of the diagonal walk.
    if (g.round) for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) for (const [p, q, k] of [[HU - 3, HV - 8, 0], [HU - 8, HV - 3, 1]] as const)
      tree(g.a + sa * p, g.b + sb * q, 7100 + n * 17 + (sa + 1) * 5 + (sb + 1) * 2 + k);
    const c = fillWorld(g.a, g.b), y = openGround(c.x, c.z); if (y === null) return;
    const h = group(g.a, g.b, y, g.round ? 'garden-fountain' : 'garden-pool');
    if (g.round) {
      fountain(h, 3.8, true); benchRing(h, 5.6, 8);
      // Four arc pools on the paved ring, one per quadrant clear of the axis walks; benches on the ring facing out over the corner lawns.
      for (let q = 0; q < 4; q++) arcPool(h, 11.2, 13, q * Math.PI / 2 + .2, (q + 1) * Math.PI / 2 - .2);
      for (let q = 0; q < 4; q++) { const t = (q + .5) * Math.PI / 2; for (const d of [-.28, .28]) { const u = t + d;
        h.add(placeObject('bench', Math.cos(u) * 13.7, 0, Math.sin(u) * 13.7, Math.atan2(Math.cos(u), Math.sin(u)), q, { label: '' })); } }
    } else { fountain(h, 3, false); benchRing(h, 4.6, 4, 0); }
  });
  return { root, trees };
}
