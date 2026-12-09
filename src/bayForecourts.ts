// West pilot bay park (rex 2026-12-09, road audit R2–R7, Gemini target road-fix-a/gen/towers-1.jpg).
// The frozen automation bays west of the pilot line stand across the block streets (bay 5 on a junction), as they always did. Rather than
// move them (their spots were searched against the real meshes), the blocks each one touches merge into one forecourt: the streets inside
// it close, the streets round it stay, and its blocks take no block use. R7 (rex: exactly the target, which keeps the streets yet mixes
// the blocks): the forecourts and the two block rows inland are laid out as the target draws them, traced by hand into westParkPlan.ts
// (raised lawn beds, pools, fountains, tree bases); the round fountain plaza straddles a street, which closes under it.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { automationBays } from './automationBays.ts';
import { paint, trim } from './cityRig.ts';
import { inWestPilot, URBAN_FILL } from './layout.ts';
import { placeObject } from './lotSurroundings.ts';
import { cityLawn } from './siteSurrounds.ts';
import { fillWorld } from './urbanFill.ts';
import { PARK_BEDS, PARK_FOUNTAINS, PARK_POOLS, PARK_TREES } from './westParkPlan.ts';

const [OX, OZ] = URBAN_FILL.origin, [UX, UZ] = URBAN_FILL.axis, [PU, PV] = URBAN_FILL.pitch, HALF_STREET = URBAN_FILL.street / 2;
/** Plan radius of a bay's foot (the hybrid column and its 60 % pavilion). */
const BAY_FOOT = 16;
const local = (x: number, z: number) => ({ a: (x - OX) * UX + (z - OZ) * UZ, b: -(x - OX) * UZ + (z - OZ) * UX });

type Forecourt = { a: number; b: number; i0: number; i1: number; j0: number; j1: number;
  /** Inner rect (the outer street's inner kerb) in grid metres. */ a0: number; a1: number; b0: number; b1: number;
  /** Corner block centres (a skyway landing pad stands on one). */ corners: (readonly [number, number])[] };

export const westForecourts: Forecourt[] = automationBays().bays.filter(b => inWestPilot(b.x, b.z)).map(bay => {
  const { a, b } = local(bay.x, bay.z);
  const i0 = Math.floor((a - BAY_FOOT) / PU), i1 = Math.floor((a + BAY_FOOT) / PU), j0 = Math.floor((b - BAY_FOOT) / PV), j1 = Math.floor((b + BAY_FOOT) / PV);
  const corners: (readonly [number, number])[] = [i0, i1].flatMap(i => [j0, j1].map(j => [(i + .5) * PU, (j + .5) * PV] as const));
  return { a, b, i0, i1, j0, j1, a0: i0 * PU + HALF_STREET, a1: (i1 + 1) * PU - HALF_STREET, b0: j0 * PV + HALF_STREET, b1: (j1 + 1) * PV - HALF_STREET, corners };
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

/** The traced plan's blocks (grid i, j): the two rows inland of the forecourts, from the middle bay's west block to the front bay's east one.
 * They take no block use. */
export const inGardenCell = (i: number, j: number) => !inForecourtCell(i, j) && (j === -8 || j === -7) && i >= -14 && i <= -11;
/** The round fountain plaza (grid metres), on the street between the front bay's two inland blocks; the streets under it close. */
const PLAZA = { a: -473.3, b: -280, r: 22.5 } as const;
/** Whether world (x, z) is in the park (forecourts, plan blocks, plaza), `margin` m out, for keeping other planting off. */
export function inGardenArea(x: number, z: number, margin = 0) {
  if (inForecourt(x, z, margin)) return true;
  const { a, b } = local(x, z);
  if (Math.hypot(a - PLAZA.a, b - PLAZA.b) < PLAZA.r + margin) return true;
  return b > -8 * PV + HALF_STREET - margin && b < -6 * PV - HALF_STREET + margin && a > -14 * PU + HALF_STREET - margin && a < -10 * PU - HALF_STREET + margin;
}
type Painter = { circle(c: 'noStreet', x: number, z: number, r: number): void };
/** The park's ground: the street under the plaza closes (the lawns are raised beds, `buildForecourtGardens`). */
export function paintBayPark(g: Painter) { const c = fillWorld(PLAZA.a, PLAZA.b); g.circle('noStreet', c.x, c.z, PLAZA.r); }
/** Even-odd point test against rings. */
const inRings = (a: number, b: number, rings: readonly (readonly (readonly [number, number])[])[]) => rings.reduce((inside, r) => {
  let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ai, bi] = r[i], [aj, bj] = r[j]; if ((bi > b) !== (bj > b) && a < (aj - ai) * (b - bi) / (bj - bi) + ai) c = !c; }
  return c ? !inside : inside; }, false);
/** The lawn beds' raised top (metres above the paving). */
const BED = .32;
/** Whether grid point (a, b) is on a lawn bed. */
const onBed = (a: number, b: number) => PARK_BEDS.some(r => inRings(a, b, [r]));

type TreeInstance = { position: number[]; scale: number; type: string };
const rand = (k: number) => { const v = Math.sin(k * 91.17 + 7.31) * 43758.5453; return v - Math.floor(v); };
const water = paint('#7fb6cc', .12, .2), rim = paint('#ecebe5', .6);
const mesh = (g: T.Object3D, geo: T.BufferGeometry, mat: T.Material, py: number) => { const m = new T.Mesh(geo, mat); m.position.y = py; m.castShadow = m.receiveShadow = true; g.add(m); return m; };

/** A round basin (radius r) with, if `tiers`, a pedestal and a raised bowl; built at the group origin. */
function fountain(g: T.Group, r: number, tiers: boolean) {
  mesh(g, new T.CylinderGeometry(r, r + .2, .55, 40), rim, .275);
  mesh(g, new T.CylinderGeometry(r - .45, r - .45, .06, 40), water, .57);
  if (!tiers) return;
  mesh(g, new T.CylinderGeometry(.55, .75, 1.6, 16), rim, 1.3);
  mesh(g, new T.CylinderGeometry(1.9, .5, .4, 24), rim, 2.2);
  mesh(g, new T.CylinderGeometry(1.7, 1.7, .05, 24), water, 2.42);
  mesh(g, new T.CylinderGeometry(.18, .25, 1, 10), trim, 2.9);
}
/** Extrudes a plan shape (points in the group's x, z plane) `depth` high. */
const slab = (sh: T.Shape, depth: number) => { const geo = new T.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 24 }); geo.rotateX(Math.PI / 2); geo.translate(0, depth, 0); return geo; };
/** A pool on an arc of a ring between radii r0 and r1, from angle t0 to t1 (radians from the group's x towards its z): kerb and water. */
function arcPool(g: T.Group, r0: number, r1: number, t0: number, t1: number) {
  const shape = (p: number) => { const sh = new T.Shape(); sh.absarc(0, 0, r1 - p, t0 + p / r1, t1 - p / r1, false); sh.absarc(0, 0, r0 + p, t1 - p / r0, t0 + p / r0, true); return sh; };
  mesh(g, slab(shape(0), .5), rim, 0); mesh(g, slab(shape(.35), .06), water, .5);
}
/** A traced pool (points in grid metres relative to `c`): its outline grown .45 m for the kerb, the water inside. */
function tracedPool(g: T.Group, pts: readonly (readonly [number, number])[], c: readonly [number, number]) {
  const shape = (grow: number) => { const r = pts.map(([a, b]) => Math.hypot(a - c[0], b - c[1])), m = r.reduce((s, v) => s + v, 0) / r.length;
    return new T.Shape(pts.map(([a, b]) => new T.Vector2((a - c[0]) * (1 + grow / m), (b - c[1]) * (1 + grow / m)))); };
  mesh(g, slab(shape(.45), .5), rim, 0); mesh(g, slab(shape(0), .06), water, .5);
}
/** Benches on a ring of radius r whose seats face its centre (`out`: face away). */
function benchRing(g: T.Group, r: number, n: number, out = false, from = 0) {
  for (let k = 0; k < n; k++) { const t = from + k / n * Math.PI * 2 + Math.PI / n, f = out ? 1 : -1;
    g.add(placeObject('bench', Math.cos(t) * r, 0, Math.sin(t) * r, Math.atan2(f * Math.cos(t), f * Math.sin(t)), k, { label: '' })); }
}

/** The park's pools, fountains, benches and planters, and its trees (for `plantCanopy`, Blender axes). `pad(x, z)`: the top of a low paved
 * pad (a skyway landing) standing there, or null. */
export function buildForecourtGardens(openGround: (x: number, z: number) => number | null, pad: (x: number, z: number) => number | null = () => null) {
  const root = new T.Group(), trees: TreeInstance[] = []; root.name = 'west-bay-park';
  const yaw = Math.atan2(-UZ, UX);
  /** A group at grid point (a, b) whose x runs along the grid and z across it, at ground level there. */
  const group = (a: number, b: number, name: string, y?: number | null) => { const c = fillWorld(a, b), g = new T.Group(); g.position.set(c.x, y ?? openGround(c.x, c.z) ?? 0, c.z);
    g.rotation.y = yaw; g.name = name; root.add(g); return g; };
  PARK_TREES.forEach(([a, b], k) => { const { x, z } = fillWorld(a, b), y = openGround(x, z); if (y === null) return;
    trees.push({ position: [x, -z, y + (onBed(a, b) ? BED : 0)], scale: .5 + rand(k + 3) * .3, type: rand(k + 4) < .12 ? 'cherry' : 'broadleaf' }); });
  // The lawn beds, as the target draws them: turf raised BED m inside a white kerb. One mesh for the turf, one for the kerbs, laid in a
  // group at the grid origin (x along the grid, z across it) at the plaza's ground level (the park is flat).
  const beds = group(0, 0, 'park-beds', openGround(fillWorld(PLAZA.a, PLAZA.b).x, fillWorld(PLAZA.a, PLAZA.b).z) ?? 0);
  const turf = mergeGeometries(PARK_BEDS.map(r => slab(new T.Shape(r.map(([a, b]) => new T.Vector2(a, b))), BED)));
  const uv = turf.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 32, uv.getY(i) / 32);
  mesh(beds, turf, cityLawn, 0);
  const kerbs: T.BufferGeometry[] = [];
  for (const r of PARK_BEDS) r.forEach(([a0, b0], i) => { const [a1, b1] = r[(i + 1) % r.length], len = Math.hypot(a1 - a0, b1 - b0); if (len < .05) return;
    const k = new T.BoxGeometry(len + .3, BED + .1, .3); k.rotateY(-Math.atan2(b1 - b0, a1 - a0)); k.translate((a0 + a1) / 2, (BED + .1) / 2, (b0 + b1) / 2); kerbs.push(k.toNonIndexed()); });
  mesh(beds, mergeGeometries(kerbs), rim, 0);
  // The plaza: a tiered fountain inside a paved circle with benches, four arc pools on the diagonals, benches facing out on the ring.
  const plaza = group(PLAZA.a, PLAZA.b, 'park-plaza');
  fountain(plaza, 4.6, true); benchRing(plaza, 7.2, 8);
  for (let q = 0; q < 4; q++) arcPool(plaza, 13.8, 17, (q + .5) * Math.PI / 2 - .3, (q + .5) * Math.PI / 2 + .3);
  benchRing(plaza, 19.6, 8, true, Math.PI / 8);
  // The parterre blocks' fountains, the fan garden's two small basins between the front bays, the traced pools.
  for (const [a, b, r, tiers] of PARK_FOUNTAINS) { const g = group(a, b, 'park-fountain'); fountain(g, r, tiers); if (r > 3) benchRing(g, r + 2.6, 4); }
  for (const pts of PARK_POOLS) { const c = pts.reduce((s, [a, b]) => [s[0] + a / pts.length, s[1] + b / pts.length] as [number, number], [0, 0] as [number, number]);
    tracedPool(group(c[0], c[1], 'park-pool'), pts, c); }
  // A skyway landing pad on a forecourt corner takes planters with trees, a small basin and benches.
  westForecourts.forEach((f, n) => {
    for (const [ca, cb] of f.corners) {
      const c = fillWorld(ca, cb), top = pad(c.x, c.z);
      if (top === null || westForecourts.slice(0, n).some(e => e.corners.some(([p, q]) => p === ca && q === cb))) continue;
      const g = group(ca, cb, 'forecourt-pad-garden', top);
      // Four 12 × 3 m seat beds in a pinwheel round a small basin, two trees in each, benches facing the basin.
      for (let k = 0; k < 4; k++) {
        const t = k * Math.PI / 2, ox = Math.cos(t) * 8 - Math.sin(t) * 3, oz = Math.sin(t) * 8 + Math.cos(t) * 3;
        g.add(placeObject('seat-bed', ox, 0, oz, -t + Math.PI / 2, k, { label: '' }));
        for (const d of [-3.5, 3.5]) { const w = new T.Vector3(ox - Math.sin(t) * d, 0, oz + Math.cos(t) * d).applyAxisAngle(new T.Vector3(0, 1, 0), yaw);
          trees.push({ position: [c.x + w.x, -(c.z + w.z), top + .55], scale: .5 + rand(n * 31 + k) * .3, type: 'broadleaf' }); }
      }
      fountain(group(ca, cb, 'forecourt-pad-basin', top), 3.2, false);
      benchRing(g, 5, 4);
    }
  });
  return { root, trees };
}
