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
// PHASE*_LANDS; overhead wires and tree crowns skipped); it falls from +0.9 m in the east to the −0.35 m floor in
// the west. Regenerate if the terrain round the lot changes.
const SW_GROUND: readonly (readonly number[])[] = [
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -29, -23, -17, -11, -5, 1, 10, 19, 27, 36, 40, 43, 46, 50, 53, 57, 58], 
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -29, -23, -17, -11, -5, 1, 7, 16, 25, 33, 37, 40, 44, 47, 50, 54, 57, 59], 
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -29, -23, -17, -11, -5, 1, 7, 13, 22, 31, 34, 38, 41, 44, 48, 51, 55, 58, 60], 
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -29, -23, -17, -11, -5, 1, 7, 13, 19, 28, 31, 35, 38, 42, 45, 48, 52, 55, 59, 61], 
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -29, -23, -17, -11, -5, 1, 7, 13, 19, 25, 29, 32, 36, 39, 42, 46, 49, 53, 56, 59, 64], 
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -32, -26, -20, -14, -8, -2, 4, 10, 16, 22, 26, 30, 33, 37, 40, 43, 47, 50, 54, 57, 63, 67], 
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -35, -32, -29, -23, -17, -11, -5, 1, 7, 13, 19, 23, 27, 31, 34, 38, 41, 44, 48, 51, 55, 61, 67, 71], 
  [-35, -35, -35, -35, -35, -35, -35, -35, -35, -32, -29, -27, -21, -15, -8, -2, 4, 10, 16, 20, 24, 28, 32, 35, 39, 42, 45, 49, 52, 58, 64, 71, 75], 
  [-35, -35, -35, -35, -35, -35, -35, -35, -32, -29, -27, -24, -18, -12, -6, 0, 6, 12, 17, 21, 25, 29, 33, 36, 40, 43, 46, 50, 56, 62, 68, 74, 78], 
  [-35, -35, -35, -35, -35, -35, -35, -32, -29, -27, -24, -21, -15, -9, -3, 3, 9, 13, 18, 22, 26, 30, 34, 37, 41, 44, 47, 54, 60, 66, 72, 78, 82], 
  [-35, -35, -35, -35, -35, -35, -32, -29, -27, -24, -21, -18, -12, -6, 0, 6, 10, 14, 19, 23, 27, 31, 35, 38, 42, 45, 51, 57, 63, 69, 76, 82, 86], 
  [-35, -35, -35, -35, -35, -32, -29, -27, -24, -21, -18, -15, -9, -3, 3, 7, 11, 15, 20, 24, 28, 32, 36, 39, 43, 49, 55, 61, 67, 73, 79, 85, 89], 
  [-35, -35, -35, -35, -32, -29, -27, -24, -21, -18, -15, -12, -6, 0, 4, 8, 12, 16, 21, 25, 29, 33, 37, 40, 46, 52, 59, 65, 71, 77, 83, 89, 93], 
  [-35, -35, -35, -32, -29, -27, -24, -21, -18, -15, -12, -10, -4, 1, 5, 9, 13, 18, 22, 26, 30, 34, 38, 44, 50, 56, 62, 68, 74, 80, 87, 93, 97], 
  [-35, -35, -32, -29, -27, -24, -21, -18, -15, -12, -10, -7, -3, 2, 6, 10, 14, 19, 23, 27, 31, 35, 42, 48, 54, 60, 66, 72, 78, 84, 90, 96, 97], 
  [-35, -33, -30, -27, -24, -21, -19, -16, -13, -10, -7, -6, -1, 3, 7, 11, 16, 20, 24, 28, 33, 38, 44, 50, 56, 62, 68, 75, 81, 87, 93, 95, 96], 
  [-33, -30, -28, -25, -22, -19, -16, -14, -11, -8, -6, -4, 0, 4, 9, 13, 17, 21, 25, 30, 35, 41, 47, 53, 59, 65, 71, 77, 83, 89, 92, 94, 95], 
  [-30, -28, -25, -23, -20, -17, -14, -11, -8, -7, -5, -3, 1, 6, 10, 14, 18, 23, 27, 32, 38, 43, 49, 55, 62, 68, 74, 80, 86, 88, 91, 93, 93], 
  [-28, -26, -23, -20, -17, -15, -12, -9, -7, -5, -3, -1, 3, 7, 11, 15, 20, 24, 29, 35, 40, 46, 52, 58, 64, 70, 76, 82, 85, 87, 90, 92, 92], 
  [-26, -24, -21, -18, -15, -12, -9, -8, -6, -4, -2, 0, 4, 8, 13, 17, 21, 26, 32, 37, 43, 48, 55, 61, 67, 73, 79, 81, 84, 86, 88, 91, 91], 
  [-24, -21, -18, -16, -13, -10, -8, -6, -4, -3, -1, 1, 5, 10, 14, 18, 24, 29, 35, 40, 46, 51, 57, 63, 69, 75, 78, 80, 83, 85, 87, 90, 90], 
  [-21, -19, -16, -13, -11, -9, -7, -5, -3, -1, 1, 3, 7, 11, 15, 21, 26, 32, 37, 43, 48, 54, 60, 66, 72, 74, 77, 79, 81, 84, 86, 89, 89], 
  [-19, -17, -14, -11, -9, -7, -5, -4, -2, 0, 2, 4, 8, 12, 18, 23, 29, 34, 40, 45, 51, 56, 62, 68, 71, 73, 76, 78, 80, 83, 85, 88, 88], 
  [-17, -14, -12, -10, -8, -6, -4, -2, 0, 1, 3, 5, 9, 15, 20, 26, 31, 37, 42, 48, 57, 59, 65, 67, 70, 72, 74, 77, 79, 82, 84, 86, 87], 
  [-14, -12, -10, -8, -7, -5, -3, -1, 1, 3, 5, 7, 12, 18, 23, 29, 34, 39, 45, 56, 58, 61, 64, 66, 69, 71, 73, 76, 78, 81, 83, 85, 87], 
  [-13, -11, -9, -7, -5, -3, -1, 1, 3, 4, 6, 10, 16, 21, 27, 32, 38, 52, 54, 56, 59, 62, 64, 67, 69, 71, 74, 76, 79, 81, 83, 86, 88], 
  [-11, -9, -7, -5, -3, -1, 0, 2, 4, 6, 10, 14, 19, 25, 30, 36, 50, 52, 54, 58, 60, 62, 65, 67, 69, 72, 74, 77, 79, 81, 84, 87, 88], 
  [-10, -7, -5, -4, -2, 0, 2, 4, 6, 10, 13, 17, 23, 28, 46, 49, 51, 53, 56, 58, 60, 63, 65, 68, 70, 72, 75, 77, 79, 82, 85, 88, 89], 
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
