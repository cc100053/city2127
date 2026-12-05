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
//          service lane leaves the gate as a short ramp (cut short at the pivot site, rex 2026-12-05).
import * as T from 'three';
import { bake, box } from './cityRig.ts';
import { FINISHES, placeObject, placePeople, plantTrees, type Lot, type Person, type Tree } from './lotSurroundings.ts';
import { FUSION_PLANT } from './layout.ts';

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
/** A path draped on the lawn from `a` to `b` (model x, z), `half` wide, in 2 m cells. */
function drapedPath(root: T.Object3D, material: T.Material, a: [number, number], b: [number, number], half: number, from?: number) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(length / 2), dx = (b[0] - a[0]) / length, dz = (b[1] - a[1]) / length;
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) for (const side of [-1, 1]) {
    const x = a[0] + dx * length * i / n - dz * half * side, z = a[1] + dz * length * i / n + dx * half * side;
    pos.push(x, i === 0 && from !== undefined ? from : Math.max(fusionGround(x, z), -.6) + .05, z);
  }
  for (let i = 0; i < n; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geometry.setIndex(idx); geometry.computeVertexNormals();
  if (geometry.attributes.normal.getY(0) < 0) { (geometry.index!.array as Uint16Array).reverse(); geometry.computeVertexNormals(); }
  const mesh = new T.Mesh(geometry, material); mesh.receiveShadow = true; root.add(mesh);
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
  objects.forEach(([name, x, z, yaw], k) => kit.add(placeObject(name, x, name === 'way-sign' ? fusionGround(x, z) + .05 : 0, z, yaw, k, lot)));
  root.add(...bake(kit));
  // Service lane out of the gate: a short ramp down to the ground. Its leg on to the SW event lot went with the pivot move (rex 2026-12-05:
  // the lot it served is no longer beside the plant, so the lane is cut short).
  drapedPath(root, FINISHES.stoneBand, [0, DECK.n + .2], [0, 46], FENCE.gate - .4, .03);
  // One clipped row outside the north fence, clear of the lane.
  const trees: Tree[] = [];
  for (const x of [-68, -56, -44, -32, -20, 20, 32, 44, 56, 68]) {
    const z = FENCE.n + 4;
    trees.push({ x, y: Math.max(fusionGround(x, z), -.6), z, h: 6.5, crown: 2, form: 'clipped' });
  }
  plantTrees(root, trees);
  // Only staff inside: two walking the lane, one at each yard, one at the gatehouse; one resident passing outside on the lane.
  const people: Person[] = [];
  for (const [x, z, yaw, walk] of [[-30, -1.6, PI / 2, true], [18, 1.4, -PI / 2, true], [-57, 19.6, 0, false], [60, 19.2, PI, true],
    [FENCE.gate + .8, 27.6, PI / 2, false]] as const) people.push({ x, y: 0, z, yaw, walk });
  people.push({ x: 1.2, y: fusionGround(1.2, 40) + .05, z: 40, yaw: PI, walk: true });
  placePeople(root, people);
  return root;
}
