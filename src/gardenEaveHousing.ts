// Q03-C 光る軒の庭の集合住宅 (asset/models/q03c-garden-eave-housing-2127, docs/handoffs/archive/q03c-garden-eave-housing.md): its city round
// (rex 2026-12-05). The house stands on the drawer-housing lot like Q03-A (origin at DRAWER_HOUSING, yaw π), its three blocks over the
// loop road's back run, its 60 m timber eave along the front straight. It keeps no cars: when a resident calls one, one bay of the eave
// lights and one of the city's white car pods (car-family-2127 `car_pod`) comes down the drive, stops under the lit bay, takes the
// resident and leaves by a turning bulb at the east end of the front straight, back along the outer lane and up the drive.
// Plan coordinates are the GLB's Blender plan (x, y; front −y), set on the nodes as three.js local (x, height, −y) like the Q03-B
// engawa; the loop road (streetKit drawerHousingAccess, x negated) has its front straight at y −12.5 (6.2 m wide), its east side at
// x −34 and the drive leaving the west corner (x +34) for the avenue. In C the garden folds the loop's sides and back run under lawn.
import * as T from 'three';
import type { Object3D } from 'three';
import { bake, box, paint } from './cityRig.ts';
import { cityLawn } from './siteSurrounds.ts';
import { beatClock } from './tourBeat.ts';
import { FINISHES, placeObject, placePeople, plantFlowers, plantTrees, rand, type Person, type Tree } from './lotSurroundings.ts';
import { Q03C_TABLES, Q03_TABLE_HALF, tableLift } from './q03Ground.ts';

/** Blender plan point. */
type P = readonly [number, number];
const ROAD = .034, PI = Math.PI;
/** Bay 6 (the GLB's lit bay): its centre x and the car's stopping point under it (design: car_pod stopped at (3.0, −10.4)). */
const BAY = 3, STOP: P = [BAY, -10.6];
/** Turning bulb at the end of the east side road (plan x −34): centre and radius of the paving. */
export const BULB = { x: -34, y: 12, r: 6.8 } as const;
/** Inner (arriving) and outer (leaving) lane of the front straight. */
const IN_LANE = -10.6, OUT_LANE = -14.3;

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

/** A smooth route through `points` with arc lengths; `pose(s)` gives the car's plan point, height and yaw (front along the route). */
export function eaveRoute(points: readonly P[]) {
  const pts = catmull(points, 10), length = [0];
  for (let i = 1; i < pts.length; i++) length.push(length[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const total = length[length.length - 1];
  const pose = (s: number) => {
    const d = Math.min(total, Math.max(0, s));
    let i = 1;
    while (i < pts.length - 1 && length[i] < d) i++;
    const u = (d - length[i - 1]) / Math.max(1e-6, length[i] - length[i - 1]);
    const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * u, y = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * u;
    const fx = pts[i][0] - pts[i - 1][0], fy = pts[i][1] - pts[i - 1][1];
    // The drive climbs 0.12 m from y −17 to its end (streetKit); the lane rises at the raised crossings (src/q03Courts.ts). The car pod's nose is its local +z (car-family-2127).
    return { x, y, h: ROAD + Math.max(0, -17 - y) / 47 * .12 + (y < -9 && y > -15.6 ? tableLift(x, Q03C_TABLES, Q03_TABLE_HALF) : 0), yaw: Math.atan2(fx, -fy) };
  };
  return { pose, total };
}

/** Down the drive and along the inner lane to bay 6. */
export const ARRIVE = eaveRoute([[20, -64], [18, -50], [23, -37], [31, -27], [33.2, -19], [31, -13], [24, IN_LANE], [12, IN_LANE], STOP]);
/** From bay 6 on to the east end, up the side road and round the bulb, back along the outer lane and up the drive. */
export const LEAVE = eaveRoute([STOP, [-8, IN_LANE], [-22, IN_LANE - .3], [-30, -9], [-33, -3], [-32.6, 4], [-31.4, 9.5], [-33, 15],
  [-36.6, 15.2], [-38, 11.5], [-36.2, 7], [-35.6, 0], [-35.4, -6], [-32, -12.2], [-24, OUT_LANE], [12, OUT_LANE], [26, OUT_LANE],
  [31.5, -17], [33, -22], [31, -27], [23, -37], [18, -50], [20, -64]]);

/** One call at loop time `t` (s): the bay lights, the car comes (3–15 s), waits while the resident boards (15–21 s) and leaves (21–41 s);
 *  the bay goes dark as it pulls away. */
export const EAVE_LOOP = 48;
const ease = (u: number) => { const v = Math.min(1, Math.max(0, u)); return v * v * (3 - 2 * v); };
export function eaveCall(t: number) {
  const lit = t < 21.5, waiting = t < 18.5;
  if (t < 3) return { lit, waiting, car: undefined };
  if (t < 15) return { lit, waiting, car: ARRIVE.pose(ARRIVE.total * ease((t - 3) / 12)) };
  if (t < 21) return { lit, waiting, car: ARRIVE.pose(ARRIVE.total) };
  if (t < 41) return { lit, waiting, car: LEAVE.pose(LEAVE.total * ease((t - 21) / 20)) };
  return { lit: false, waiting: false, car: undefined };
}

/** Node names the bake must leave separate: bay 6's light band and pick-up spot (lit) and their dark stand-ins. */
export const EAVE_MOVING = ['q03c_bay_light_06', 'q03c_bay_spot_06', 'q03c_bay6_off_light', 'q03c_bay6_off_spot'] as const;

/** Adds bay 6's dark stand-ins (copies of bay 5's off band and spot, moved one bay) and the car, and returns the city-clock motion.
 *  The lot fade owns the finishes, so the motion swaps visibility, never materials. */
export function gardenEaveMotion(model: Object3D, carFamily: Object3D | undefined) {
  const onLight = model.getObjectByName('q03c_bay_light_06'), onSpot = model.getObjectByName('q03c_bay_spot_06');
  const offLight = model.getObjectByName('q03c_bay_light_05')?.clone(), offSpot = model.getObjectByName('q03c_bay_spot_05')?.clone();
  if (!onLight || !onSpot || !offLight || !offSpot) return undefined;
  offLight.position.x = onLight.position.x; offSpot.position.x = onSpot.position.x;
  offLight.name = 'q03c_bay6_off_light'; offSpot.name = 'q03c_bay6_off_spot';
  onLight.parent!.add(offLight, offSpot);
  // The lit bay read faint in daylight on the tour (rex 2026-12-10): an additive copy of the band and spot over them adds light only and
  // shows with them (children of the lit nodes), so the GLB's own finishes stay the lot fade's.
  for (const lit of [onLight, onSpot]) lit.traverse(o => {
    if (!(o instanceof T.Mesh) || o.userData.eaveGlow) return;
    const glow = new T.Mesh(o.geometry, new T.MeshBasicMaterial({ color: 0xffc46a, blending: T.AdditiveBlending, transparent: true, opacity: .85, depthWrite: false, toneMapped: false }));
    glow.userData.eaveGlow = true; glow.renderOrder = 3; glow.castShadow = false;
    o.add(glow);
  });
  // The resident who called stands on bay 6's spot until the car takes them.
  const caller = new T.Group(); caller.name = 'q03c-caller';
  placePeople(caller, [{ x: BAY - .4, y: .15, z: 8.6, yaw: PI, walk: false }]);
  model.add(caller);
  let car: Object3D | undefined;
  const pod = carFamily?.getObjectByName('car_pod');
  if (pod) {
    car = pod.clone(); car.name = 'q03c-car-pod'; car.position.set(0, 0, 0);
    car.traverse(o => { if (o instanceof T.Mesh) { o.castShadow = true; o.receiveShadow = true; } });
    model.add(car);
  }
  return (now: number) => {
    const beat = beatClock('Q03C', now), t = ((beat % EAVE_LOOP) + EAVE_LOOP) % EAVE_LOOP, state = eaveCall(t);
    onLight.visible = onSpot.visible = state.lit;
    offLight.visible = offSpot.visible = !state.lit;
    caller.visible = state.waiting;
    if (!car) return;
    car.visible = !!state.car;
    if (state.car) { car.position.set(state.car.x, state.car.h, -state.car.y); car.rotation.set(0, state.car.yaw, 0); }
  };
}

// ---- surroundings (docs/ART.md Building surroundings; principles S2, S3, S5, S6, S8) ------------------------------------------------
// Housing in its own garden (S6: lived-in at the street, garden behind). The eave and its boarding platform are the street front, so the
// garden starts at the platform's back edge: lawn folds the loop road's sides and back run (C keeps no cars, so only the front straight,
// the drive and a turning bulb on the east side road stay paved), a stone path runs from the platform to the passage through the centre
// block and crosses to the two wings, the −X wing's tool room opens onto a residents' kitchen garden, the +X side keeps open lawn with
// fruit trees for children, and a row of trees shades the back deck. Ground 0 m, road 0.034 m, lawn 0.07 m (over the folded road).
const LAWN = .07, PATH = .09;
const bedBody = paint('#e9e6dc', .7), bulbPaving = paint('#e2d7c1', .7), soil = paint('#6d5a45', .95), crop = paint('#5f8f4e', .9), timberEdge = paint('#a77d55', .8);
const plate = (root: T.Object3D, mat: T.Material, x0: number, x1: number, y0: number, y1: number, top: number, depth: number) => {
  const mesh = new T.Mesh(new T.BoxGeometry(x1 - x0, depth, y1 - y0), mat);
  mesh.position.set((x0 + x1) / 2, top - depth / 2, -(y0 + y1) / 2); mesh.receiveShadow = true; mesh.name = 'q03c-garden-ground';
  root.add(mesh);
};
/** A lawn bed: a pale body from below the ground to `LAWN` with the city's lawn on top (uvs in metres / 32, as the ground round it). */
const lawnBed = (root: T.Object3D, x0: number, x1: number, y0: number, y1: number) => {
  plate(root, bedBody, x0, x1, y0, y1, LAWN - .01, .44);
  const top = new T.PlaneGeometry(x1 - x0, y1 - y0).rotateX(-PI / 2).translate((x0 + x1) / 2, LAWN + .004, -(y0 + y1) / 2);
  const pos = top.attributes.position, uv = top.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, pos.getX(i) / 32, pos.getZ(i) / 32);
  const mesh = new T.Mesh(top, cityLawn); mesh.receiveShadow = true; mesh.name = 'q03c-garden-lawn'; root.add(mesh);
};
/** [kit name, plan x, plan y, yaw in plan (0 faces +y, the house)]. */
type Obj = readonly [string, number, number, number];
const OBJECTS: readonly Obj[] = [
  // Benches along the front garden path and on the +X lawn, facing the lawn; low lights along the path.
  ['bench', 5, 1.5, -PI / 2], ['bench', -5, 1.5, PI / 2], ['bench', 18, -2.5, 0], ['bench', 24, 2, -PI / 2],
  ['low-light', 2, -4, 0], ['low-light', -2, 4.5, 0], ['low-light', 2, 10, 0], ['low-light', -14, 2, 0], ['low-light', 14, 2, 0],
  // Bikes by the lobby side (−X of the passage), a pergola over the kitchen garden's seat.
  ['bike-rack', -8, 11, 0], ['pergola', -27.5, -1, PI / 2],
  // Back garden: a bench at each end of the deck.
  ['bench', -11.5, 28.5, PI], ['bench', 11.5, 28.5, PI],
];

/** The Q03-C surroundings, in the model's local frame (hung under its root, so they show and fade with it). */
export function gardenEaveSurroundings() {
  const root = new T.Group(), kit = new T.Group(), lot = { label: '光る軒の庭' };
  root.name = 'q03c-garden-surroundings';
  const stone = FINISHES.stoneBand, kerb = FINISHES.seamLight;
  // Lawn over the house plot, the loop's +X side (y > −6, past the drive's corner) and the −X side beyond the bulb.
  lawnBed(root, -30.9, 30.9, -6, 31);
  lawnBed(root, 30.9, 37.4, -6, 22.4);
  lawnBed(root, -37.4, -30.9, BULB.y + BULB.r, 22.4);
  // Kerbs where the lawn meets the road: across the +X side's cut, along the east side road and the bulb, across the −X side beyond it.
  plate(kit, kerb, 30.9, 37.4, -6.25, -6, .14, .5);
  plate(kit, kerb, -31.15, -30.9, -6, BULB.y + BULB.r, .14, .5);
  plate(kit, kerb, -37.4, -30.9, BULB.y + BULB.r, BULB.y + BULB.r + .25, .14, .5);
  // The turning bulb, paved like the loop road and laid just over it.
  const bulb = new T.Mesh(new T.CircleGeometry(BULB.r, 48).rotateX(-PI / 2), bulbPaving);
  bulb.position.set(BULB.x, .05, -BULB.y); bulb.receiveShadow = true; bulb.name = 'q03c-turning-bulb';
  Object.assign(bulbPaving, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  root.add(bulb);
  // Paths: platform → passage, a cross path to the wings' doors, stepping out to the +X lawn; the back deck reaches the rear path.
  plate(root, stone, -1.3, 1.3, -6, 15, PATH, .1);
  plate(root, stone, -20, 20, 2.6, 4.6, PATH, .1);
  plate(root, stone, -1.3, 1.3, 27, 31, PATH, .1);
  // Kitchen garden beside the −X wing's tool room: six raised beds with crops.
  for (const [x, y] of [[-24, -3.5], [-19.5, -3.5], [-15, -3.5], [-24, 0], [-19.5, 0], [-15, 0]] as const) {
    box(kit, [3.8, .45, 2.6], [x, .225, -y], timberEdge, .04); box(kit, [3.5, .06, 2.3], [x, .44, -y], soil, 0);
    for (let i = 0; i < 6; i++) box(kit, [.5, .32, .5], [x - 1.2 + (i % 3) * 1.2, .6, -y + (i < 3 ? -.55 : .55)], crop, .2);
  }
  OBJECTS.forEach(([name, x, y, yaw], k) => kit.add(placeObject(name, x, LAWN, -y, yaw + PI, k, lot)));
  root.add(...bake(kit));
  // Trees: small fruit trees in the front garden (clear of the eave, under the wings' terraces), a row behind the back terraces.
  const trees: Tree[] = [];
  for (const [x, y] of [[-8, -3], [9, -3.5], [14, 6], [20, 7.5], [26, -2], [-11, 7], [-27, 5], [27, 9.5]] as const)
    trees.push({ x, y: LAWN, z: -y, h: 5 + rand(x + y) * 1.4, crown: 1.9 + rand(x) * .4, form: 'round' });
  for (let x = -26; x <= 26; x += 6.5) if (Math.abs(x) > 9) trees.push({ x, y: LAWN, z: -30, h: 7 + rand(x) * 1.2, crown: 2.2, form: 'round' });
  plantTrees(root, trees);
  // Flowers along the platform's back edge and round the kitchen garden.
  const dots: [number, number, number, number][] = [];
  for (let i = 0; i < 120; i++) { const x = -29 + i * .49; if (Math.abs(x) > 1.6) dots.push([x, LAWN, 5.6 - rand(i) * .5, i]); }
  for (let i = 0; i < 40; i++) dots.push([-27 + rand(i + 9) * 15, LAWN, 5.5 - rand(i + 3) * .4 - 5.5 * (i % 2), i + 2]);
  plantFlowers(root, dots);
  // Residents: in the kitchen garden, children on the +X lawn, on the path and benches, on the deck.
  const people: Person[] = [];
  const at = (x: number, y: number, h: number, facing: number, walk: boolean) => people.push({ x, y: h, z: -y, yaw: facing + PI, walk });
  [[-21.7, -1.8, PI / 2], [-17.2, 1.7, -PI / 2], [-26, -6.8, 0]].forEach(([x, y, f]) => at(x, y, LAWN, f, false));
  [[19, 3, PI * .3], [21.5, 4.2, -PI * .6], [17, 5.6, PI], [23, -1, 0]].forEach(([x, y, f], i) => at(x, y, LAWN, f, i % 2 === 0));
  [[0, -1, 0], [.6, 8, PI], [-10, 3.6, PI / 2], [11, 3.4, -PI / 2]].forEach(([x, y, f]) => at(x, y, PATH, f, true));
  [[-5, 27.8, PI], [4, 28.6, 0], [6.5, 27.2, PI * .8]].forEach(([x, y, f], i) => at(x, y, .16, f, i === 1));
  // On the platform, away from bay 6: residents walking under the eave.
  [[-18, -8, PI / 2], [14, -7.6, -PI / 2]].forEach(([x, y, f]) => at(x, y, .15, f, true));
  // Nobody strolls out over the lane (the caller has the car pod come to them).
  placePeople(root, people, undefined, (x, z) => -z < -9.2);
  return root;
}
