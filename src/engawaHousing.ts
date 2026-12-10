// Q03-B 縁側の車の集合住宅 (asset/models/q03b-engawa-car-housing-2127, docs/handoffs/archive/q03b-engawa-car-housing.md): its car motion
// in the city. The building stands on the drawer-housing lot like Q03-A (origin at DRAWER_HOUSING, yaw π), so its front (−Y in
// Blender) faces the loop road's front straight and the drive to the avenue. Five shared egg cars plug into the five sockets; in a
// 60 s loop one car leaves its socket (roof closes, flap folds up), rolls out through its rail gap onto the loop road and up the drive
// to the avenue, and the other comes back down the drive, backs into its socket, lowers its flap as a step and opens its roof into
// a tatami room on the engawa. The second half swaps the two cars, so every loop ends where it began.
// Routes are worked in the GLB's Blender plan (x, y; front −Y) like build_engawa_car_housing.py and set on the nodes as three.js
// local (x, height, −y); a car's yaw turns about the up axis, 0 = front towards −Y (design §5). The loop road (streetKit
// drawerHousingAccess, world offsets negated in x) has its front straight at y −12.5 (6.2 m wide) and the drive leaves its west
// corner (Blender +x) at (34, −17) for the avenue.
import * as T from 'three';
import type { Mesh, Object3D } from 'three';
import { beatClock } from './tourBeat.ts';
import { bake, box, paint } from './cityRig.ts';
import { FINISHES, placeObject, placePeople, plantTrees, type FinishMaterial, type Person, type Tree } from './lotSurroundings.ts';
import { Q03B_TABLES, Q03_TABLE_HALF, q03Ground, tableLift } from './q03Ground.ts';

/** Blender plan point. */
type P = readonly [number, number];
const SOCKET_X = [-14.4, -7.2, 0, 7.2, 14.4] as const;
const PARK_Y = -.5;
const ROOF_OPEN = 24.5 * Math.PI / 180, FLAP_OPEN = 91.75 * Math.PI / 180;
const DECK = .15, ROAD = .034;
/** The drive from the loop road's corner to the avenue (streetKit, x negated), ending where the car leaves the scene. */
const DRIVE: P[] = [[33.4, -20], [31, -27], [23, -37], [18, -50], [20, -64]];

const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
const ease = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); };
const seg = (t: number, t0: number, t1: number) => ease((t - t0) / (t1 - t0));

function catmull(points: readonly P[], steps: number) {
  const out: P[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)], p1 = points[i], p2 = points[i + 1], p3 = points[Math.min(points.length - 1, i + 2)];
    for (let k = i ? 1 : 0; k <= steps; k++) {
      const u = k / steps, u2 = u * u, u3 = u2 * u;
      const f = (a: number, b: number, c: number, d: number) => .5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}

/** A car's way between socket `sx` and the end of the drive, as plan points with arc lengths: out of the socket through its rail
 *  gap, a turn onto `lane` (y) of the loop road, along it to the corner and up the drive. A departing car runs it forwards; an
 *  arriving car runs it backwards, so it backs into its socket with its front still towards the road (design: tail first in). */
export function engawaRoute(sx: number, lane: number) {
  const pts: P[] = [[sx, PARK_Y], [sx, -7.5]];
  const r = -7.5 - lane, cx = sx + r;
  for (let k = 1; k <= 12; k++) { const a = Math.PI + k / 12 * Math.PI / 2; pts.push([cx + r * Math.cos(a), -7.5 + r * Math.sin(a)]); }
  // Along the lane to the corner, then a bezier into the drive.
  const b0: P = [24, lane], b1: P = [30, lane], b2: P = [33.4, lane - 3], b3 = DRIVE[0];
  for (let k = 0; k <= 10; k++) {
    const u = k / 10, w = [(1 - u) ** 3, 3 * u * (1 - u) ** 2, 3 * u * u * (1 - u), u ** 3];
    pts.push([w[0] * b0[0] + w[1] * b1[0] + w[2] * b2[0] + w[3] * b3[0], w[0] * b0[1] + w[1] * b1[1] + w[2] * b2[1] + w[3] * b3[1]]);
  }
  pts.push(...catmull(DRIVE, 8).slice(1));
  const length = [0];
  for (let i = 1; i < pts.length; i++) length.push(length[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = length[length.length - 1];
  /** Car origin, height and yaw at arc length `s` (clamped); the car's front always faces the drive end of the route. */
  const pose = (s: number) => {
    const d = Math.min(total, Math.max(0, s));
    let i = 1;
    while (i < pts.length - 1 && length[i] < d) i++;
    const u = (d - length[i - 1]) / Math.max(1e-6, length[i] - length[i - 1]);
    const x = lerp(pts[i - 1][0], pts[i][0], u), y = lerp(pts[i - 1][1], pts[i][1], u);
    const fx = pts[i][0] - pts[i - 1][0], fy = pts[i][1] - pts[i - 1][1];
    // Deck 0.15 behind the rails, chamfered to the road by y −9.4; the drive climbs 0.12 m to its last point.
    const h = y > -9 ? DECK : y > -9.4 ? lerp(ROAD, DECK, (y + 9.4) / .4) : ROAD + Math.max(0, -17 - y) / 47 * .12;
    // The lane rises to the deck under the boarded ways (src/q03Courts.ts); on the deck the car is up already.
    return { x, y, h: Math.max(h, y < -9 && y > -15.6 ? ROAD + tableLift(x, Q03B_TABLES, Q03_TABLE_HALF) : h), yaw: Math.atan2(fx, -fy) };
  };
  return { pose, total };
}

/** One car's state at loop time `t` for a socket that departs at `leave` and is re-entered at `back` (seconds into the loop). */
export type CarState = { s: number; shown: boolean; roof: number; flap: number; docked: boolean };
const TRAVEL = 12;
export const ENGAWA_LOOP = 60;
/** Socket 5's car leaves at 0 s and starts back at 30 s; socket 1's car starts back at 15 s and leaves at 45 s. Each run takes 12 s,
 *  so departures and arrivals on the drive never overlap (a departing car is off the drive before the other turns into it). */
export function engawaCar(t: number, leave: number, back: number, total: number): CarState {
  const loop = ENGAWA_LOOP, at = (start: number) => ((t - start) % loop + loop) % loop;
  const sinceLeave = at(leave), sinceBack = at(back);
  // Leaving: roof closes (0–1), flap folds up (1–1.5), drives out (2–14). Away until it comes back.
  const away = sinceLeave >= 2 + TRAVEL && sinceLeave < ((back - leave) % loop + loop) % loop;
  if (sinceLeave < 2 + TRAVEL) {
    const s = total * ease((sinceLeave - 2) / TRAVEL);
    return { s, shown: sinceLeave < 2 + TRAVEL - .05, roof: ROOF_OPEN * (1 - seg(sinceLeave, 0, 1)), flap: FLAP_OPEN * (1 - seg(sinceLeave, 1, 1.5)), docked: sinceLeave < 2 };
  }
  if (away) return { s: total, shown: false, roof: 0, flap: 0, docked: false };
  // Coming back: backs down the drive into the socket (0–12), flap lowers (12.5–13), roof opens (13–14.5).
  const s = total * (1 - ease(sinceBack / TRAVEL));
  return { s, shown: true, roof: ROOF_OPEN * seg(sinceBack, TRAVEL + 1, TRAVEL + 2.5), flap: FLAP_OPEN * seg(sinceBack, TRAVEL + .5, TRAVEL + 1), docked: sinceBack >= TRAVEL };
}

/** Prepares the GLB's two moving cars (`q03b_car_in` at socket 1, `q03b_car_out` at socket 5) and returns the city-clock motion. */
export function engawaMotion(model: Object3D) {
  const cars = [
    { name: 'q03b_car_out', socket: 4, leave: 0, back: 30, lane: -11 },
    { name: 'q03b_car_in', socket: 0, leave: 45, back: 15, lane: -14 },
  ].map(car => {
    const node = model.getObjectByName(car.name), roof = model.getObjectByName(`${car.name}_roof`), flap = model.getObjectByName(`${car.name}_flap`);
    const light = model.getObjectByName(`q03b_socket_light_${car.socket + 1}`) as Mesh | undefined;
    return node && roof && flap ? { ...car, node, roof, flap, light, route: engawaRoute(SOCKET_X[car.socket], car.lane) } : undefined;
  });
  if (cars.some(car => !car)) return undefined;
  return (now: number) => {
    const beat = beatClock('Q03B', now), t = ((beat % ENGAWA_LOOP) + ENGAWA_LOOP) % ENGAWA_LOOP;
    for (const car of cars) {
      const { node, roof, flap, light, route, leave, back } = car!;
      const state = engawaCar(t, leave, back, route.total), { x, y, h, yaw } = route.pose(state.s);
      node.visible = state.shown;
      node.position.set(x, h, -y);
      node.rotation.set(0, yaw, 0);
      roof.rotation.set(-state.roof, 0, 0);
      flap.rotation.set(state.flap, 0, 0);
      // The socket lamp shows while its car is plugged in (the GLB's off material is not used: a lot fade owns the finishes).
      if (light) light.visible = state.docked;
    }
  };
}

/** Node names the bake must leave separate (the two moving cars with their roofs and flaps, the two socket lamps). */
export const ENGAWA_MOVING = ['q03b_car_in', 'q03b_car_out', 'q03b_socket_light_1', 'q03b_socket_light_5'] as const;

// ---- surroundings (docs/ART.md Building surroundings; principles S2, S5, S7, S8) ----------------------------------------------------
// A housing block whose ground floor is a shared car porch: lived-in (S2) but residential, not commercial (S7). The engawa itself is the
// forecourt, so the rest answers to how residents reach it and live round it: the block's paving rising to the loop road (src/laneApron.ts) with
// its boarded ways over the lane and sitting platforms (src/q03Courts.ts; one on the road's car-free east stretch, as the cars use it only
// west of socket 1), a residents' kitchen garden and bench on the east strip inside the loop, bikes and a parcel
// locker on the west strip by the drive, and a row of street trees behind. Ground 0 m inside the loop, road 0.034 m,
// outside it the block paving's slope (`engawaGround`).
// Plan coordinates are the GLB's (x, y; front −y); everything is placed in the model's local frame (x, height, −y).
const soil = paint('#6d5a45', .95), kale = paint('#5f8f4e', .9), timberEdge = paint('#a77d55', .8);
const PI = Math.PI;
/** [kit name, plan x, plan y, yaw in plan (0 faces +y, the building)]: converted to the local frame on placement. */
type Obj = readonly [string, number, number, number];
export const ENGAWA_OBJECTS: readonly Obj[] = [
  // Pavement across the road (its boarded ways and platforms: src/q03Courts.ts): a sign to the 縁側 at the drive end.
  ['way-sign', 26.5, -17.4, -PI / 2],
  // East strip (inside the loop, beside the engawa's east end): the kitchen garden's bench and a lamp.
  ['bench', -28.6, 11.5, PI / 2], ['low-light', -27, -6, 0], ['low-light', -27, 3, 0], ['slim-lamp', -30, -7.5, 0],
  // West strip by the drive: bikes under the eave line, a parcel locker, a charging post.
  ['bike-rack', 28.4, 3.5, PI / 2], ['bike-rack', 28.4, 8.5, PI / 2], ['kiosk', 28.6, 13.4, -PI / 2], ['charger', 27.4, -1.5, -PI / 2],
  ['slim-lamp', 30, -7.5, 0],
  // Footpath behind: lamps between the trees.
  ['slim-lamp', -18, 24.4, PI], ['slim-lamp', 6, 24.4, PI], ['slim-lamp', 28, 24.4, PI],
];
/** Ground at a plan point: level inside the loop, the rising block paving outside it (straight sides; nothing stands at the round corners). */
export const engawaGround = q03Ground;
const slab = (root: T.Object3D, mat: FinishMaterial | T.Material, x0: number, x1: number, y0: number, y1: number, h: number) => {
  // Ground finishes (h 0) reach down 0.4 m: the lawn round the loop road dips to −0.35 m, and a thin plate would float over it.
  const depth = .03 + (h ? 0 : .4);
  const mesh = new T.Mesh(new T.BoxGeometry(x1 - x0, depth, y1 - y0), typeof mat === 'string' ? FINISHES[mat] : mat);
  mesh.position.set((x0 + x1) / 2, h + .03 - depth / 2, -(y0 + y1) / 2); mesh.receiveShadow = true; mesh.name = 'engawa-finish';
  root.add(mesh);
};
const rand = (k: number) => { const v = Math.sin(k * 37.7 + 3.1) * 24634.6345; return v - Math.floor(v); };

/** The Q03-B surroundings, in the model's local frame (hung under its root, so they show and fade with it). */
export function engawaSurroundings() {
  const root = new T.Group(), kit = new T.Group(), lot = { label: '縁側の家' };
  root.name = 'engawa-surroundings';
  // East strip: stepping stones from the crossing to the engawa's east end and the garden, three raised kitchen-garden beds.
  slab(root, 'stoneBand', -30.4, -27.2, -8.8, 9, 0);
  for (const y of [-1, 3.6, 8.2]) {
    box(kit, [3.6, .45, 3.2], [-28.8, .225, -y], timberEdge, .04); box(kit, [3.3, .06, 2.9], [-28.8, .44, -y], soil, 0);
    for (let i = 0; i < 6; i++) box(kit, [.5, .32, .5], [-29.9 + (i % 3) * 1.1, .6, -y + (i < 3 ? -.7 : .7)], kale, .2);
  }
  // West strip: a paved pad for the bikes and the locker.
  slab(root, 'stoneBand', 26.6, 30.6, 0, 15.6, 0);
  ENGAWA_OBJECTS.forEach(([name, x, y, yaw], k) => kit.add(placeObject(name, x, engawaGround(x, y), -y, yaw + PI, k, lot)));
  root.add(...bake(kit));
  const trees: Tree[] = [];
  // Lawn trees stand on the terrain (−0.35 m behind the loop road).
  for (let x = -26; x <= 26; x += 8.6) trees.push({ x, y: -.35, z: -27.6, h: 8 + rand(x) * 1.6, crown: 2.4 + rand(x + 3) * .5, form: 'round' });
  trees.push({ x: -29.4, y: -.35, z: -14, h: 7, crown: 2.2, form: 'round' }, { x: 30.4, y: -.35, z: -18.5, h: 6.5, crown: 1.8, form: 'columnar' });
  plantTrees(root, trees);
  // Residents: on the engawa by the open rooms (deck 0.15), crossing, on the pavement benches' side, at the garden and the bikes.
  const people: Person[] = [];
  const at = (x: number, y: number, h: number, facing: number, walk: boolean) => people.push({ x, y: h || engawaGround(x, y), z: -y, yaw: facing + PI, walk });
  [[-9.2, -3.6, 0], [-8.1, -4.4, PI * .8], [-1.2, -5.2, 0], [.8, -4.6, -PI * .7], [5.6, -3.4, 0], [8.6, -5.6, PI * .3], [-13, -6.8, .4],
    [12.5, -7.4, -.6], [-20.5, -5, PI / 2], [20, -4.2, -PI / 2]].forEach(([x, y, f], i) => at(x, y, DECK, f, i % 4 === 3));
  [[-28.6, -5.5, 0], [-28.2, 5.6, PI / 2], [-29.4, 1.2, -PI / 2]].forEach(([x, y, f]) => at(x, y, 0, f, false));
  [[27.4, 6, -PI / 2], [-10, 23.8, PI / 2], [14, 23.6, -PI / 2]].forEach(([x, y, f]) => at(x, y, 0, f, true));
  // Nobody strolls out over the lane: the way across is src/q03Courts.ts's boarded crossing.
  placePeople(root, people, undefined, (_x, z) => -z < -9.3);
  return root;
}
