// Surroundings of the Q02-C fusion pulse plant (owner 2026-12-04), built in the model's local frame (three.js x along the tube, +z its
// land face, turned north to the city by FUSION_PLANT.yaw) and hung under the model's root, so they show and fade with it. Function and
// place first (artifacts/surroundings-calibration/principles.md): an energy plant (S4: a clear stone edge, few lamps, one sign, one
// clipped row of trees) that is also a public walk standing in a park (S6, S7): the option promises a promenade under the tube and a
// plaza where people clap with the flash.
//   Deck   one level stone deck carries the halls and legs (the lawn rises 1.3 m to the east, so the deck is flush with it at the east
//          hall and stands as a kerbed terrace at the west); a pale walk runs between the paired legs under the whole tube.
//   Plaza  a round plaza on the land side, centred on the flash column's ground ring (model (0, 6)), with benches on its north rim
//          turned to the chamber, steps down to the lawn and the park path north to the SW event lot.
//   Park   the existing tree islands stay; a clipped row lines the deck's north edge either side of the plaza.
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

const DECK = { x: 82, z: 15, depth: 1.8 } as const;   // half length, half width, kerb depth below the deck top (model y 0)
const PLAZA = { x: 0, z: 6, r: 19 } as const;         // the flash column lands at (0, 6)
const WALK = 3.3;                                     // half width of the walk between the paired legs (feet at |z| 3.5…6.9)
const STEPS = [[20.4, -.2], [21.8, -.4], [23.2, -.6]] as const;  // plaza steps: radius, top

const lot: Lot = { label: '核融合の発電所' };
const deckStone = new T.MeshStandardMaterial({ color: '#c9cbc8', roughness: .66, name: 'fusion-deck' });
const kerb = new T.MeshStandardMaterial({ color: '#eeece6', roughness: .55, name: 'fusion-kerb' });

/** A flat ring or disc lying at `y`, 2 cm proud, in a finish. */
function ringAt(root: T.Object3D, material: T.Material, r0: number, r1: number, y: number, x = PLAZA.x, z = PLAZA.z, a0 = 0, a1 = 2 * PI) {
  const mesh = new T.Mesh(new T.RingGeometry(r0, r1, 72, 1, a0, a1 - a0).rotateX(-PI / 2), material);
  mesh.position.set(x, y + .02, z); mesh.receiveShadow = true; root.add(mesh);
}
/** A path draped on the lawn from `a` to `b` (model x, z), `half` wide, in 2 m cells. */
function drapedPath(root: T.Object3D, material: T.Material, a: [number, number], b: [number, number], half: number) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(length / 2), dx = (b[0] - a[0]) / length, dz = (b[1] - a[1]) / length;
  const pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) for (const side of [-1, 1]) {
    const x = a[0] + dx * length * i / n - dz * half * side, z = a[1] + dz * length * i / n + dx * half * side;
    pos.push(x, Math.max(fusionGround(x, z), -.6) + .05, z);
  }
  for (let i = 0; i < n; i++) idx.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geometry.setIndex(idx); geometry.computeVertexNormals();
  if (geometry.attributes.normal.getY(0) < 0) { (geometry.index!.array as Uint16Array).reverse(); geometry.computeVertexNormals(); }
  const mesh = new T.Mesh(geometry, material); mesh.receiveShadow = true; root.add(mesh);
}

export function fusionSurroundings() {
  const root = new T.Group(), kit = new T.Group();
  root.name = 'fusion-surroundings';
  // Deck: one stone slab to the plant's base (model y 0), its kerb running down into the lawn; a pale walk under the tube with a
  // light seam each side; the hall aprons stay plain deck.
  box(kit, [2 * DECK.x, DECK.depth, 2 * DECK.z], [0, -DECK.depth / 2, 0], deckStone, .05);
  box(kit, [2 * DECK.x + .5, .18, .5], [0, -.09, DECK.z], kerb, .03);
  box(kit, [2 * DECK.x + .5, .18, .5], [0, -.09, -DECK.z], kerb, .03);
  const walk = new T.Mesh(new T.PlaneGeometry(112, 2 * WALK).rotateX(-PI / 2), FINISHES.seamLight);
  walk.position.y = .02; walk.receiveShadow = true; root.add(walk);
  for (const z of [-WALK, WALK]) box(kit, [112, .04, .16], [0, .02, z], FINISHES.stoneBand, 0);
  // Plaza: a stone drum flush with the deck, warm paving, a pale ring where the clappers stand, steps down to the lawn.
  const drum = new T.Mesh(new T.CylinderGeometry(PLAZA.r, PLAZA.r, DECK.depth, 72), deckStone);
  drum.position.set(PLAZA.x, -DECK.depth / 2, PLAZA.z); kit.add(drum);
  for (const [r, top] of STEPS) {
    const step = new T.Mesh(new T.CylinderGeometry(r, r, DECK.depth, 72), kerb);
    step.position.set(PLAZA.x, top - DECK.depth / 2, PLAZA.z); kit.add(step);
  }
  ringAt(root, FINISHES.warmPave, 2.4, PLAZA.r - .6, 0);
  ringAt(root, FINISHES.seamLight, 11, 12.2, .005);
  // Park path north (model +z) from the plaza steps to the SW event lot's south edge, bending round the tree island in between.
  drapedPath(root, FINISHES.stoneBand, [0, PLAZA.z + STEPS[2][0] - .4], [0, 46], 2.6);
  drapedPath(root, FINISHES.stoneBand, [0, 45], [-14, 84], 2.6);
  // Benches on the plaza's north rim turned to the chamber, lamps along the deck edge and at the plaza, one sign at the path.
  const objects: [string, number, number, number][] = [];
  for (const a of [-.62, -.38, -.13, .13, .38, .62]) {
    const x = PLAZA.x + Math.sin(a) * 15.6, z = PLAZA.z + Math.cos(a) * 15.6;
    objects.push(['bench', x, z, a + PI]);
  }
  for (const x of [-70, -46, -24, 24, 46, 70]) objects.push(['slim-lamp', x, DECK.z - .9, 0]);
  for (const a of [-1.05, 1.05]) objects.push(['slim-lamp', PLAZA.x + Math.sin(a) * (PLAZA.r - 1), PLAZA.z + Math.cos(a) * (PLAZA.r - 1), 0]);
  objects.push(['way-sign', 3.6, PLAZA.z + STEPS[2][0] + 2, PI]);
  objects.forEach(([name, x, z, yaw], k) => kit.add(placeObject(name, x, name === 'way-sign' ? fusionGround(x, z) + .05 : 0, z, yaw, k, lot)));
  root.add(...bake(kit));
  // One clipped row along the deck's north edge, either side of the plaza, on the lawn.
  const trees: Tree[] = [];
  for (const x of [-64, -52, -40, -28, 28, 40, 52, 64]) {
    const z = DECK.z + 4.5;
    trees.push({ x, y: Math.max(fusionGround(x, z), -.6), z, h: 6.5, crown: 2, form: 'clipped' });
  }
  plantTrees(root, trees);
  // Strollers under the tube, people round the plaza ring facing the chamber (they clap with the flash), a few on the path.
  const people: Person[] = [];
  for (const [x, z, dir] of [[-48, -1.4, 1], [-44, 1.6, -1], [-30, .4, 1], [-12, -1.8, -1], [14, 1.2, 1], [22, -1, -1], [36, 1.8, 1], [41, -.6, -1], [52, .8, -1]] as const)
    people.push({ x, y: 0, z, yaw: dir > 0 ? PI / 2 : -PI / 2, walk: true });
  for (const a of [-.9, -.7, -.48, -.3, -.1, .12, .32, .52, .74, .95]) {
    const r = 11.6 + (Math.abs(a * 7) % 1) * .8;
    people.push({ x: PLAZA.x + Math.sin(a) * r, y: 0, z: PLAZA.z + Math.cos(a) * r, yaw: a + PI, walk: false });
  }
  for (const [x, z, yaw] of [[.8, 34, PI], [-6, 62, PI * .9], [-9, 70, -.1]] as const)
    people.push({ x, y: fusionGround(x, z) + .05, z, yaw, walk: true });
  placePeople(root, people);
  return root;
}
