// Surroundings of the two new SW-lot event buildings (Q09-B reconfigurable hall, Q09-C airship module shelf), hand-placed in each
// model's local frame (three.js x, z; the lot's boulevard and the lobby stub lie north, −z; the tree islands south, +z) and hung under
// the model's root, so they show and fade with it. Function first (artifacts/surroundings-calibration/principles.md): both are event
// buildings on the same lot, so both open a forecourt to the lobby stub, but each keeps the ground its own work needs.
//   Q09-B: guests queue at the north door; the set crew's yard on the east side takes the day's props; a café terrace looks south.
//   Q09-C: a shopping arcade all round the shelf; the south plaza is where people stop, eat and watch the airship lower a room.
import * as T from 'three';
import { bake } from './cityRig.ts';
import { FINISHES, placeObject, placePeople, plantTrees, type FinishMaterial, type Lot, type Person, type Tree } from './lotSurroundings.ts';

const PI = Math.PI;
/** [kit name, x, z, yaw (0 = facing +z), lot label override]. */
type Obj = readonly [string, number, number, number, Lot?];
// Ground under the lot (cm), x −32..32 by z −28..26 every 2 m in the lot's frame, sampled once from the terrain meshes alone (TERRAIN_*,
// PHASE*_LANDS; overhead wires and tree crowns skipped). Re-sampled at the 2027→2127 pivot site (src/lotPlacement.ts q09, the NW AUTO
// HUB ground, 2026-12-05): nearly flat, −0.03 m at the lot's local north-west corner to the −0.35 m floor. Regenerate if the terrain
// round the lot changes.
const SW_GROUND: readonly (readonly number[])[] = [
  [-3, -4, -5, -6, -8, -8, -10, -11, -12, -13, -15, -17, -18, -20, -21, -23, -24, -25, -27, -27, -28, -28, -29, -29, -29, -29, -29, -29, -29, -29, -29, -29, -29],
  [-5, -6, -7, -8, -9, -10, -11, -12, -14, -15, -17, -19, -20, -22, -23, -25, -26, -27, -28, -28, -29, -30, -30, -30, -30, -30, -30, -30, -30, -30, -30, -30, -30],
  [-6, -7, -8, -9, -10, -11, -12, -14, -15, -17, -19, -20, -22, -24, -25, -26, -28, -28, -29, -29, -30, -30, -31, -31, -31, -31, -31, -31, -31, -31, -31, -31, -31],
  [-7, -8, -9, -10, -11, -12, -14, -16, -17, -19, -21, -22, -24, -26, -27, -28, -29, -29, -30, -30, -31, -32, -32, -32, -32, -32, -32, -32, -32, -32, -32, -32, -32],
  [-8, -9, -10, -11, -12, -14, -16, -17, -19, -21, -22, -24, -26, -27, -29, -29, -30, -30, -31, -32, -32, -33, -33, -33, -33, -33, -33, -33, -33, -33, -33, -33, -33],
  [-9, -10, -11, -12, -14, -16, -17, -19, -21, -23, -24, -26, -28, -29, -30, -30, -31, -31, -32, -32, -33, -34, -34, -34, -34, -34, -34, -34, -34, -34, -34, -34, -34],
  [-11, -12, -13, -14, -16, -18, -19, -21, -23, -24, -26, -28, -30, -30, -31, -31, -32, -32, -33, -33, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-12, -13, -15, -16, -18, -20, -21, -23, -25, -26, -28, -30, -30, -31, -31, -32, -32, -33, -33, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-14, -15, -17, -18, -20, -22, -23, -25, -27, -28, -30, -30, -31, -31, -32, -32, -33, -33, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-16, -17, -19, -20, -22, -24, -25, -27, -29, -30, -31, -31, -31, -32, -32, -33, -33, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-18, -19, -21, -22, -24, -26, -27, -29, -31, -31, -31, -32, -32, -32, -33, -33, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-20, -21, -22, -24, -26, -28, -29, -31, -31, -32, -32, -32, -32, -33, -33, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-22, -23, -24, -26, -28, -30, -31, -32, -32, -32, -32, -33, -33, -33, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-24, -25, -26, -28, -30, -32, -32, -32, -32, -33, -33, -33, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-25, -27, -28, -30, -32, -32, -32, -33, -33, -33, -34, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-27, -29, -30, -32, -32, -33, -33, -33, -34, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-29, -31, -32, -32, -33, -33, -33, -34, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-31, -33, -33, -33, -33, -33, -34, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-33, -33, -33, -33, -33, -34, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-33, -33, -33, -33, -34, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-34, -34, -34, -34, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-34, -34, -34, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-34, -34, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-34, -34, -34, -34, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35],
];
const groundAt = (x: number, z: number) => {
  const u = Math.min(31.999, Math.max(0, (x + 32) / 2)), v = Math.min(26.999, Math.max(0, (z + 28) / 2)), i = Math.floor(u), j = Math.floor(v);
  const a = u - i, b = v - j, g = SW_GROUND;
  return ((g[j][i] * (1 - a) + g[j][i + 1] * a) * (1 - b) + (g[j + 1][i] * (1 - a) + g[j + 1][i + 1] * a) * b) / 100;
};
/** A ground finish draped over the terrain (2 m cells), 5 cm proud. */
const slab = (root: T.Object3D, mat: FinishMaterial, x0: number, x1: number, z0: number, z1: number) => {
  const nx = Math.max(1, Math.ceil((x1 - x0) / 2)), nz = Math.max(1, Math.ceil((z1 - z0) / 2));
  const geometry = new T.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) pos.setY(i, groundAt(pos.getX(i), pos.getZ(i)) + .05);
  geometry.computeVertexNormals();
  const mesh = new T.Mesh(geometry, FINISHES[mat]); mesh.receiveShadow = true; mesh.name = 'sw-event-finish';
  root.add(mesh);
};
function build(name: string, lot: Lot, slabs: [FinishMaterial, number, number, number, number][], objects: readonly Obj[], trees: Tree[],
  people: [number, number, number, boolean][]) {
  const root = new T.Group(), kit = new T.Group();
  root.name = name;
  for (const [mat, x0, x1, z0, z1] of slabs) slab(root, mat, x0, x1, z0, z1);
  objects.forEach(([kind, x, z, yaw, own], k) => kit.add(placeObject(kind, x, groundAt(x, z) + .05, z, yaw, k, own ?? lot)));
  root.add(...bake(kit));
  plantTrees(root, trees.map(tree => ({ ...tree, y: groundAt(tree.x, tree.z) })));
  placePeople(root, people.map(([x, z, yaw, walk]): Person => ({ x, y: groundAt(x, z) + .05, z, yaw, walk })));
  return root;
}
const crew: Lot = { label: '大広間', work: true };

/** Q09-B (hall: an ellipse 47 × 34 m, north door towards the lobby stub). */
export function reconfigSurroundings() {
  const lot = { label: '組み替わる大広間' };
  return build('reconfig-surroundings', lot, [
    // North forecourt to the stub, side paths to the bikes (west) and the crew yard (east); the yard; the south café terrace.
    ['warmPave', -10, 10, -25, -16.6], ['stoneBand', -26, -10, -21, -18.6], ['stoneBand', 10, 26, -21, -18.6],
    ['stoneBand', 23, 31, -16, -2], ['warmPave', -8, 8, 17.4, 22], ['stoneBand', -17, -9, 16.6, 20.6],
  ], [
    ['way-sign', -9.4, -17.4, 0], ['kiosk', 8.4, -23, PI], ['bench', -7, -24.2, 0], ['bench', -3.6, -24.2, 0],
    // The door queue: two lines of bollards from the door to the stub.
    ['bollard', -1.4, -18.4, 0], ['bollard', -1.4, -20.6, 0], ['bollard', -1.4, -22.8, 0], ['bollard', 1.4, -18.4, 0], ['bollard', 1.4, -20.6, 0],
    ['bollard', 1.4, -22.8, 0],
    ['slim-lamp', -10.6, -24.6, 0], ['slim-lamp', 10.6, -24.6, 0], ['slim-lamp', -10.6, -17.2, 0], ['slim-lamp', 10.6, -17.2, 0],
    ['bike-rack', -22, -17.2, 0], ['bike-rack', -17.5, -17.2, 0],
    // Crew yard: today's props come in by cart and crate through the east service door.
    ['sign', 24, -16.6, 0, crew], ['dock', 28.6, -9, -PI / 2], ['cart', 25.4, -5, 0], ['crates', 29.6, -3.8, 0], ['crates', 29.4, -14.2, PI / 2],
    ['charger', 30.4, -16.4, PI],
    // South terrace: café tables under a pergola and in the open, a stall, low lights along the lawn edge.
    ['pergola', -13, 18.6, 0], ['cafe', -13, 18.6, 0], ['cafe', -4.5, 19.6, 0], ['cafe', 1, 20, 0], ['cafe', 5.5, 19.4, 0], ['stall', 11.5, 19.2, PI],
    ['low-light', -8, 22.6, 0], ['low-light', 0, 22.6, 0], ['low-light', 8, 22.6, 0],
  ], [
    { x: -14.5, y: 0, z: -22, h: 6.5, crown: 1.9, form: 'clipped' }, { x: 14.5, y: 0, z: -22, h: 6.5, crown: 1.9, form: 'clipped' },
    { x: 24, y: 0, z: 6, h: 8, crown: 2.6, form: 'round' }, { x: -25, y: 0, z: 4, h: 8.5, crown: 2.8, form: 'round' },
    { x: 17, y: 0, z: 20, h: 7, crown: 2.2, form: 'round' }, { x: -27, y: 0, z: -9, h: 7.5, crown: 2.3, form: 'columnar' },
  ], [
    // The queue, facing the door (+z), and people crossing the forecourt.
    [0, -18.2, 0, false], [.2, -19.2, 0, false], [-.1, -20.2, 0, false], [.1, -21.3, 0, false], [0, -22.4, 0, false], [-.2, -23.6, 0, true],
    [-6, -21, PI / 2, true], [5, -19.5, -PI / 2, true], [7.4, -22.4, PI, false], [-5.3, -23.4, 0, false], [-19, -19.8, PI / 2, true],
    [18, -19.6, -PI / 2, true],
    // Crew at the yard.
    [26.6, -6.4, -PI / 2, false], [28, -12, PI, true],
    // Café terrace and the lawn.
    [-14, 17.6, 0, false], [-12, 19.8, PI, false], [-4.5, 18.6, 0, false], [-3.6, 20.6, PI, false], [1.8, 21, PI, false], [6.4, 18.5, 0, false],
    [11.5, 17.6, PI, false], [10.4, 17.9, PI, false], [3, 23.4, -PI / 2, true], [-20, 13, PI / 4, true],
  ]);
}

/** Q09-C (shelf: frame 47 × 30 m on legs, a ground arcade 38 × 19.6 m inside; the airship lowers rooms on the south side, x ≈ 5). */
export function shelfSurroundings() {
  const lot = { label: '部屋の棚' };
  return build('shelf-surroundings', lot, [
    // Arcade walk under the arches all round, the forecourt to the stub, the south plaza under the airship.
    ['warmPave', -26, 26, -18, -9.8], ['warmPave', -26, 26, 9.8, 21], ['warmPave', -26, -19, -9.8, 9.8], ['warmPave', 19, 26, -9.8, 9.8],
    ['stoneBand', -8, 8, -25, -18], ['stoneBand', 0, 10, 13.4, 14.2],
  ], [
    ['way-sign', -7.4, -19.4, 0], ['slim-lamp', -8.6, -24.4, 0], ['slim-lamp', 8.6, -24.4, 0],
    ['slim-lamp', -25, -17.2, 0], ['slim-lamp', 25, -17.2, 0], ['slim-lamp', -25, 20.2, 0], ['slim-lamp', 25, 20.2, 0],
    // South plaza: food stalls and tables either side of the drop line, benches turned to the shelf to watch the room come in.
    ['stall', -15, 17.6, PI], ['stall', 17.5, 17.6, PI], ['cafe', -9.5, 18.4, 0], ['cafe', -4, 19.4, 0], ['cafe', 13, 19.6, 0],
    ['bench', -20.5, 19.8, PI], ['bench', 1, 19.6, PI], ['bench', 7.5, 19.6, PI], ['bench', 22, 19.8, PI],
    // West: bikes and parcel lockers; east: the arcade shops' restock by cart and a charger.
    ['bike-rack', -23.8, -5, PI / 2], ['bike-rack', -23.8, -.5, PI / 2], ['kiosk', -24.2, 5.5, PI / 2],
    ['charger', 24.4, -6, -PI / 2], ['cart', 23.2, 3.6, 0], ['crates', 24.8, 7.4, 0],
    ['low-light', -12, -12.2, 0], ['low-light', 0, -12.2, 0], ['low-light', 12, -12.2, 0],
  ], [
    { x: -12.5, y: 0, z: -22, h: 6.5, crown: 1.9, form: 'clipped' }, { x: 12.5, y: 0, z: -22, h: 6.5, crown: 1.9, form: 'clipped' },
    { x: -28.5, y: 0, z: -13, h: 8, crown: 2.4, form: 'columnar' }, { x: 28.5, y: 0, z: -13, h: 8, crown: 2.4, form: 'columnar' },
    { x: -28.5, y: 0, z: 15, h: 8.5, crown: 2.6, form: 'round' }, { x: 29, y: 0, z: 14, h: 8, crown: 2.5, form: 'round' },
  ], [
    // Watching the room come down (facing the shelf, −z), at the stalls and tables.
    [3, 17.6, PI, false], [4.4, 18, PI, false], [-1.5, 17.2, PI, false], [8.6, 17.8, PI, false], [6, 21.6, PI, true],
    [-15, 16.2, PI, false], [-13.8, 16.4, PI, false], [17.5, 16.2, PI, false], [-9.5, 17.4, 0, false], [-8.8, 19.4, PI, false],
    [-4.2, 18.4, 0, false], [13.6, 18.6, 0, false],
    // Walking the arcade under the arches, and to and from the stub.
    [-14, -11.6, PI / 2, true], [-2, -12.8, -PI / 2, true], [10, -11.4, PI / 2, true], [-21.5, 2, 0, true], [21.6, -2, PI, true],
    [-16, 11.4, -PI / 2, true], [12, 11.6, PI / 2, true], [-2, -21, PI, true], [2.5, -23, 0, true], [-22.6, -3, PI / 2, false],
    [22.6, 4.8, -PI / 2, false],
  ]);
}
