// Surroundings of the Q02-C fusion pulse plant (owner 2026-12-04), built in the model's local frame (three.js x along the tube, +z its
// land face, turned north to the city by FUSION_PLANT.yaw) and hung under the model's root, so they show and fade with it. Function and
// place first (artifacts/surroundings-calibration/principles.md): an energy plant (S4: a hard stone edge, an entry straight to the
// service route, few lamps, one sign, one clipped row of trees; people only pass). rex 2026-12-04: an industrial yard, not a park to rest
// in; residents see the light in the tube from beyond the fence (option 「夜、フェンス越しに管を走る光を眺める」).
//   Deck   one level stone yard carries the halls and legs and widens north into a service apron (the lawn rises 1.3 m to the east, so
//          the yard is flush with it at the east hall and stands as a kerbed terrace at the west); a marked service lane runs between
//          the paired legs under the whole tube, and the flash column lands on an equipment plinth (model (0, 6)).
//   Apron  a transformer yard by each hall where its conduits come down, van bays and a gatehouse at the one gate in the north fence.
//   Edge   a see-through security fence round the whole yard; outside it one clipped row, then the park's tree islands as before. The
//          gate's ramp comes down onto a front walk that joins the block walks (`frontWalk`).
import * as T from 'three';
import { bake, box } from './cityRig.ts';
import { FINISHES, placeObject, placePeople, plantTrees, type Lot, type Person, type Tree } from './lotSurroundings.ts';
import { FUSION_PLANT } from './layout.ts';
import { drapedPolygon, skirt, type P2 } from './drapedGround.ts';
import { groundKit, layer } from './groundKit.ts';
import { PAVING, paveMaterial } from './groundMask.ts';
import { movePoint } from './lotPlacement.ts';
import { cityLawn } from './siteSurrounds.ts';

const PI = Math.PI;
// Ground (cm) on the authored grid x −195..−25 by z 325..435 every 5 m, sampled once from the terrain meshes where that grid stands
// after the 2027→2127 pivot move (src/lotPlacement.ts q02c, 2026-12-05): the new shore site is nearly flat, −0.35…+0.19 m, so the
// yard (top 0.95 m) stands as a kerbed terrace all round. Regenerate if the terrain round the plant changes.
const GROUND: readonly (readonly number[])[] = [
  [18, 18, 17, 16, 16, 15, 14, 14, 14, 14, 13, 13, 12, 11, 10, 9, 9, 9, 9, 8, 8, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6, 7, 7, 7],
  [15, 15, 15, 14, 14, 13, 13, 12, 13, 13, 12, 12, 11, 11, 10, 9, 9, 9, 8, 8, 8, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6, 6, 7, 7],
  [12, 12, 12, 12, 12, 11, 11, 11, 11, 11, 11, 11, 11, 10, 10, 9, 9, 9, 8, 8, 8, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6, 6, 6, 7],
  [10, 10, 10, 11, 10, 10, 10, 10, 11, 12, 12, 11, 11, 10, 10, 10, 10, 9, 9, 8, 8, 7, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6, 6, 7],
  [8, 9, 9, 9, 9, 9, 8, 9, 11, 12, 12, 12, 11, 10, 10, 10, 10, 10, 9, 9, 8, 8, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6, 6, 7],
  [4, 6, 7, 7, 7, 8, 7, 8, 10, 12, 12, 12, 11, 11, 10, 10, 10, 10, 10, 9, 9, 8, 8, 7, 7, 7, 7, 7, 7, 7, 6, 6, 6, 6, 7],
  [1, 3, 4, 5, 6, 6, 6, 7, 9, 11, 12, 13, 12, 11, 10, 10, 10, 10, 10, 10, 9, 9, 8, 8, 8, 7, 7, 7, 7, 7, 6, 6, 7, 7, 7],
  [-2, 0, 2, 4, 5, 6, 6, 7, 8, 10, 12, 13, 12, 12, 11, 10, 10, 10, 10, 10, 9, 9, 8, 8, 8, 8, 8, 7, 7, 7, 6, 7, 7, 7, 7],
  [-4, -2, 0, 2, 4, 6, 6, 7, 8, 10, 12, 12, 12, 12, 11, 11, 10, 10, 10, 10, 9, 9, 8, 8, 8, 8, 8, 7, 7, 7, 6, 7, 7, 7, 7],
  [-6, -4, -2, 0, 2, 4, 6, 6, 8, 10, 11, 12, 12, 12, 12, 11, 11, 10, 10, 10, 9, 9, 8, 8, 8, 8, 8, 8, 7, 7, 6, 7, 7, 7, 8],
  [-9, -7, -5, -3, 0, 2, 4, 6, 8, 9, 11, 12, 12, 12, 12, 12, 11, 11, 10, 10, 9, 9, 8, 8, 8, 8, 8, 8, 8, 7, 7, 7, 7, 7, 8],
  [-10, -8, -7, -4, -2, 0, 3, 5, 7, 9, 10, 11, 12, 12, 12, 12, 11, 11, 10, 10, 10, 9, 9, 8, 8, 8, 8, 8, 8, 8, 7, 7, 7, 8, 8],
  [-13, -10, -8, -6, -4, -1, 1, 4, 6, 8, 9, 11, 12, 12, 12, 12, 11, 11, 10, 10, 10, 10, 9, 9, 8, 8, 8, 8, 8, 8, 8, 7, 8, 8, 8],
  [-16, -13, -10, -8, -5, -3, 0, 2, 4, 7, 8, 10, 11, 12, 13, 12, 12, 11, 10, 10, 10, 10, 10, 9, 9, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8],
  [-19, -16, -12, -10, -7, -5, -2, 0, 3, 5, 7, 9, 10, 11, 12, 12, 12, 11, 10, 10, 10, 10, 10, 10, 9, 9, 9, 8, 8, 8, 8, 8, 8, 8, 9],
  [-22, -19, -16, -12, -8, -6, -3, -1, 1, 4, 6, 8, 10, 11, 12, 13, 12, 12, 11, 10, 10, 10, 10, 10, 10, 10, 9, 9, 8, 8, 8, 9, 9, 9, 9],
  [-26, -23, -19, -15, -11, -7, -5, -2, 0, 2, 5, 7, 9, 11, 12, 12, 12, 12, 11, 11, 10, 10, 10, 10, 10, 10, 10, 9, 9, 9, 8, 9, 9, 10, 10],
  [-28, -26, -23, -19, -14, -9, -6, -4, -1, 1, 3, 6, 8, 10, 12, 12, 12, 12, 12, 11, 11, 10, 10, 10, 10, 11, 10, 10, 10, 9, 9, 9, 10, 10, 10],
  [-31, -28, -26, -22, -18, -13, -8, -5, -3, 0, 2, 4, 6, 8, 11, 12, 12, 12, 12, 12, 11, 11, 10, 10, 10, 11, 11, 11, 10, 10, 9, 9, 10, 10, 11],
  [-34, -31, -28, -25, -20, -15, -10, -6, -4, -2, 1, 4, 6, 8, 10, 12, 12, 12, 12, 12, 12, 12, 11, 10, 11, 11, 11, 11, 11, 10, 10, 10, 10, 11, 11],
  [-35, -34, -31, -27, -22, -18, -13, -9, -5, -3, 0, 2, 5, 8, 10, 11, 11, 12, 12, 12, 13, 12, 12, 11, 11, 11, 12, 12, 11, 11, 10, 10, 11, 11, 12],
  [-35, -35, -34, -30, -25, -20, -15, -11, -8, -4, -2, 1, 4, 7, 10, 11, 11, 11, 12, 12, 12, 13, 12, 12, 12, 12, 12, 12, 12, 11, 11, 11, 11, 12, 12],
  [-35, -35, -35, -32, -27, -22, -18, -14, -10, -7, -3, 0, 3, 6, 9, 10, 11, 11, 11, 12, 12, 12, 13, 13, 13, 13, 12, 12, 12, 12, 12, 12, 12, 12, 13],
];
const worldGround = (x: number, z: number) => {
  const u = Math.min(33.999, Math.max(0, (x + 195) / 5)), v = Math.min(21.999, Math.max(0, (z - 325) / 5)), i = Math.floor(u), j = Math.floor(v);
  const a = u - i, b = v - j, g = GROUND;
  return ((g[j][i] * (1 - a) + g[j][i + 1] * a) * (1 - b) + (g[j + 1][i] * (1 - a) + g[j + 1][i + 1] * a) * b) / 100;
};
/** Ground height in the model's frame at model (x, z). */
export const fusionGround = (x: number, z: number) => worldGround(FUSION_PLANT.x - x, FUSION_PLANT.z - z) - FUSION_PLANT.y;

const DECK = { x: 82, s: -15, n: 28, depth: 1.8 } as const;  // half length, south and north edges, kerb depth below the yard top (model y 0)
const FENCE = { x: DECK.x + .6, s: DECK.s - .6, n: DECK.n + .6, gate: 5 } as const;  // fence line and the gate's half width
const LANE = 3.3;                                     // half width of the service lane between the paired legs (feet at |z| 3.5…6.9)
const PAD = { x: 0, z: 6, r: 3.6 } as const;          // the flash column lands at (0, 6)

const lot: Lot = { label: '核融合の発電所' };
const deckStone = new T.MeshStandardMaterial({ color: '#c3c6c3', roughness: .7, name: 'fusion-deck' });
const kerb = new T.MeshStandardMaterial({ color: '#eeece6', roughness: .55, name: 'fusion-kerb' });
const laneTop = new T.MeshStandardMaterial({ color: '#a7acac', roughness: .8, name: 'fusion-lane' });
const gravel = new T.MeshStandardMaterial({ color: '#8f9594', roughness: .95, name: 'fusion-gravel' });
for (const m of [laneTop, gravel]) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; }

/** A flat rectangle lying 2 cm proud at `y`, centred on (x, z). */
function slab(root: T.Object3D, material: T.Material, w: number, d: number, x: number, z: number, y = 0) {
  const mesh = new T.Mesh(new T.PlaneGeometry(w, d).rotateX(-PI / 2), material);
  mesh.position.set(x, y + .02, z); mesh.receiveShadow = true; root.add(mesh);
}
/** The front walk (surroundings-27, 2026-12-09): the yard cut the block grid and its gate ramp stopped in the middle of the paving. Now a
 *  walk in the block walks' own stone runs along the land side, every walk that met the fence ends in it, and the ramp comes down onto it. */
const FRONT = { z: 40, x0: -86, x1: 84, ramp: 34.4 } as const;
const frontGround = (x: number, z: number) => Math.max(fusionGround(x, z), -1.1) + .03;
const walkStone = new T.MeshStandardMaterial({ roughness: .85, name: 'fusion-front-walk' }), footStone = new T.MeshStandardMaterial({ color: PAVING.footway, roughness: .85, name: 'fusion-footway' });
for (const [m, k] of [[walkStone, 2], [footStone, 1]] as const) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2 * k; }
{ const [x, z] = movePoint('q02c', FUSION_PLANT.x, FUSION_PLANT.z); paveMaterial(walkStone, 'fusion-front', [[x + FRONT.z, z, 0, 200]]); }
const TRENCH = { x: 14, w: .55 } as const;
const hatch = layer('#e0b53a', 6), cover = layer('#8b9396', 4, .5), coverJoint = layer('#596165', 5), cabinet = new T.MeshStandardMaterial({ color: '#dfe3e1', roughness: .5, name: 'fusion-cabinet' }), stripe = new T.MeshStandardMaterial({ color: '#e0b53a', roughness: .6, name: 'fusion-stripe' });
const joint = layer('#8f8c84', 3), crossing = layer('#a7acac', 4), yellow = layer('#e0b53a', 5), rampTop = new T.MeshStandardMaterial({ color: '#a7acac', roughness: .8, name: 'fusion-ramp' }), bollard = new T.MeshStandardMaterial({ color: '#4a5358', roughness: .5, name: 'fusion-bollard' });
function frontWalk() {
  const g = groundKit('fusion-front', (x, z) => frontGround(x, z) - .03), { kit } = g, half = PAVING.footHalf;
  const rect = (x0: number, x1: number, z0: number, z1: number): P2[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
  g.lay(rect(FRONT.x0, FRONT.x1, FRONT.z - half, FRONT.z + half), walkStone);
  g.lay(rect(FRONT.x0, FRONT.x1, FENCE.n - .2, FRONT.z - half), footStone);
  // Slab joints on the footway beside the fence, and low lights along it.
  const inner = FRONT.z - half, w = FENCE.gate - .4;
  for (let x = FRONT.x0 + 2; x < FRONT.x1; x += 2) if (Math.abs(x) > w + .3 && !(x > -80.2 && x < -15.8) && !(x > 28.8 && x < 80.2)) g.lay(rect(x - .035, x + .035, FENCE.n + .1, inner + 2.4), joint);
  for (const z of [inner - 3.6, inner - 1.6, inner + .4]) for (const [x0, x1] of [[-15.8, -w - .2], [w + .2, 28.8]] as const) g.lay(rect(x0, x1, z - .035, z + .035), joint);
  for (const x of [-72, -60, -48, -36, -24, -13, -7, 7, 19, 25, 36, 48, 60, 72]) { const b = g.at(x, inner + 1.9); box(b, [.16, .8, .16], [0, .4, 0], bollard, .03); box(b, [.18, .07, .18], [0, .68, 0], FINISHES.seamLight, .02); }
  // The yard's service lane goes on over the footway to the walk, with the same yellow edges.
  g.lay(rect(-w, w, FRONT.ramp - .05, inner + 2.66), crossing);
  for (const s of [-1, 1]) g.lay(rect(s * (w - .3) - .1, s * (w - .3) + .1, FRONT.ramp, inner + 2.66), yellow);
  // The front works: the vans' way is marked on over the walk as a hatched keep-clear box, a cable trench under striped covers crosses from the
  // yard to the street, and its cabinets stand against the fence.
  const out = FRONT.z + half - .3, from = inner + 2.66;
  for (const s of [-1, 1]) g.lay(rect(s * (w - .3) - .1, s * (w - .3) + .1, from, out), yellow);
  g.lay(rect(-w + .4, w - .4, out - .2, out), yellow);
  for (let d = from - 2 * w; d < out; d += 1.6) { // 45° hatching, clipped to the box
    const a0 = Math.max(-w + .4, from - d - w), a1 = Math.min(w - .4, out - .2 - d - w);
    if (a1 - a0 > .3) g.lay([[a0, d + w + a0], [a1, d + w + a1], [a1 - .16, d + w + a1 + .16], [a0 - .16, d + w + a0 + .16]], hatch);
  }
  const { x: tx, w: tw } = TRENCH;
  g.lay(rect(tx - tw, tx + tw, FENCE.n + .1, out), cover);
  for (let z = FENCE.n + .7; z < out; z += 1.2) g.lay(rect(tx - tw, tx + tw, z - .03, z + .03), coverJoint);
  for (const s of [-1, 1]) g.lay(rect(tx + s * (tw + .09) - .09, tx + s * (tw + .09) + .09, FENCE.n + .1, out), yellow);
  for (const [i, x] of [tx + 1.9, tx + 3.5, tx + 5.1].entries()) {
    const c = g.at(x, FENCE.n + 1.1), h = i === 1 ? 1.35 : 1.1;
    box(c, [1.4, .12, .9], [0, .06, 0], deckStone, .02); box(c, [1.3, h, .75], [0, .12 + h / 2, 0], cabinet, .04); box(c, [1.32, .14, .77], [0, h - .12, 0], stripe, .01);
    for (const q of [-.32, .32]) box(c, [.5, .5, .02], [q, .55, .385], bollard, .01);
  }
  // Kerbed lawn under the clipped row, open at the gate and where people look in.
  for (const [x0, x1] of [[-80, -16], [29, 80]] as const) {
    const bed = rect(x0, x1, FENCE.n + .9, FRONT.z - half - .9), top = (x: number, z: number) => frontGround(x, z) + .1;
    kit.add(new T.Mesh(drapedPolygon(bed, top, 0, 3), cityLawn));
    for (const r of [rect(x0 - .2, x1 + .2, bed[0][1] - .2, bed[0][1]), rect(x0 - .2, x1 + .2, bed[2][1], bed[2][1] + .2), rect(x0 - .2, x0, bed[0][1], bed[2][1]), rect(x1, x1 + .2, bed[0][1], bed[2][1])])
      kit.add(new T.Mesh(drapedPolygon(r, top, .03, 3), kerb), new T.Mesh(skirt(r, top, -1.4, true, .03), kerb));
  }
  // Gate ramp, 1:7 for vans, with closed sides.
  const ramp = rect(-w, w, DECK.n + .1, FRONT.ramp), slope = (x: number, z: number) => { const foot = frontGround(x, FRONT.ramp) + .01; return .02 + (foot - .02) * Math.min(1, Math.max(0, (z - DECK.n - .3) / (FRONT.ramp - DECK.n - .3))); };
  kit.add(new T.Mesh(drapedPolygon(ramp, slope, 0, 1), rampTop), new T.Mesh(skirt(ramp, slope, -1.4, true), deckStone));
  for (const s of [-1, 1]) { const r = rect(s * w - .15, s * w + .15, DECK.n + .3, FRONT.ramp); kit.add(new T.Mesh(drapedPolygon(r, slope, .12, 1), kerb), new T.Mesh(skirt(r, slope, -1.4, true, .12), kerb)); }
  return g.finish();
}
/** Fence bays from (x0, z0) to (x1, z1) on the yard (y 0), one 3 m bay at a time (bays stretch to fit the run). */
function fenceRun(objects: [string, number, number, number][], x0: number, z0: number, x1: number, z1: number) {
  const length = Math.hypot(x1 - x0, z1 - z0), n = Math.round(length / 3), yaw = -Math.atan2(z1 - z0, x1 - x0);
  for (let i = 0; i < n; i++) objects.push(['fence-bay', x0 + (x1 - x0) * (i + .5) / n, z0 + (z1 - z0) * (i + .5) / n, yaw]);
}

export function fusionSurroundings() {
  const root = new T.Group(), kit = new T.Group();
  root.name = 'fusion-surroundings';
  const midZ = (DECK.n + DECK.s) / 2, depthZ = DECK.n - DECK.s;
  // Yard: one stone slab to the plant's base (model y 0), its kerb running down into the lawn all round.
  box(kit, [2 * DECK.x, DECK.depth, depthZ], [0, -DECK.depth / 2, midZ], deckStone, .05);
  for (const z of [DECK.s, DECK.n]) box(kit, [2 * DECK.x + .5, .18, .5], [0, -.09, z], kerb, .03);
  for (const x of [-DECK.x, DECK.x]) box(kit, [.5, .18, depthZ + .5], [x, -.09, midZ], kerb, .03);
  // Service lane under the tube: darker surface, yellow edge lines, a dashed white centre line.
  slab(root, laneTop, 112, 2 * LANE, 0, 0);
  for (const z of [-LANE + .15, LANE - .15]) box(kit, [112, .03, .16], [0, .03, z], FINISHES.tactile, 0);
  for (let x = -52; x <= 52; x += 6) if (Math.abs(x - PAD.x) > PAD.r + 1) box(kit, [3, .03, .14], [x, .03, 0], FINISHES.seamLight, 0);
  // Equipment pad under the chamber where the flash column lands: a low plinth with a pale ring.
  box(kit, [2 * PAD.r, .25, 2 * PAD.r], [PAD.x, .125, PAD.z], kerb, .05);
  const ring = new T.Mesh(new T.RingGeometry(1.6, 2.1, 48).rotateX(-PI / 2), FINISHES.seamLight);
  ring.position.set(PAD.x, .27, PAD.z); root.add(ring);
  // Transformer yards by each hall, on gravel, fed by a covered cable trench from the hall's conduit corner.
  const objects: [string, number, number, number][] = [];
  for (const side of [-1, 1]) {
    const cx = side * 63;
    slab(root, gravel, 18, 8.4, cx, 22.2);
    box(kit, [1.4, .05, 8], [side * 70, .025, 14.8], FINISHES.stoneBand, 0);
    for (const dx of [-5.4, 0, 5.4]) objects.push(['transformer', cx + dx, 22.2, 0]);
    fenceRun(objects, cx - 9.3, 17.6, cx + 9.3, 17.6);
    fenceRun(objects, cx - 9.3, 17.6, cx - 9.3, 26.8);
    fenceRun(objects, cx + 9.3, 17.6, cx + 9.3, 26.8);
  }
  // Van bays along the apron's north side, west of the gate; two vans in them, one more by the east yard.
  for (let x = -40; x <= -16.9; x += 3.3) box(kit, [.12, .03, 5.6], [x, .03, 23.6], FINISHES.seamLight, 0);
  objects.push(['service-van', -34.9, 23.6, PI], ['service-van', -24.9, 23.6, PI], ['service-van', 44, 21.4, PI / 2]);
  // Perimeter fence with the one gate at the north centre; the gatehouse inside its east post, one sign outside.
  fenceRun(objects, -FENCE.x, FENCE.s, FENCE.x, FENCE.s);
  fenceRun(objects, -FENCE.x, FENCE.s, -FENCE.x, FENCE.n);
  fenceRun(objects, FENCE.x, FENCE.s, FENCE.x, FENCE.n);
  fenceRun(objects, -FENCE.x, FENCE.n, -FENCE.gate, FENCE.n);
  fenceRun(objects, FENCE.gate, FENCE.n, FENCE.x, FENCE.n);
  for (const x of [-FENCE.gate, FENCE.gate]) box(kit, [.3, 2.6, .3], [x, 1.3, FENCE.n], kerb, .04);
  objects.push(['gatehouse', FENCE.gate + 3, 25.6, 0], ['way-sign', -FENCE.gate - 1.6, FENCE.n + 2.4, PI]);
  // Yard lamps along the apron and at the gate, and a pair at the far south corners.
  for (const x of [-74, -46, -12, 12, 30, 74]) objects.push(['lamp', x, DECK.n - 1.2, PI / 2]);
  for (const x of [-76, 76]) objects.push(['lamp', x, DECK.s + 1.2, -PI / 2]);
  // One van waits at the top of the ramp to leave; the hatched box in front of it stays clear.
  objects.push(['service-van', -1.4, 24.6, PI]);
  objects.forEach(([name, x, z, yaw], k) => kit.add(placeObject(name, x, name === 'way-sign' ? fusionGround(x, z) + .05 : 0, z, yaw, k, lot)));
  root.add(...bake(kit));
  root.add(frontWalk());
  // One clipped row outside the north fence, clear of the gate.
  const trees: Tree[] = [];
  for (const x of [-68, -56, -44, -32, -20, 20, 32, 44, 56, 68]) {
    const z = FENCE.n + 2.9, lawn = x < -16 || x > 29;
    trees.push({ x, y: frontGround(x, z) + (lawn ? .08 : 0), z, h: 6.5, crown: 2, form: 'clipped' });
  }
  plantTrees(root, trees);
  // Only staff inside: two walking the lane, one at each yard, one at the gatehouse; one resident passing outside on the lane.
  const people: Person[] = [];
  for (const [x, z, yaw, walk] of [[-30, -1.6, PI / 2, true], [18, 1.4, -PI / 2, true], [-57, 19.6, 0, false], [60, 19.2, PI, true],
    [FENCE.gate + .8, 27.6, PI / 2, false]] as const) people.push({ x, y: 0, z, yaw, walk });
  // Two more of them outside: two of the crew talk beside the marked way.
  for (const [x, z, yaw] of [[-FENCE.gate - 1.6, 36.4, -1.2], [-FENCE.gate - 2.8, 36.9, 1.9]] as const) people.push({ x, y: frontGround(x, z) + .03, z, yaw, walk: false });
  // Residents pass on the front walk; two pairs have stopped at the fence to watch the light in the tube.
  for (const [x, z, yaw, walk] of [[-61, FRONT.z - 1, PI / 2, true], [-27, FRONT.z + 1.2, -PI / 2, true], [-25.8, FRONT.z + 1.9, -PI / 2, true], [31, FRONT.z - .8, PI / 2, true], [58, FRONT.z + 1, -PI / 2, true],
    [-13, FENCE.n + 1.5, PI, false], [-11.9, FENCE.n + 1.4, PI - .3, false], [25.6, FENCE.n + 1.5, PI + .3, false], [26.7, FENCE.n + 1.6, PI, false]] as const) people.push({ x, y: frontGround(x, z) + .03, z, yaw, walk });
  // Nobody walks between the guest at (9.9, 33.4) and the tour camera behind them.
  placePeople(root, people, undefined, (x, z) => { const u = Math.min(1, Math.max(0, ((x - 9.9) * 5 + (z - 33.4) * 8) / 89)); return Math.hypot(x - 9.9 - 5 * u, z - 33.4 - 8 * u) < 3; });
  return root;
}
