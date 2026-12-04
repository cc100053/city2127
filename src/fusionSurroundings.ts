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
//          service lane leaves the gate north to the SW event lot (no street runs closer: the guideway and parkland lie between).
import * as T from 'three';
import { bake, box } from './cityRig.ts';
import { FINISHES, placeObject, placePeople, plantTrees, type Lot, type Person, type Tree } from './lotSurroundings.ts';
import { FUSION_PLANT } from './layout.ts';

const PI = Math.PI;
// World ground (cm), x −195..−25 by z 325..435 every 5 m, sampled once from the terrain meshes (tests/odaiba.test.ts raycast); it
// rises from −0.35 m in the west to about +1 m in the east. Regenerate if the terrain round the plant changes.
const GROUND: readonly (readonly number[])[] = [
  [-35, -35, -35, -35, -35, -35, -35, -35, -33, -29, -23, -17, -11, -6, -1, 4, 11, 21, 46, 51, 57, 63, 69, 75, 82, 89, 92, 96, 99, 101, 102, 102, 103, 104, 104],
  [-35, -35, -35, -35, -35, -35, -35, -33, -29, -25, -19, -13, -7, -2, 3, 11, 36, 42, 47, 52, 58, 64, 70, 77, 84, 91, 94, 97, 100, 100, 101, 102, 102, 103, 104],
  [-35, -35, -35, -35, -35, -35, -33, -29, -25, -21, -15, -9, -3, 2, 10, 32, 38, 43, 48, 54, 59, 65, 72, 79, 86, 93, 95, 97, 99, 100, 100, 101, 101, 102, 103],
  [-35, -35, -35, -35, -35, -33, -29, -25, -21, -17, -11, -6, 0, 23, 28, 34, 39, 44, 50, 56, 62, 65, 72, 79, 86, 92, 94, 97, 98, 99, 99, 100, 101, 101, 102],
  [-35, -35, -35, -35, -33, -31, -27, -23, -18, -14, -8, -2, 19, 24, 29, 35, 42, 48, 54, 60, 63, 67, 72, 79, 85, 90, 93, 96, 97, 98, 98, 99, 100, 101, 101],
  [-35, -35, -35, -33, -31, -28, -24, -20, -15, -11, 9, 15, 20, 25, 32, 39, 45, 52, 58, 61, 63, 68, 73, 78, 84, 89, 94, 96, 96, 97, 98, 98, 99, 100, 100],
  [-35, -35, -33, -31, -28, -25, -21, -16, -12, 5, 11, 16, 21, 30, 37, 43, 49, 55, 59, 60, 64, 69, 74, 80, 85, 90, 94, 95, 95, 96, 97, 97, 99, 100, 100],
  [-35, -35, -32, -29, -27, -22, -18, -4, 1, 7, 12, 17, 27, 33, 39, 45, 52, 56, 57, 60, 65, 70, 75, 81, 86, 91, 93, 94, 95, 95, 96, 98, 99, 100, 100],
  [-35, -35, -32, -29, -25, -19, -15, -3, 2, 8, 14, 24, 30, 35, 41, 47, 51, 54, 56, 61, 66, 71, 77, 82, 87, 92, 92, 93, 94, 95, 97, 98, 99, 100, 100],
  [-35, -34, -32, -27, -22, -16, -12, -5, 4, 11, 21, 27, 32, 36, 42, 46, 49, 52, 57, 62, 67, 73, 78, 83, 88, 91, 92, 92, 93, 96, 97, 98, 99, 99, 99],
  [-34, -34, -30, -24, -19, -13, -6, 2, 10, 18, 24, 29, 33, 37, 41, 44, 47, 53, 58, 63, 68, 74, 79, 84, 89, 90, 91, 91, 92, 96, 97, 98, 99, 99, 99],
  [-34, -33, -28, -22, -17, -8, 0, 8, 16, 21, 26, 30, 34, 38, 41, 44, 48, 54, 59, 64, 70, 75, 80, 86, 89, 89, 90, 91, 92, 95, 96, 96, 97, 99, 99],
  [-34, -32, -27, -21, -13, -2, 6, 14, 19, 23, 27, 31, 35, 38, 41, 44, 50, 55, 60, 66, 71, 76, 81, 87, 88, 88, 89, 90, 92, 92, 93, 94, 96, 99, 100],
  [-32, -31, -26, -17, -7, 4, 12, 17, 21, 24, 28, 32, 35, 37, 40, 46, 51, 56, 61, 67, 72, 77, 83, 86, 87, 88, 88, 89, 90, 90, 91, 93, 96, 100, 100],
  [-31, -30, -21, -11, -1, 10, 15, 19, 22, 26, 29, 32, 35, 37, 42, 47, 52, 57, 63, 68, 73, 79, 84, 85, 86, 87, 88, 88, 89, 90, 90, 93, 96, 100, 100],
  [-30, -24, -13, -3, 8, 14, 17, 21, 24, 27, 30, 33, 35, 38, 43, 48, 54, 59, 64, 69, 74, 80, 84, 85, 85, 86, 87, 87, 88, 89, 89, 93, 96, 98, 98],
  [-23, -14, -3, 7, 13, 16, 19, 23, 26, 29, 31, 34, 37, 39, 44, 50, 54, 60, 65, 70, 76, 81, 83, 84, 85, 85, 86, 87, 87, 88, 89, 92, 94, 94, 94],
  [-14, -4, 7, 13, 15, 18, 21, 24, 27, 30, 33, 36, 38, 40, 46, 50, 56, 61, 66, 72, 77, 82, 82, 83, 84, 84, 85, 86, 86, 87, 88, 90, 90, 90, 91],
  [-4, 6, 12, 15, 17, 20, 23, 26, 29, 32, 34, 37, 39, 42, 46, 52, 57, 62, 67, 73, 78, 81, 82, 82, 83, 84, 84, 85, 86, 86, 87, 88, 88, 89, 90],
  [6, 11, 14, 16, 19, 22, 25, 27, 30, 33, 35, 38, 40, 42, 47, 53, 58, 63, 69, 74, 79, 80, 81, 81, 82, 83, 83, 84, 85, 85, 86, 87, 88, 88, 89],
  [10, 13, 15, 18, 20, 23, 26, 28, 31, 34, 37, 39, 41, 43, 49, 54, 59, 65, 70, 75, 79, 79, 80, 81, 81, 82, 83, 83, 84, 85, 85, 86, 87, 88, 90],
  [11, 14, 17, 19, 22, 24, 27, 30, 32, 35, 38, 39, 41, 45, 50, 55, 60, 66, 71, 76, 78, 78, 79, 80, 80, 81, 82, 82, 83, 84, 85, 85, 86, 89, 91],
  [13, 15, 18, 20, 23, 25, 28, 31, 33, 36, 38, 39, 41, 46, 51, 56, 62, 67, 72, 76, 77, 78, 78, 79, 80, 80, 81, 82, 82, 83, 84, 84, 86, 90, 90],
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
  // Service lane out of the gate: a ramp down to the lawn, then north to the SW event lot's service edge.
  drapedPath(root, FINISHES.stoneBand, [0, DECK.n + .2], [0, 46], FENCE.gate - .4, .03);
  drapedPath(root, FINISHES.stoneBand, [0, 45], [-14, 84], FENCE.gate - .4);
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
