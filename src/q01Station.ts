import * as T from 'three';
import { bake, box, paint, trim } from './cityRig.ts';
import { Q01_QUAY } from './layout.ts';
import { addCityModel } from './modelAssets.ts';
import { placeObject, placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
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
    // glTF has no hidden flag (q12-stations handoff): the drip template and the channel water (the bay's own surface) stay off.
    hide('q12c_drip_stream');
    hide('q12c_water_channel');
    lift('q12c_foam', .05);
  }
}

const TRAIN_URL = new URL('../asset/models/train-2127/train-2127.glb', import.meta.url).href;
const TRAIN_PATH_URL = new URL('../asset/models/q12c-sea-ramp-station-2127/q12c_train_path.json', import.meta.url).href;

/** C's train: the city's train-2127 (the station GLB never contains it) and its path, under the station root in GLB metres; the
 *  Q01-C mover in rotationMotion.ts runs it. */
export async function q01Train(model: T.Object3D) {
  const [, path] = await Promise.all([addCityModel(model, TRAIN_URL, [0, 0, 0]), fetch(TRAIN_PATH_URL).then(response => response.json())]);
  model.userData.q12cTrainPath = path;
}

const quayTop = paint('#d9d4c8', .78), quayWall = paint('#b9b4a8', .86), stepStone = paint('#e3ded3', .7);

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
/** World x of each station's landward end (A's plinth, B's and C's own paving). */
const LAND_END: Record<NewLotOption, number> = { A: 46, B: 78, C: 51.5 };

/** Transit-quay surroundings (docs/ART.md: function- and place-led): a crisp railed sea wall and quay edges with lamps, broad steps down
 *  to the shore ground on the landward end, and there the station forecourt every option shares, since all three are entered from
 *  land: a shuttle shelter and signs, kiosks, bike racks and charging posts under a double row of street trees, with travellers. */
function quayLife(option: NewLotOption) {
  const { x: x0, z: zc, y, depth, width } = Q01_QUAY, x1 = x0 + depth, zs = zc - width / 2, zn = zc + width / 2;
  const root = new T.Group(), kit = new T.Group(), lot = { label: STATION_LABEL };
  root.name = 'q01-quay-life';
  const rail = (ax: number, az: number, bx: number, bz: number) => {
    const length = Math.hypot(bx - ax, bz - az), g = new T.Group();
    g.position.set((ax + bx) / 2, y, (az + bz) / 2); g.rotation.y = -Math.atan2(bz - az, bx - ax); kit.add(g);
    box(g, [length, .08, .1], [0, 1.05, 0], trim, .02);
    box(g, [length, .05, .05], [0, .55, 0], trim, 0);
    for (let i = 0, n = Math.ceil(length / 2.4); i <= n; i++) box(g, [.08, 1.05, .08], [length * (i / n - .5), .52, 0], trim, 0);
  };
  // Sea wall rail along the quay line, open where a station meets the water; the side edges above the shore ground are railed too.
  const gap = EDGE_GAP[option];
  if (gap) { rail(x0 + .3, zs + .3, x0 + .3, gap[0]); rail(x0 + .3, gap[1], x0 + .3, zn - .3); } else rail(x0 + .3, zs + .3, x0 + .3, zn - .3);
  for (const z of [zs + .3, zn - .3]) rail(x0 + .3, z, x1, z);
  // Broad steps down to the shore ground (about 0 m) beyond the landward edge.
  for (let i = 0; i < 6; i++) {
    const from = x1 + i * .55, top = y - (i + 1) * .3;
    box(kit, [x1 + 3.3 - from, top + .5, width], [(from + x1 + 3.3) / 2, (top - .5) / 2, zc], stepStone, 0);
  }
  // Lamps along both side edges, every 14 m.
  const objects: [string, number, number, number, number][] = [];
  for (let x = x0 + 6; x < x1 - 6; x += 14) objects.push(['lamp', x, y, zs + 1.2, -Math.PI / 2], ['lamp', x, y, zn - 1.2, Math.PI / 2]);
  // Forecourt (x 80–100): shuttle shelter facing the shore road, a sign at each entrance, kiosks, bikes and chargers.
  objects.push(['shelter', 98, y, zc, Math.PI / 2], ['way-sign', 84, y, zc - 9, -Math.PI / 2], ['way-sign', 84, y, zc + 9, -Math.PI / 2],
    ['kiosk', 90, y, zs + 6, 0], ['kiosk', 90, y, zn - 6, Math.PI], ['bike-rack', 97, y, zs + 9, Math.PI / 2], ['bike-rack', 97, y, zn - 9, Math.PI / 2],
    ['charger', 100, y, zc - 6, Math.PI / 2], ['charger', 100, y, zc + 6, Math.PI / 2], ['bench', 86, y, zc - 15, 0], ['bench', 86, y, zc + 15, Math.PI],
    ['bollard', 82, y, zc - 4, 0], ['bollard', 82, y, zc, 0], ['bollard', 82, y, zc + 4, 0]);
  objects.forEach(([name, x, oy, z, yaw], k) => kit.add(placeObject(name, x, oy, z, yaw, k, lot)));
  root.add(...bake(kit));
  // Two rows of street trees across the forecourt, clear of the shelter and the entrance axis.
  const trees: Tree[] = [];
  for (const x of [80, 92]) for (let z = zs + 4; z <= zn - 4; z += 8) if (Math.abs(z - zc) > 8) trees.push({ x, y, z, h: 7 + rand(x + z) * 2, crown: 2.3 + rand(z) * .5, form: 'round' });
  plantTrees(root, trees);
  // Travellers: walking between the station and the shelter, a few waiting.
  const people: Person[] = [];
  const entrance = LAND_END[option] + 1;
  for (let i = 0; i < 26; i++) {
    const walk = i < 18, x = walk ? entrance + rand(i) * (98 - entrance) : 95 + rand(i) * 2, z = walk ? zc + (rand(i + 9) - .5) * 14 : zc + (rand(i + 3) - .5) * 5;
    people.push({ x, y, z, yaw: walk ? (i % 2 ? Math.PI / 2 : -Math.PI / 2) + (rand(i + 1) - .5) * .4 : Math.PI / 2, walk });
  }
  placePeople(root, people);
  return root;
}
