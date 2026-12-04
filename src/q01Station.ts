import * as T from 'three';
import { bake, box, paint, trim } from './cityRig.ts';
import { Q01_QUAY } from './layout.ts';
import { addCityModel } from './modelAssets.ts';
import { FINISHES, placeObject, placePeople, plantTrees, type FinishMaterial, type Person, type Tree } from './lotSurroundings.ts';
import { cityTrainRoles, pedestrians } from './mobility.ts';
import type { NewLotOption } from './newRotationLots.ts';

// Q01 stations (owner 2026-12-03): the three exports share one quay on the east bay. Each GLB's origin is its quay-line centre at paving
// level, sea towards local −Z (world −X after the lot yaw), with its own water 2.6 m below the paving. The lift in NEW_LOT_MODELS puts
// that water on the bay; these helpers fit the parts that meet the city's sea and ground.

/** Station footprints in GLB metres [x0, x1, z0, z1] on the landward side (z ≥ 0), where the station's own paving replaces the quay. */
const OWN_PAVING: Record<NewLotOption, readonly [number, number, number, number] | null> = {
  A: null, // A's plinth stands on the quay
  B: [-26, 26, 0, 68],
  C: [-15.4, 18, 0, 41.5],
};
/** Hide the review-only and bay-coplanar parts of each export. */
export function q01StationParts(model: T.Object3D, option: NewLotOption) {
  // Removed, not hidden: the lot loader bakes every opaque mesh, visible or not.
  const hide = (name: string) => model.getObjectByName(name)?.removeFromParent();
  const lift = (name: string, dy: number) => { const part = model.getObjectByName(name); if (part) part.position.y += dy; };
  if (option === 'B') {
    // The canal water lies at the bay's own level (−0.8 m), so the city sea draws it from the mouth all the way in: the shore
    // ground over the canal is cut away (cutUnderQ01Quay in odaibaScene.ts). The boat's wake lies on the open bay.
    hide('q12b_water_mouth');
    hide('q12b_water');
    lift('q12b_wake', .05);
  }
  if (option === 'C') {
    // glTF has no hidden flag (q12-stations handoff): the drip template comes off and serves the mover's instanced streams
    // (rotationMotion.ts); the channel water (the bay's own surface) stays off.
    const drip = model.getObjectByName('q12c_drip_stream');
    if (drip instanceof T.Mesh) model.userData.q12cDrip = { geometry: drip.geometry, material: drip.material };
    hide('q12c_drip_stream');
    hide('q12c_water_channel');
    lift('q12c_foam', .05);
  }
}

const TRAIN_URL = new URL('../asset/models/train-2127/train-2127.glb', import.meta.url).href;
const TRAIN_PATH_URL = new URL('../asset/models/q12c-sea-ramp-station-2127/q12c_train_path.json', import.meta.url).href;

/** C's train: the city's train-2127 (the station GLB never contains it) and its path, under the station root in GLB metres; the
 *  Q01-C mover in rotationMotion.ts runs it. It wears the guideway trains' role materials (mobility.ts), not the GLB's raw white;
 *  if the city train has not loaded within 15 s it keeps the GLB's own. */
export async function q01Train(model: T.Object3D) {
  const timeout = new Promise<null>(resolve => setTimeout(() => resolve(null), 15000));
  const [train, path, roles] = await Promise.all([addCityModel(model, TRAIN_URL, [0, 0, 0]), fetch(TRAIN_PATH_URL).then(response => response.json()),
    Promise.race([cityTrainRoles(), timeout])]);
  if (roles) train.traverse(object => {
    if (!(object instanceof T.Mesh) || Array.isArray(object.material)) return;
    const role = roles[object.material.name];
    if (role) object.material = role;
  });
  model.userData.q12cTrainPath = path;
}

const quayTop = paint('#d9d4c8', .78), quayWall = paint('#b9b4a8', .86), cycleLane = paint('#8fbf9a', .8);
// Paving joints: a shade lighter than the deck, drawn over it like the lot finishes (polygon offset, see lotSurroundings.ts).
const joint = Object.assign(paint('#e4e0d6', .7), { polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

/** The shared station quay: a paved deck at the stations' paving level with a stone sea wall to below the waterline, open where a
 *  station brings its own paving. World metres; the lot yaw maps GLB +Z (inland) to world +X and GLB +X to world −Z. */
export function q01Quay(option: NewLotOption) {
  const { x, z, y, depth, width } = Q01_QUAY, bottom = -3, root = new T.Group();
  root.name = 'q01-quay';
  const hole = OWN_PAVING[option];
  // Quay rectangle in GLB coordinates: across [-w/2, w/2], inland [0, depth].
  const pieces: [number, number, number, number][] = hole
    ? [[-width / 2, hole[0], 0, depth], [hole[1], width / 2, 0, depth], [hole[0], hole[1], hole[3], depth]]
    : [[-width / 2, width / 2, 0, depth]];
  for (const [x0, x1, z0, z1] of pieces) {
    if (x1 - x0 < .01 || z1 - z0 < .01) continue;
    const slab = new T.Mesh(new T.BoxGeometry(z1 - z0, y - bottom - .3, x1 - x0), quayWall);
    const deck = new T.Mesh(new T.BoxGeometry(z1 - z0, .3, x1 - x0), quayTop);
    for (const [mesh, cy] of [[slab, (y - .3 + bottom) / 2], [deck, y - .15]] as const) {
      mesh.position.set(x + (z0 + z1) / 2, cy, z - (x0 + x1) / 2);
      mesh.receiveShadow = true;
      root.add(mesh);
    }
  }
  const merged = bake(root);
  root.clear();
  root.add(...merged, quayLife(option));
  return root;
}

const rand = (k: number) => { const v = Math.sin(k * 41.3 + 7.1) * 15731.743; return v - Math.floor(v); };
/** World z span [south, north] each station covers at the quay's sea edge (x = Q01_QUAY.x); A's hall stands back from the edge. */
const EDGE_GAP: Record<NewLotOption, readonly [number, number] | null> = { A: null, B: [-502, -450], C: [-494.2, -460.6] };
const STATION_LABEL = '湾東岸駅';
/** World x of each station's landward end (A's plinth, B's and C's own paving): the forecourt starts here. */
export const Q01_LAND_END: Record<NewLotOption, number> = { A: 46, B: 79.5, C: 51.5 };
/** The shore link (rex 2026-12-03): a walking and cycling bridge off the quay's south edge, west of the frozen sharing halos
 *  (centre (77, −423)), to the tidal shore at z −368, then a short paved path, level over the shore kerb (−0.05 m, to z −358), down
 *  to the automation hub walk (z −343, y −0.27). The
 *  map's ground there is open bay (layout.ts seaward), so it stands on its own piers; under the east-bay ground residue (R1 handoff)
 *  it reads as a low boardwalk. */
/** 2027→2127 pivot (rex 2026-12-04): the quay moved to the west bay (src/lotPlacement.ts q01), where its land end meets the shore and
 *  the bridge would have run west past a sky-ring pylon (the ring has floated, legless, since 2026-12-04), so the bridge is left out. ponytail: true restores the DECKS-corner quay. */
export const Q01_SHORE_BRIDGE = false;
export const Q01_BRIDGE = { x0: 33, x1: 39, z0: -446, z1: -368, y1: 0, kerbZ: -357, walkZ: -343, walkY: -.24 } as const;

/** The tactile guide line as 0.4 m strips [x0, x1, z0, z1]: from the bridge head along the south side (clear of the lamps at the edge)
 *  and up to the station door. */
export function q01Tactile(option: NewLotOption): [number, number, number, number][] {
  const { z: zc, width } = Q01_QUAY, zn = zc + width / 2, tz = zn - 2.4, tx = Q01_LAND_END[option] + 4, bx = Q01_BRIDGE.x0 + 2.6;
  return [[bx, tx + .2, tz - .2, tz + .2], [tx - .2, tx + .2, zc, tz], [Q01_LAND_END[option] + 1, tx, zc - .2, zc + .2], [bx, bx + .4, tz, zn]];
}

const finishSlab = (root: T.Object3D, mat: FinishMaterial | T.Material, x0: number, x1: number, z0: number, z1: number, y: number) => {
  const mesh = new T.Mesh(new T.BoxGeometry(x1 - x0, .02, z1 - z0), typeof mat === 'string' ? FINISHES[mat] : mat);
  mesh.position.set((x0 + x1) / 2, y + .01, (z0 + z1) / 2); mesh.receiveShadow = true; mesh.name = 'q01-finish';
  root.add(mesh);
};

type Obj = [string, number, number, number]; // name, x, z, yaw (on the quay deck)
type Rect = [number, number, number, number]; // x0, x1, z0, z1
type Route = { path: [number, number][]; count: number };
type Plan = { objects: Obj[]; beds: [number, number, number][]; warm: Rect[]; trees: [number, number, number, Tree['form']][];
  routes: Route[]; waits: [number, number, number, number][] };
const PI = Math.PI, EAST = PI / 2, WEST = -PI / 2, NORTH = PI;
/** Per-station layouts (docs/ART.md, surroundings principles S2/S4/S8): a transit forecourt is lived-in (S2) with a crisp sea wall (S4).
 *  The three stations share the quay but not their entrances, so each forecourt is laid out for its own door and space.
 *  beds: 12 × 3 m seat beds [x, z, trees]; warm: warm-paved zones; waits: [x, z, yaw, count]. Yaw 0 faces +z (south).
 *  routes (rex 2026-12-04, R3): walkers' paths [x, z] in world metres, walked out and back on a lane either side (q01Walkers); the
 *  first always comes off the bridge from the shore to the door. */
export const Q01_PLANS: Record<NewLotOption, Plan> = {
  // A — sky-pod tower: the largest forecourt, a departure square. Pod boards and a queue at the door, a café grove facing the bay
  // to the south-east, kiosks and stalls along the north (service) side, benches on both tower flanks facing the sea.
  A: {
    objects: [
      ['way-sign', 53, -468, EAST], ['way-sign', 53, -484, EAST], ['sign', 60, -471, EAST],
      ['cafe', 86, -455, 0], ['cafe', 92, -457.5, 0], ['cafe', 98, -455, 0], ['cafe', 89, -462, 0], ['cafe', 95, -463, 0],
      ['kiosk', 64, -501, 0], ['kiosk', 74, -501, 0], ['stall', 84, -500.5, 0], ['stall', 90, -500.5, 0],
      ['bench', 16, -499, WEST], ['bench', 16, -452, WEST], ['bench', 24, -498, NORTH], ['bench', 40, -498, NORTH],
      ['crates', 99, -501.5, 0], ['cart', 95, -502, EAST], ['bollard', 92, -497, 0], ['bollard', 96, -497, 0], ['bollard', 100, -497, 0],
      ['bike-rack', 27, -451, 0], ['bike-rack', 45, -451, 0], ['charger', 42, -454, 0], ['way-sign', 31, -452, PI],
    ],
    beds: [[72, -465, 3], [72, -487, 3]], warm: [[47, 56, -487, -465], [80, 101, -466, -449]],
    trees: [[84, -459.5, 8.5, 'round'], [93, -460, 9, 'round'], [100, -459, 8, 'round'], [52, -463, 9, 'columnar'], [52, -489, 9, 'columnar'],
      [58, -503, 6, 'clipped'], [67, -503.5, 6, 'clipped'], [76, -503.5, 6, 'clipped'], [20, -455, 7, 'round'], [22, -503, 7, 'round']],
    routes: [
      { path: [[35.2, -372], [35.2, -450], [36.5, -456], [48, -457.5], [48.5, -471]], count: 9 }, // shore → bridge → door
      { path: [[58, -474.5], [98, -474.5], [98, -492], [58, -492], [58, -474.5]], count: 8 }, // round the seat beds to the café grove
      { path: [[50, -495.5], [13, -495.5], [12.5, -458]], count: 5 }, // the sea walk past the tower's benches
    ],
    waits: [[50, -476, WEST, 7], [90, -459, 0, 6], [12.6, -452.5, WEST, 4], [70, -499, NORTH, 3]],
  },
  // B — hydrofoil canal: the hall fills the quay to x 79.5, so a tight ferry-terminal apron (ticket kiosks, luggage carts, a queue
  // line of bollards at the door, a waiting shelter) and narrow railed walks along both sides of the hall to the bridge and the bay.
  B: {
    objects: [
      ['bollard', 86, -470, 0], ['bollard', 86, -473, 0], ['bollard', 86, -479, 0], ['bollard', 86, -482, 0],
      ['kiosk', 99, -501, 0], ['kiosk', 99, -451, NORTH], ['shelter', 97, -476, WEST], ['way-sign', 86, -462, EAST], ['way-sign', 86, -490, EAST],
      ['cart', 88, -497, EAST], ['cart', 91, -455, WEST], ['cart', 93, -489, 0], ['cafe', 92, -463, 0], ['cafe', 92, -489, 0],
      ['bench', 14, -448, WEST], ['bench', 14, -504, WEST], ['bike-rack', 27, -448, 0], ['charger', 23, -448, 0], ['way-sign', 31, -448.5, PI],
    ],
    beds: [], warm: [[80.5, 90, -501, -451]],
    trees: [[101, -461, 8, 'round'], [101, -491, 8, 'round'], [88, -503.5, 6, 'clipped'], [88, -448.5, 6, 'clipped']],
    routes: [
      { path: [[35.2, -372], [35.2, -448.6], [82, -448.6], [84, -460], [80.6, -472]], count: 10 }, // shore → bridge → south walk → door
      { path: [[80.6, -480], [83.5, -492], [83.5, -503.3], [16, -503.3]], count: 6 }, // door → north walk → the bay rail
    ],
    waits: [[84.5, -476, WEST, 8], [96, -478, WEST, 4], [12.6, -447.9, WEST, 3], [12.6, -504.1, WEST, 2]],
  },
  // C — undersea train: a metro-style gate square under a canopy at the door, commuters' bikes, a shaded tree walk on the wide north
  // flank and a viewing rail on the south flank beside the ramp, where the train climbs out of the bay (track on the wedge's south side).
  C: {
    objects: [
      ['canopy', 57.5, -476, 0], ['way-sign', 64, -462, EAST], ['way-sign', 64, -490, EAST], ['sign', 70, -471, EAST],
      ['bike-rack', 98, -501, EAST], ['bike-rack', 98, -496, EAST], ['bike-rack', 98, -491, EAST], ['charger', 95, -486, 0], ['charger', 95, -466, 0],
      ['kiosk', 82, -501, 0], ['stall', 74, -500.5, 0], ['cafe', 88, -455, 0], ['cafe', 95, -457, 0], ['cafe', 82, -457, 0],
      ['bench', 22, -499, NORTH], ['bench', 32, -499, NORTH], ['bench', 42, -499, NORTH], ['bench', 16, -453, WEST], ['bench', 22, -449, WEST],
      ['bike-rack', 27, -451, 0], ['way-sign', 31, -452, PI],
    ],
    beds: [[76, -464, 2], [76, -488, 2]], warm: [[52.5, 63, -487, -465], [80, 101, -463, -449]],
    trees: [[19, -502.5, 7, 'round'], [27, -503, 7.5, 'round'], [35, -502.5, 7, 'round'], [43, -503, 7.5, 'round'], [19, -496, 6.5, 'round'],
      [35, -496, 6.5, 'round'], [90, -460.5, 8.5, 'round'], [66, -497, 7, 'round'], [88, -497, 7, 'round'], [101, -476, 7, 'columnar']],
    routes: [
      { path: [[35.2, -372], [35.2, -450], [56, -455], [56, -472], [52.5, -475]], count: 9 }, // shore → bridge → under the canopy
      { path: [[66, -474.5], [96, -474.5], [96, -480], [66, -480], [66, -474.5]], count: 7 }, // between the seat beds
      { path: [[56, -484], [60, -490], [58, -497.6], [46, -497.6]], count: 4 }, // round the canopy to the shaded benches
    ],
    waits: [[14, -455, WEST, 7], [56, -476, WEST, 6], [88, -458, 0, 4]],
  },
};

/** Transit-quay surroundings: crisp railed sea wall on every open edge, a stone band along it and warm paving on the forecourt, a
 *  tactile line from the bridge to the door, each station's own forecourt (PLANS), and the bridge to the shore. */
function quayLife(option: NewLotOption) {
  const { x: x0, z: zc, y, depth, width } = Q01_QUAY, x1 = x0 + depth, zs = zc - width / 2, zn = zc + width / 2;
  const root = new T.Group(), kit = new T.Group(), lot = { label: STATION_LABEL }, plan = Q01_PLANS[option], front = Q01_LAND_END[option] + 1;
  root.name = 'q01-quay-life';
  const rail = (ax: number, az: number, bx: number, bz: number, ay: number = y, by: number = y) => {
    const run = Math.hypot(bx - ax, bz - az), g = new T.Group();
    g.position.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); g.rotation.order = 'YZX';
    g.rotation.y = -Math.atan2(bz - az, bx - ax); g.rotation.z = Math.atan2(by - ay, run); kit.add(g);
    const length = Math.hypot(run, by - ay);
    box(g, [length, .08, .1], [0, 1.05, 0], trim, .02);
    box(g, [length, .05, .05], [0, .55, 0], trim, 0);
    for (let i = 0, n = Math.ceil(length / 2.4); i <= n; i++) box(g, [.08, 1.05, .08], [length * (i / n - .5), .52, 0], trim, 0);
  };
  // Sea wall rail on every open edge: the sea line (open where a station meets the water), both sides and the east end; the south
  // side opens for the bridge.
  const gap = EDGE_GAP[option], { x0: bx0, x1: bx1, z0: bz0, z1: bz1, y1: by1 } = Q01_BRIDGE;
  if (gap) { rail(x0 + .3, zs + .3, x0 + .3, gap[0]); rail(x0 + .3, gap[1], x0 + .3, zn - .3); } else rail(x0 + .3, zs + .3, x0 + .3, zn - .3);
  rail(x0 + .3, zs + .3, x1 - .3, zs + .3);
  // Pivot (no bridge): the quay's land end meets the shore, so its east rail opens on the middle 20 m and the south side closes.
  if (Q01_SHORE_BRIDGE) { rail(x1 - .3, zs + .3, x1 - .3, zn - .3); rail(x0 + .3, zn - .3, bx0, zn - .3); rail(bx1, zn - .3, x1 - .3, zn - .3); }
  else { rail(x1 - .3, zs + .3, x1 - .3, zc - 10); rail(x1 - .3, zc + 10, x1 - .3, zn - .3); rail(x0 + .3, zn - .3, x1 - .3, zn - .3); }
  // Ground finishes on the deck: a 3 m stone band inside the sea wall, warm paving over the forecourt, a tactile line to the door.
  finishSlab(root, 'stoneBand', x0, x1, zs, zs + 3, y); finishSlab(root, 'stoneBand', x0, x1, zn - 3, zn, y); finishSlab(root, 'stoneBand', x1 - 3, x1, zs + 3, zn - 3, y);
  if (gap) { finishSlab(root, 'stoneBand', x0, x0 + 3, zs + 3, gap[0], y); finishSlab(root, 'stoneBand', x0, x0 + 3, gap[1], zn - 3, y); }
  else finishSlab(root, 'stoneBand', x0, x0 + 3, zs + 3, zn - 3, y);
  for (const [ax, bx, az, bz] of plan.warm) finishSlab(kit, 'warmPave', ax, bx, az, bz, y);
  // Paving joints every 4.5 m over the forecourt.
  for (let x = front + 4.5; x < x1 - 3; x += 4.5) finishSlab(kit, joint, x - .04, x + .04, zs + 3, zn - 3, y);
  for (let z = zs + 7.5; z < zn - 3; z += 4.5) finishSlab(kit, joint, front, x1 - 3, z - .04, z + .04, y);
  for (const [ax, bx, az, bz] of q01Tactile(option)) finishSlab(root, 'tactile', ax, bx, az, bz, y);
  // Lamps along both sides and the east end, every 14 m, clear of the bridge head.
  const objects: Obj[] = [...plan.objects];
  for (let x = x0 + 6; x < x1 - 4; x += 14) { objects.push(['lamp', x, zs + 1.2, -PI / 2]); if (!Q01_SHORE_BRIDGE || x < bx0 - 2 || x > bx1 + 2) objects.push(['lamp', x, zn - 1.2, PI / 2]); }
  for (const z of [zc - 16, zc + 16]) objects.push(['lamp', x1 - 1.2, z, 0]);
  for (const [x, z] of plan.beds) objects.push(['seat-bed', x, z, 0]);
  objects.forEach(([name, x, z, yaw], k) => kit.add(placeObject(name, x, y, z, yaw, k, lot)));
  // The bridge: deck sloping from the quay to the shore, rails, piers to the bay floor, lamps.
  if (Q01_SHORE_BRIDGE) shoreBridge();
  function shoreBridge() {
  const run = bz1 - bz0, deckAt = (z: number) => y + (by1 - y) * (z - bz0) / run, deck = new T.Mesh(new T.BoxGeometry(bx1 - bx0, .45, Math.hypot(run, by1 - y)), quayTop);
  deck.position.set((bx0 + bx1) / 2, (y + by1) / 2 - .225, (bz0 + bz1) / 2); deck.rotation.x = Math.atan2(y - by1, Math.abs(run)); // tips down towards +z, the shore
  kit.add(deck);
  const lane = new T.Mesh(new T.BoxGeometry(2.2, .02, Math.hypot(run, by1 - y)), cycleLane);
  lane.position.set(bx1 - 1.4, (y + by1) / 2 + .012, (bz0 + bz1) / 2); lane.rotation.x = deck.rotation.x; kit.add(lane);
  rail(bx0 + .2, bz0, bx0 + .2, bz1, y, by1); rail(bx1 - .2, bz0, bx1 - .2, bz1, y, by1);
  // On land: a paved path with kerbs from the bridge foot to the hub walk, its top 2 cm over the shore and the walk.
  const { kerbZ, walkZ, walkY } = Q01_BRIDGE;
  for (const [za, ya, zb, yb] of [[bz1, by1, kerbZ, by1], [kerbZ, by1, walkZ, walkY]]) {
    const path = new T.Mesh(new T.BoxGeometry(bx1 - bx0 - 1, .35, Math.hypot(zb - za, yb - ya)), quayTop);
    path.position.set((bx0 + bx1) / 2, (ya + yb) / 2 - .175, (za + zb) / 2); path.rotation.x = Math.atan2(ya - yb, zb - za); kit.add(path);
  }
  for (let z = bz0 + 10; z < bz1 - 4; z += 12) for (const x of [bx0 + .8, bx1 - .8]) box(kit, [.6, deckAt(z) + 2.6, .6], [x, (deckAt(z) - .45 - 3) / 2, z], quayWall, .05);
  for (let z = bz0 + 8, i = 0; z < bz1; z += 16, i++) kit.add(placeObject('lamp', i % 2 ? bx1 - .3 : bx0 + .3, deckAt(z), z, i % 2 ? PI : 0, 90 + i, lot));
  }
  root.add(...bake(kit));
  const trees: Tree[] = plan.trees.map(([x, z, h, form], i) => ({ x, y, z, h, crown: form === 'clipped' ? 1.6 : 2.1 + rand(i) * .6, form }));
  for (const [x, z, count] of plan.beds) for (let i = 0; i < count; i++)
    trees.push({ x: x + (i - (count - 1) / 2) * (count > 2 ? 4 : 6), y: y + .57, z, h: 7.5 + rand(x + i) * 1.5, crown: 2 + rand(z + i) * .5, form: 'round' });
  plantTrees(root, trees);
  // Travellers waiting at the door, the cafés and the rail; the walkers are q01Walkers.
  const people: Person[] = [];
  let n = 0;
  for (const [x, z, yaw, count] of plan.waits) for (let i = 0; i < count; i++, n++)
    people.push({ x: x + (rand(n) - .5) * 2, y, z: z + (rand(n + 30) - .5) * 1.6, yaw: yaw + (rand(n + 7) - .5) * .6, walk: false });
  placePeople(root, people);
  return root;
}

/** Lane offset either side of a route's centre line, walking speed range (m/s). */
const LANE = .7, SPEED = [1.05, 1.45] as const;
/** Deck height at (x, z): the bridge slopes from the quay down to the shore, everything else is the quay paving. */
export function q01DeckY(x: number, z: number) {
  const { x0, x1, z0, z1, y1 } = Q01_BRIDGE, y = Q01_QUAY.y;
  return x > x0 && x < x1 && z > z0 ? y + (y1 - y) * Math.min(1, (z - z0) / (z1 - z0)) : y;
}
/** One route as a closed walk: out along the lane on its right, back along the other (a thin loop, so walkers turn at the ends). */
export function q01RouteLoop(path: readonly (readonly [number, number])[]) {
  const side = (points: readonly (readonly [number, number])[]) => points.map((p, i) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
    return [p[0] - dz / l * LANE, p[1] + dx / l * LANE] as [number, number]; // right of travel (yaw 0 faces +z)
  });
  const loop = [...side(path), ...side([...path].reverse())];
  const lengths = [0];
  for (let i = 1; i <= loop.length; i++) lengths.push(lengths[i - 1] + Math.hypot(loop[i % loop.length][0] - loop[i - 1][0], loop[i % loop.length][1] - loop[i - 1][1]));
  const total = lengths[lengths.length - 1];
  /** Position and heading at arc length `s` (wrapping). */
  return { loop, total, at(s: number) {
    const d = ((s % total) + total) % total;
    let i = 1;
    while (i < lengths.length - 1 && lengths[i] < d) i++;
    const a = loop[i - 1], b = loop[i % loop.length], u = (d - lengths[i - 1]) / Math.max(1e-6, lengths[i] - lengths[i - 1]);
    return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
  } };
}
/** The forecourt's walkers (rex 2026-12-04, R3): each plan route as a loop, its walkers spread round it at their own pace, on the city
 *  clock so a held review time repeats. Returns the motion, already applied once for the first frame and reduced motion. */
export function q01Walkers(parent: T.Object3D, option: NewLotOption) {
  // Without the shore bridge (pivot), a walk that came over it starts at the quay's south rail instead.
  const edge = Q01_QUAY.z + Q01_QUAY.width / 2 - 1.5;
  const routes = Q01_PLANS[option].routes.map(r => ({ ...q01RouteLoop(Q01_SHORE_BRIDGE ? r.path : r.path.map(([x, z]) => [x, Math.min(z, edge)] as [number, number])), count: r.count }));
  const walkers = routes.flatMap((route, r) => Array.from({ length: route.count }, (_, i) => {
    const k = r * 40 + i;
    return { route, speed: SPEED[0] + (SPEED[1] - SPEED[0]) * rand(k + 300), offset: route.total * (i + rand(k + 340) * .6) / route.count };
  }));
  const crowd = pedestrians(parent, walkers.length, 'q01-walkers'), pose = new T.Object3D();
  pose.scale.setScalar(1.05);
  const motion = (now: number) => {
    walkers.forEach(({ route, speed, offset }, i) => {
      const { x, z, yaw } = route.at(offset + now * speed);
      pose.position.set(x, q01DeckY(x, z), z); pose.rotation.set(0, yaw, 0);
      crowd.set(i, pose); crowd.gait(i, now * speed * 6.5 + i, .45);
    });
    crowd.flush();
  };
  motion(0);
  return motion;
}
