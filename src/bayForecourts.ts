// West pilot bay park (rex 2026-12-09, road audit R2–R6, Gemini target road-fix-a/gen/towers-1.jpg).
// The frozen automation bays west of the pilot line stand across the block streets (bay 5 on a junction), as they always did. Rather than
// move them (their spots were searched against the real meshes), the blocks each one touches merge into one forecourt: the streets inside
// it close and its blocks take no block use. R6 (rex: the target mixes the blocks, which reads truer than one design per cell): the
// forecourts and the spare blocks inland of them merge into one park whose streets close too; its walks ignore the grid: a meandering spine,
// a walk linking the bays, a round fountain plaza on a former junction, curving walks out to the streets round the park, lily pools.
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
/** Paved apron round the bay, edge walk width along the streets round the park (metres). */
const APRON = 12, EDGE = 2; // the bay's own built apron (groundMask BUILT_APRON) paves the rest of its foot
const local = (x: number, z: number) => ({ a: (x - OX) * UX + (z - OZ) * UZ, b: -(x - OX) * UZ + (z - OZ) * UX });

type Forecourt = { a: number; b: number; i0: number; i1: number; j0: number; j1: number;
  /** Inner rect (the outer street's inner kerb) in grid metres. */ a0: number; a1: number; b0: number; b1: number;
  /** Corner block centres (a skyway landing pad stands on one). */ corners: (readonly [number, number])[] };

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

/** Candidate park blocks: the two rows inland of the forecourts (higher grid j, away from the promenade) and the blocks either side; the
 * spare ones join the park (pod parks and yards before). */
export const inGardenCell = (i: number, j: number) => !inForecourtCell(i, j) && westForecourts.some(f => j >= f.j0 && j <= f.j1 + 2 && i >= f.i0 - 1 && i <= f.i1 + 1);
/** The park's blocks: the forecourt blocks and, set by `buildForecourtGardens` before the ground mask is painted, the spare candidates. */
const parkCells = new Set<string>(westForecourts.flatMap(f => Array.from({ length: (f.i1 - f.i0 + 1) * (f.j1 - f.j0 + 1) }, (_, k) => `${f.i0 + k % (f.i1 - f.i0 + 1)},${f.j0 + Math.floor(k / (f.i1 - f.i0 + 1))}`)));
let box = { a0: Infinity, a1: -Infinity, b0: Infinity, b1: -Infinity };
const boxCells = () => { box = { a0: Infinity, a1: -Infinity, b0: Infinity, b1: -Infinity };
  for (const c of parkCells) { const [i, j] = c.split(',').map(Number); box = { a0: Math.min(box.a0, i * PU), a1: Math.max(box.a1, (i + 1) * PU), b0: Math.min(box.b0, j * PV), b1: Math.max(box.b1, (j + 1) * PV) }; } };
boxCells();
/** Whether grid point (a, b) is in the park: its block is a park block, and a street it stands on has park blocks on both sides. */
function inParkAB(a: number, b: number) {
  if (a < box.a0 - HALF_STREET || a > box.a1 + HALF_STREET || b < box.b0 - HALF_STREET || b > box.b1 + HALF_STREET) return false;
  const i = Math.floor(a / PU), j = Math.floor(b / PV), da = a - i * PU, db = b - j * PV;
  const is = da < HALF_STREET ? [i - 1, i] : da > PU - HALF_STREET ? [i, i + 1] : [i], js = db < HALF_STREET ? [j - 1, j] : db > PV - HALF_STREET ? [j, j + 1] : [j];
  return is.every(p => js.every(q => parkCells.has(`${p},${q}`)));
}
/** Whether world (x, z) is in the park (or a candidate block) or within `margin` m of it, for keeping other planting off. */
export function inGardenArea(x: number, z: number, margin = 0) {
  const { a, b } = local(x, z);
  // Candidate blocks count too: the landscape groves are planted before the park knows which candidates are spare.
  const near = (p: number, q: number) => { const i = Math.floor(p / PU), j = Math.floor(q / PV); return inParkAB(p, q) || inGardenCell(i, j) || inForecourtCell(i, j); };
  return near(a, b) || margin > 0 && [[margin, 0], [-margin, 0], [0, margin], [0, -margin]].some(([p, q]) => near(a + p, b + q));
}
/** Park ground for the ground mask: its streets close. */
export function inPark(x: number, z: number) { const { a, b } = local(x, z); return inParkAB(a, b); }

// ponytail: the plaza and walk lines are authored in grid metres for these three frozen bays (west pilot); the rest of the district needs
// its own layout when the park idea spreads.
/** The round fountain plaza two blocks inland of the front bay (the first), on the street between them, where the Gemini target puts it (left of
 * the front tower from the hero camera): paved to R_PLAZA, a lawn ring with trees to R_LAWN cut by
 * four walks, a paved ring with arc pools to R_RING. */
const PLAZA_AB = westForecourts[0] ? [(westForecourts[0].i1 + .5) * PU, (westForecourts[0].j1 + 2) * PV - 2] as const : [NaN, NaN] as const;
const R_PLAZA = 8, R_LAWN = 12, R_RING = 16.5;
/** A square on the spine between the west bays and the plaza: paved 15 m half-size, turned 12° off the grid, a long pool across its middle. */
const SQUARE_AB = [-566, -311] as const, SQUARE_HALF = 15, SQUARE_TURN = .21;
const inSquare = (a: number, b: number) => { const s = a - SQUARE_AB[0], t = b - SQUARE_AB[1], c = Math.cos(SQUARE_TURN), n = Math.sin(SQUARE_TURN);
  return Math.abs(s * c + t * n) < SQUARE_HALF && Math.abs(-s * n + t * c) < SQUARE_HALF; };
/** Walk lines (grid metres) and their widths: the spine, the walk linking the bays, the bays' walks to the spine and the plaza, walks out to
 * the streets on the north, south and east sides. */
const WALKS: { w: number; p: [number, number][] }[] = [
  { w: 5, p: [[-664, -300], [-625, -291], [-585, -303], [-545, -318], [-505, -312], [-478, -293]] },
  { w: 5, p: [[-450, -294], [-451, -322], [-430, -345], [-392, -360]] },
  { w: 4, p: [[-664, -372], [-640, -366], [-614, -355], [-578, -367], [-541, -360], [-505, -369], [-469, -351]] },
  { w: 3.4, p: [[-614, -343], [-609, -322], [-598, -300]] },
  { w: 3.4, p: [[-541, -348], [-520, -330], [-505, -312]] },
  { w: 3.4, p: [[-470, -339], [-467, -318], [-463, -299]] },
  { w: 3.4, p: [[-585, -303], [-576, -282], [-583, -261], [-571, -236]] },
  { w: 3.4, p: [[-462, -266], [-468, -251], [-460, -236]] },
  { w: 3, p: [[-476, -272], [-505, -266], [-540, -263], [-580, -258]] },
  { w: 3.4, p: [[-580, -404], [-579, -385], [-578, -367]] },
  { w: 3.4, p: [[-505, -404], [-503, -386], [-505, -369]] },
];
const walkSamples = WALKS.flatMap(({ w, p }) => new T.SplineCurve(p.map(([a, b]) => new T.Vector2(a, b))).getSpacedPoints(Math.ceil(p.length * 30)).map(v => ({ a: v.x, b: v.y, w })));
const sampleGrid = new Map<string, typeof walkSamples>();
for (const s of walkSamples) { const k = `${Math.floor(s.a / 6)},${Math.floor(s.b / 6)}`; (sampleGrid.get(k) ?? sampleGrid.set(k, []).get(k)!).push(s); }
/** Distance in half-widths from (a, b) to the nearest walk line (< 1 on the walk). */
function walkReach(a: number, b: number) {
  let best = Infinity; const ka = Math.floor(a / 6), kb = Math.floor(b / 6);
  for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) for (const s of sampleGrid.get(`${ka + p},${kb + q}`) ?? []) best = Math.min(best, Math.hypot(a - s.a, b - s.b) / (s.w / 2));
  return best;
}
/** Paved ground of the park at grid point (a, b): the edge along the streets round it, the bays' aprons, the plaza and the walk lines. */
function parkWalk(a: number, b: number) {
  if (!inParkAB(a + EDGE, b) || !inParkAB(a - EDGE, b) || !inParkAB(a, b + EDGE) || !inParkAB(a, b - EDGE)) return true;
  if (westForecourts.some(f => Math.hypot(a - f.a, b - f.b) < APRON)) return true;
  const s = a - PLAZA_AB[0], t = b - PLAZA_AB[1], r = Math.hypot(s, t);
  if (r < R_PLAZA || (r > R_LAWN && r < R_RING) || (r <= R_LAWN && (Math.abs(s) < 1.5 || Math.abs(t) < 1.5)) || inSquare(a, b)) return true;
  return walkReach(a, b) < 1;
}
/** Lawn beds: in the park and off its paving (the ground mask paints them green). */
export function forecourtBed(x: number, z: number) {
  const { a, b } = local(x, z);
  return inParkAB(a, b) && !parkWalk(a, b);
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

/** The plaza, pools, benches, lamps and planters of the park, and its trees (for `plantCanopy`, Blender axes). `spare`: the spare candidate
 * blocks. `pad(x, z)`: the top of a low paved pad (a skyway landing) standing there, or null. */
export function buildForecourtGardens(openGround: (x: number, z: number) => number | null, spare: readonly { i: number; j: number; a: number; b: number }[] = [],
  pad: (x: number, z: number) => number | null = () => null) {
  const root = new T.Group(), trees: TreeInstance[] = [], planted: [number, number][] = []; root.name = 'west-bay-park';
  const yaw = Math.atan2(-UZ, UX);
  const tree = (a: number, b: number, k: number, y?: number | null) => { const { x, z } = fillWorld(a, b); y ??= openGround(x, z); if (y === null) return;
    planted.push([a, b]); trees.push({ position: [x, -z, y], scale: .5 + rand(k + 3) * .3, type: rand(k + 4) < .12 ? 'cherry' : 'broadleaf' }); };
  const group = (a: number, b: number, y: number, name: string) => { const c = fillWorld(a, b), g = new T.Group(); g.position.set(c.x, y, c.z); g.rotation.y = yaw; g.name = name; root.add(g); return g; };
  const ground = (a: number, b: number) => { const { x, z } = fillWorld(a, b); return openGround(x, z); };
  // A block a bay's foot reaches into (bay 5 stands on a junction) stays out: the raster cannot see the bays (instanced).
  const HU = PU / 2 - HALF_STREET, HV = PV / 2 - HALF_STREET;
  for (const blk of spare) if (inGardenCell(blk.i, blk.j) && !westForecourts.some(f => Math.abs(blk.a - f.a) < HU + BAY_FOOT && Math.abs(blk.b - f.b) < HV + BAY_FOOT)) parkCells.add(`${blk.i},${blk.j}`);
  boxCells();
  const bed = (a: number, b: number, clear: number) => inParkAB(a, b) && [[0, 0], [clear, 0], [-clear, 0], [0, clear], [0, -clear]].every(([p, q]) => !parkWalk(a + p, b + q));

  // The plaza: a tiered fountain with benches round it, a ring of trees in the lawn ring, four arc pools on the paved ring and benches facing out.
  // The plaza sits on a former junction, whose raster cell is not open landscape: ground level there.
  const py = ground(PLAZA_AB[0], PLAZA_AB[1]) ?? 0;
  if (!isNaN(PLAZA_AB[0])) {
    const h = group(PLAZA_AB[0], PLAZA_AB[1], py, 'park-plaza');
    fountain(h, 4.2, true); benchRing(h, 6.2, 8);
    for (let q = 0; q < 4; q++) arcPool(h, 13.2, 15.3, q * Math.PI / 2 + .17, (q + 1) * Math.PI / 2 - .17);
    for (let q = 0; q < 4; q++) { const t = (q + .5) * Math.PI / 2; for (const d of [-.3, .3]) { const u = t + d;
      h.add(placeObject('bench', Math.cos(u) * 16, 0, Math.sin(u) * 16, Math.atan2(Math.cos(u), Math.sin(u)), q, { label: '' })); } }
    for (let k = 0; k < 12; k++) { const t = (k + .5) / 12 * Math.PI * 2; tree(PLAZA_AB[0] + Math.cos(t) * 10, PLAZA_AB[1] + Math.sin(t) * 10, 7000 + k); }
  }
  // The square: a long pool with a kerb across its middle, benches along both sides, four trees in planters at the corners.
  {
    const y = ground(SQUARE_AB[0], SQUARE_AB[1]) ?? 0, h = group(SQUARE_AB[0], SQUARE_AB[1], y, 'park-square'); h.rotation.y = yaw - SQUARE_TURN;
    const add = (geo: T.BufferGeometry, mat: T.Material, py: number) => { const m = new T.Mesh(geo, mat); m.position.y = py; m.castShadow = m.receiveShadow = true; h.add(m); };
    add(new T.BoxGeometry(20, .5, 4.4), rim, .25); add(new T.BoxGeometry(19.2, .06, 3.6), water, .53);
    for (let k = -2; k <= 2; k++) for (const side of [-1, 1]) h.add(placeObject('bench', k * 4.2, 0, side * 4.2, side > 0 ? Math.PI : 0, k, { label: '' }));
    for (const [p, q] of [[-11, -11], [11, -11], [-11, 11], [11, 11]]) { h.add(placeObject('planter', p, 0, q, 0, 0, { label: '' }));
      const w = new T.Vector3(p, 0, q).applyAxisAngle(new T.Vector3(0, 1, 0), yaw - SQUARE_TURN), c = fillWorld(SQUARE_AB[0], SQUARE_AB[1]), l = local(c.x + w.x, c.z + w.z); tree(l.a, l.b, 7600 + p + q * 3, y + .5); }
  }
  // Lily pools in the beds, where a 3.4 m basin and a 1.5 m lawn round it fit; two benches face each.
  const pools: [number, number][] = [];
  for (const [a, b] of [[-560, -337], [-631, -326], [-522, -247], [-420, -381], [-612, -262]] as const) {
    if (!Array.from({ length: 12 }, (_, k) => [a + Math.cos(k * Math.PI / 6) * 4.9, b + Math.sin(k * Math.PI / 6) * 4.9]).every(([p, q]) => bed(p, q, 0)) || promenadeDistance(a, b) < 10) continue;
    const y = ground(a, b); if (y === null) continue;
    const h = group(a, b, y, 'park-lily-pool'); fountain(h, 3.4, false); pools.push([a, b]);
    for (const t of [Math.PI / 2, -Math.PI / 2]) h.add(placeObject('bench', Math.cos(t) * 4.6, 0, Math.sin(t) * 4.6, Math.atan2(-Math.cos(t), -Math.sin(t)), 0, { label: '' }));
  }
  // Benches, lamps and an avenue of trees along the spine and the bay walk.
  WALKS.slice(0, 3).forEach(({ w, p }, n) => {
    const curve = new T.SplineCurve(p.map(([a, b]) => new T.Vector2(a, b))), len = curve.getLength();
    for (let d = 5; d < len - 3; d += 9) {
      const u = d / len, at = curve.getPointAt(u), tan = curve.getTangentAt(u), na = -tan.y, nb = tan.x, k = 8000 + n * 400 + Math.round(d);
      for (const side of [-1, 1]) { const a = at.x + na * side * (w / 2 + 1.9), b = at.y + nb * side * (w / 2 + 1.9); if (bed(a, b, 1.2) && promenadeDistance(a, b) > 9) tree(a, b, k + side); }
      if (Math.round(d / 9) % 2) { const side = Math.round(d / 18) % 2 ? 1 : -1, a = at.x + na * side * (w / 2 + .6), b = at.y + nb * side * (w / 2 + .6), y = ground(a, b);
        if (y !== null && inParkAB(a, b)) { const c = fillWorld(a, b); root.add(placeObject('bench', c.x, y, c.z, yaw - Math.atan2(nb * -side, na * -side) + Math.PI / 2, 0, { label: '' })); } }
      else { const a = at.x - na * (w / 2 + .5), b = at.y - nb * (w / 2 + .5), y = ground(a, b);
        if (y !== null && inParkAB(a, b)) { const c = fillWorld(a, b); root.add(placeObject('slim-lamp', c.x, y, c.z, 0, 0, { label: '' })); } }
    }
  });
  // Trees: a loose grid over the beds, off the walks, the bays, the pools, the promenade and the trees already placed.
  for (let a = box.a0 + 3; a < box.a1 - 2; a += 6.5) for (let b = box.b0 + 3; b < box.b1 - 2; b += 6.5) {
    const k = Math.round(a * 3 + b * 7), ja = a + (rand(k) - .5) * 3, jb = b + (rand(k + 1) - .5) * 3;
    if (rand(k + 2) < .4 || !bed(ja, jb, 1.8) || Math.hypot(ja - PLAZA_AB[0], jb - PLAZA_AB[1]) < R_RING + 2 || westForecourts.some(f => Math.hypot(ja - f.a, jb - f.b) < BAY_FOOT + 3) ||
      pools.some(([p, q]) => Math.hypot(ja - p, jb - q) < 6) || planted.some(([p, q]) => Math.hypot(ja - p, jb - q) < 5.5) || promenadeDistance(ja, jb) < 9) continue;
    tree(ja, jb, k);
  }
  // A skyway landing pad on a forecourt corner takes planters with trees, a small basin and benches.
  westForecourts.forEach((f, n) => {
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
  });
  return { root, trees };
}
