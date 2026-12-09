// Q09-B reconfigurable hall's court (surroundings-27 Phase B, 2026-12-08; target and prompt: artifacts/surroundings-27). The hall hung 0.35 m over a
// blob of block paving with an orange mat at its door. One court now rises to both doors, takes the hall's own oval in its courses and opens to
// the avenue and, where a leftover lawn lay, to the whole promenade.
// The one future idea is rooms that move: the hall rearranges itself every day, and its sets roll on out of the sea door. The hall's own timber
// floor runs out with them as five tracks laid flush in the stone, and at the end of each stands an open-air room in use: tea, market, dining and
// making; the stage comes and goes.
// World metres, then set into the hall's frame (src/groundKit.ts).
import * as T from 'three';
import { bake, box, dark, paint } from './cityRig.ts';
import { depthIn, drapedPolygon, offsetPath, ribbon, sector, type Height, type P2 } from './drapedGround.ts';
import { curve, groundKit, layer, smooth } from './groundKit.ts';
import { placeObject, placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { drive, laneAt, Q09A_CENTRE, Q09A_OUTLINE, q09aGround, SLOPE } from './q09aCourt.ts';
import { q09Crossing } from './q09Crossing.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';
import { cityLawn } from './siteSurrounds.ts';

const { PI, cos, sin, hypot, min, max, abs } = Math, [CX, CZ] = Q09A_CENTRE;
/** Half axes of the hall's outer wall. */
const A = 23.4, B = 16.7;
/** Metres outside the hall's wall (along the ray from its centre; exact on the axes). */
export const hallDistance = (x: number, z: number) => { const r = hypot(x - CX, z - CZ), k = hypot((x - CX) / A, (z - CZ) / B); return k < 1e-6 ? -B : r - r / k; };
/** Metres from the service drive off the avenue (rex 2026-12-05: the halls keep a road in). */
const lane = (x: number, z: number) => hypot(max(0, -302 - z), max(0, abs(x - laneAt(z)) - 1.9));
/** The ground Q09-B and Q09-C share: `level` round the building, falling 1:14 to the avenue, the promenade and the lawns, and easing down to
 *  the service drive, which lies in it as its own flush surface. */
export function q09Ground(x: number, z: number, level: number) {
  const bay = -.19 - max(0, (x - 23.5) * .3536 + (z + 339.8) * .9354 - 6) * SLOPE; // the promenade east of its bend; its slab runs on a few metres under the court
  return min(max(q09aGround(x, z), bay, -.27, level), drive(z) - .04 + lane(x, z) / 10);
}
/** Cuts the courses and joints off at the drive. */
export const offDrive: Height = (x, z) => lane(x, z) - .12;
/** A pale kerb line round the drive's sides and end. */
export const DRIVE_EDGE: P2[] = [...[-284, -288, -292, -296, -299, -302.1].map((z): P2 => [laneAt(z) - 2.02, z]), ...[-302.1, -299, -296, -292, -288, -286].map((z): P2 => [laneAt(z) + 2.02, z])];
/** The court: level with the hall's floor edge at the wall. */
export const q09bGround = (x: number, z: number) => q09Ground(x, z, .06 - max(0, hallDistance(x, z) - 1.4) * SLOPE);
/** The lawn's one clean edge from the court's east rim to the promenade. */
const LAWN_EDGE = curve([[72.2, -326], [70.6, -333], [64.6, -338], [56.5, -341.4], [50.4, -344.8], [46.6, -348.4]], 30);
/** Q09A_OUTLINE with the sea side between its west corner and (72.2, -329.6) redrawn along `edge`, east end last, and the east side
 *  out to the shed, the garden lawn and the avenue, so no strip of the old paving is left over. */
const west = Q09A_OUTLINE.findIndex(([x, z]) => x === 11.8 && z === -329.6);
export const seaSide = (edge: readonly P2[]): P2[] => [...Q09A_OUTLINE.slice(0, west + 1), [23.5, -339.6], ...edge, [72.2, -334], [75.2, -334], [75.4, -321.8], [86, -317.6], [87.4, -300.4], [84.2, -295.1]];
/** Lawn up to the court's straight west edge, over the wavy strip of old paving that lay between them. */
export function westLawn(root: T.Object3D) {
  const line = Q09A_OUTLINE.slice(24, west + 1), mesh = new T.Mesh(drapedPolygon([...line, ...line.map(([x, z], i): P2 => [x - (i === line.length - 1 ? 1 : 5), z]).reverse()], (x, z) => min(q09aGround(x, z), -.3), .045, 2), cityLawn);
  mesh.receiveShadow = true; root.add(mesh);
}
export const Q09B_OUTLINE = seaSide([...LAWN_EDGE].reverse());

/** The tracks fan out from the sea door; each room stands at the end of its own, its open side away from the hall. */
const DOOR: P2 = [CX, CZ - 13.5];
export type Room = { x: number; z: number; yaw: number };
const room = (x: number, z: number): Room => ({ x, z, yaw: Math.atan2(x - DOOR[0], z - DOOR[1]) });
/** Tea, market, dining, making; then the stage's place. */
export const Q09B_ROOMS: readonly Room[] = [room(32.2, -326.4), room(53.8, -326.4), room(24.6, -317), room(61.4, -317), room(CX, -329.6)];
const DECK = .34; export const ROOM = [8.4, 5.8] as const;
export const Q09B_TREES: P2[] = [[17.5, -283.5], [29, -275.5], [56, -273.8], [71.6, -316], [28.8, -335.6], [53.6, -336], [24.6, -327.6], [62.6, -328.6]];
export const Q09B_TABLES: P2[] = [[32.6, -333.6], [36.2, -337.8], [44.6, -337.4], [58, -333.8], [48.6, -338.4], [51.6, -332.6]];
export const Q09B_ROUTES: Route[] = [
  { path: [[65, -280], [60, -283.4], [52, -279.6], [43.5, -280.6]], count: 8 }, // crossing -> the avenue door
  { path: [[65, -282], [70, -292], [70.4, -306], [67.6, -322], [66.6, -332], [58.4, -338], [47.4, -344], [41.6, -347.8]], count: 11 }, // avenue -> round the east end -> promenade
  { path: [[31, -268], [22.6, -279], [18.5, -292], [18.4, -300], [18.5, -307], [18.4, -320], [14.6, -330]], count: 9 }, // avenue -> west side -> promenade
  { path: [[18, -331], [22.6, -336], [29, -340.6], [34, -341.6], [43, -342], [50, -341.6]], count: 9 }, // along the rooms' garden
];
const court = paint('#c6b79d', .85), course = layer('#d3c5ac', 1), joint = layer('#a89a82', 2), kerb = layer('#e6dfd0', 3), plank = layer('#b98f62', 3), seam = layer('#8f6b47', 4), rail = layer('#4d565c', 5, .9), stripe = layer('#8a857b', 3), soil = layer('#6b6a4c', 4);
const body = paint('#eceae3', .45), boards = paint('#b98f62', .75), tatami = paint('#a9b27a', .95), border = paint('#3f5a4c', .9), timber = paint('#7d5f45', .8), paper = new T.MeshStandardMaterial({ color: '#fbf6e8', emissive: '#ffe9bd', emissiveIntensity: .25, roughness: .9 });
const goods = ['#c8553d', '#d98e32', '#8d9a4b', '#e3c169'].map(c => paint(c, .8)), seat = paint('#b4584a', .9), cloths = ['#afb08a', '#8b9da6', '#cc9779', '#d4b376', '#c08e7c'].map(c => paint(c, .95));
type Sit = [x: number, y: number, z: number, yaw: number];

/** A room on its deck, 8.4 by 5.8 m, local +z the open side with a full-width step. Fills `stand` and `sit` with local places [x, y, z, yaw]. */
function rollingRoom(g: T.Object3D, kind: number, stand: Sit[], sit: Sit[]) {
  const [w, d] = ROOM, D = DECK + .02, X = w / 2 - .2, Z = d / 2 - .2;
  box(g, [w, .14, d], [0, DECK - .07, 0], body, .04); box(g, [w - .6, DECK - .1, d - .6], [0, (DECK - .1) / 2, 0], dark, 0);
  box(g, [w - 1.2, .17, .5], [0, .085, d / 2 + .25], body, .03); box(g, [w - .16, .02, d - .16], [0, DECK + .01, 0], boards, 0);
  for (const x of [-X, X]) for (const z of [-Z, Z]) box(g, [.14, 3, .14], [x, D + 1.5, z], kind === 4 ? body : timber, 0);
  // The roof in the room's own colour, so that each reads from the air; the tea room's is an open timber lattice over half of it.
  if (kind) { const roof = box(g, [w + .9, .08, d + .9], [0, D + 3.16, 0], cloths[kind], 0); roof.rotation.x = .05; for (let i = -1; i < 2; i += 2) box(g, [.5, .03, d + .92], [i * w / 4, D + 3.23, 0], body, 0).rotation.x = .05; }
  else { for (let x = -X; x <= X + .01; x += X / 7) box(g, [.09, .1, d + .7], [x, D + 3.1, 0], timber, 0); box(g, [w / 2, .08, d + .5], [-w / 4, D + 3.2, 0], cloths[0], 0); }
  const table = (x: number, z: number, l: number, deep: number, h: number, m: T.Material = timber) => { box(g, [l, .08, deep], [x, D + h, z], m, .02); box(g, [l - .5, h - .04, .1], [x, D + h / 2, z], dark, 0); };
  if (kind === 0) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { box(g, [1.86, .05, 2.5], [-2.88 + i * 1.92, D + .03, -1.3 + j * 2.56], tatami, 0); box(g, [.05, .056, 2.5], [-3.84 + i * 1.92, D + .03, -1.3 + j * 2.56], border, 0); }
    for (let x = -3; x <= 3; x += 2) { box(g, [1.9, 2.5, .04], [x, D + 1.35, -Z], paper, 0); for (const y of [.7, 1.3, 1.9]) box(g, [1.9, .03, .07], [x, D + y, -Z], timber, 0); }
    for (const x of [-2.2, 1.9]) { box(g, [1.5, .34, .9], [x, D + .2, -.2], timber, .03); for (const u of [-.4, .1, .5]) box(g, [.12, .1, .12], [x + u, D + .42, -.2], body, .02); sit.push([x, D + .14, -1.15, 0], [x - .5, D + .14, .75, PI], [x + .55, D + .14, .75, PI]); }
    stand.push([-.1, D, -.5, PI / 2]); // serving
    for (const x of [-3.2, -1, 3.1]) sit.push([x, D + .06, d / 2 - .2, 0]);
  } else if (kind === 1) {
    table(0, 1.5, 7.4, 1, .92); box(g, [7.4, 2.1, .5], [0, D + 1.05, -Z + .2], boards, .02);
    for (let i = 0; i < 9; i++) { box(g, [.72, .16, .84], [-3.2 + i * .8, D + 1.04, 1.5], boards, 0); for (let j = 0; j < 6; j++) { const f = new T.Mesh(new T.IcosahedronGeometry(.13, 1), goods[(i + (i >> 2)) % 4]); f.position.set(-3.42 + i * .8 + j % 3 * .22, D + 1.17, 1.32 + (j > 2 ? .34 : 0)); g.add(f); } }
    for (let i = 0; i < 6; i++) for (const y of [.6, 1.2, 1.8]) box(g, [.8, .3, .3], [-3 + i * 1.2, D + y, -Z + .55], goods[(i + Math.round(y * 5)) % 4], .04);
    for (const x of [-2.4, .2, 2.5]) stand.push([x, D, .4, 0]); for (const x of [-3, -1.7, -.2, 1.3, 2.9]) stand.push([x, 0, d / 2 + 1 + abs(x) % .5, PI]);
    for (const x of [-3.6, 3.6]) { box(g, [.9, .5, .7], [x, .25, d / 2 + .9], boards, .02); for (let j = 0; j < 4; j++) box(g, [.3, .3, .26], [x - .2 + j % 2 * .4, .62, d / 2 + .75 + (j >> 1) * .3], goods[j], .08); }
  } else if (kind === 2) {
    table(0, .1, 6.6, 1.1, .76, boards); for (let x = -2.8; x < 3; x += .93) { box(g, [.3, .03, .3], [x, D + .82, -.15], body, .01); box(g, [.16, .16, .16], [x + .4, D + .88, .3], goods[Math.round(x + 4) % 4], .04); }
    for (const z of [-.95, 1.15]) { box(g, [6.4, .1, .4], [0, D + .44, z], timber, .02); box(g, [6, .4, .08], [0, D + .2, z], dark, 0); for (let i = 0; i < 5; i++) sit.push([-2.5 + i * 1.25 + (z > 0 ? .3 : 0), D + .5, z, z > 0 ? PI : 0]); }
    box(g, [5, .95, .7], [0, D + .47, -Z + .4], body, .03); stand.push([-1.2, D, -1.55, 0], [1.6, D, -1.55, .4]);
  } else if (kind === 3) {
    for (const x of [-2.4, 1.2]) { table(x, 0, 2.6, 1.3, .86, boards); for (let i = 0; i < 4; i++) box(g, [.3, .22, .3], [x - .9 + i * .6, D + 1.02, i % 2 * .5 - .25], goods[i], .03); stand.push([x - .6, D, 1.1, PI], [x + .7, D, 1.15, PI], [x, D, -1.1, 0]); }
    for (let i = 0; i < 4; i++) box(g, [1.4, 1.8, .06], [-2.7 + i * 1.8, D + 1.4, -Z], cloths[i], 0);
  } else {
    box(g, [w - 1, .3, 2], [0, D + .15, -1.5], timber, .02); box(g, [w - .6, 2.5, .06], [0, D + 1.5, -Z], cloths[4], 0);
    for (const z of [.4, 1.5]) for (let x = -3.2; x < 3.5; x += 1.28) { box(g, [.6, .08, .5], [x, D + .45, z], seat, .03); box(g, [.6, .5, .07], [x, D + .74, z + .26], seat, .03); box(g, [.08, .42, .3], [x, D + .21, z], dark, 0); }
  }
}

/** The court for the placed `hall`, in the hall's own frame. */
export function q09bCourt(hall: T.Object3D) {
  const y = q09bGround, g = groundKit('q09b-court', y), { kit, root, lay } = g, edge: Height = (x, z) => depthIn(Q09B_OUTLINE, x, z);
  lay(Q09B_OUTLINE, court);
  // Courses on the hall's oval, every second one a shade lighter, with cross joints set in bond; a pale kerb where the court meets grass.
  const oval = (d: number, n = 150): P2[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n * PI * 2; return [CX + cos(t) * (A + d), CZ + sin(t) * (B + d)]; });
  const band = (d0: number, d1: number, n?: number): P2[] => [...oval(d1, n), ...oval(d0, n).reverse()], keep: Height = (x, z) => min(edge(x, z) - .3, offDrive(x, z));
  for (let k = 0; k < 24; k++) {
    const d = .5 + k * 1.8;
    if (k % 2) lay(band(d, d + 1.8), course, keep);
    lay(band(d - .03, d + .03), joint, keep, 3);
    const n = Math.round(PI * (A + B + 2 * d) / 3.6);
    for (let i = 0; i < n; i++) { const t = (i + k % 2 / 2) / n * PI * 2, p = (e: number): P2 => [CX + cos(t) * (A + e), CZ + sin(t) * (B + e)]; if (keep(...p(d)) > 0 && keep(...p(d + 1.8)) > 0) lay(ribbon([p(d), p(d + 1.8)], .05), joint, undefined, 4); }
  }
  lay(ribbon(LAWN_EDGE, .45), kerb, undefined, 1); lay(ribbon(DRIVE_EDGE, .24), kerb, undefined, 1);
  g.wall(Q09B_OUTLINE, court, -.6, true);
  q09Crossing((poly, level, m) => kit.add(new T.Mesh(drapedPolygon(poly, () => level, 0, 5), m)), stripe);
  // The tracks: the hall's timber floor carried out flush under each room, two steel rails in it and a pale stone edge.
  const outside: Height = (x, z) => hallDistance(x, z) + .1, people: Person[] = [], seats: Sit[] = [];
  Q09B_ROOMS.forEach(({ x, z, yaw }, k) => {
    const path = [DOOR, [x + sin(yaw) * 2.6, z + cos(yaw) * 2.6]] as P2[], n = hypot(x - DOOR[0], z - DOOR[1]) + 2.6;
    lay(ribbon(path, 3.9), kerb, outside, 1); lay(ribbon(path, 3.5), plank, outside, 1);
    for (let d = 3; d < n; d += .7) { const c: P2 = [DOOR[0] + sin(yaw) * d, DOOR[1] + cos(yaw) * d]; if (outside(...c) > .4) lay(ribbon([[c[0] - cos(yaw) * 1.72, c[1] + sin(yaw) * 1.72], [c[0] + cos(yaw) * 1.72, c[1] - sin(yaw) * 1.72]], .05), seam, undefined, 2); }
    for (const s of [-1.2, 1.2]) lay(ribbon(offsetPath(path, s), .13), rail, outside, 1);
    if (k === 4) return;
    const w = g.at(x, z, yaw), stand: Sit[] = [], sit: Sit[] = [], world = (lx: number, lz: number): P2 => [x + lx * cos(yaw) + lz * sin(yaw), z - lx * sin(yaw) + lz * cos(yaw)];
    rollingRoom(w, k, stand, sit);
    for (const [lx, h, lz, turn] of stand) { const [px, pz] = world(lx, lz); people.push({ x: px, y: h ? w.position.y + h : y(px, pz) + .04, z: pz, yaw: yaw + turn, walk: false }); }
    for (const [lx, h, lz, turn] of sit) { const [px, pz] = world(lx, lz); seats.push([px, w.position.y + h, pz, yaw + turn]); }
  });
  // The garden of the rooms: shade trees with a round seat, tables between the rooms and the promenade.
  const trees: Tree[] = Q09B_TREES.map(([x, z], i) => {
    const ring = i > 3; lay(sector(x, z, 0, 1.45, 0, PI * 2, .4), kerb, undefined, 1); lay(sector(x, z, 0, 1.2, 0, PI * 2, .4), soil, undefined, 1);
    if (ring) for (let j = 0; j < 10; j++) { const a = j / 10 * PI * 2, s = g.at(x + cos(a) * 1.75, z + sin(a) * 1.75, -a + PI / 2); box(s, [1.16, .42, .5], [0, .21, 0], body, .03); box(s, [1.14, .05, .52], [0, .45, 0], boards, .01); if ((j * 7 + i) % 5 < 2) seats.push([x + cos(a) * 1.8, y(x, z) + .5, z + sin(a) * 1.8, PI / 2 - a]); }
    return { x, y: y(x, z) + .03, z, h: ring ? 7.6 : 6.6 + i % 3 * .6, crown: ring ? 3 : 2.3 + i % 2 * .3, form: 'round' };
  });
  Q09B_TABLES.forEach(([x, z], i) => {
    const t = g.at(x, z, i * 1.3); const top = new T.Mesh(new T.CylinderGeometry(.62, .62, .06, 20), body); top.position.y = .74; t.add(top); box(t, [.1, .72, .1], [0, .36, 0], dark, 0); box(t, [.16, .14, .16], [.2, .84, .1], goods[i % 4], .04);
    for (const a of [0, 2.1, 4.2]) { const q = a + i * 1.3, px = x + sin(q) * 1.12, pz = z + cos(q) * 1.12, c = g.at(px, pz, q); box(c, [.46, .44, .46], [0, .22, 0], cloths[i % 4], .05); if ((i * 3 + Math.round(a)) % 4) seats.push([px, y(px, pz) + .48, pz, q + PI]); }
  });
  for (const [x, z] of [[19.4, -311.5], [15.2, -324], [67.6, -330], [58, -339.4], [38, -269.6], [75.4, -298]]) kit.add(placeObject('slim-lamp', x, y(x, z) + .03, z, 0, 0, { label: '' }));
  for (const [x, z, yaw] of [[46.8, -279.8, PI], [40.8, -279.6, PI + .3], [47.8, -320.4, -2.6], [38.2, -320.6, 2.4]]) people.push({ x, y: y(x, z) + .04, z, yaw, walk: false });
  g.finish(); westLawn(root); plantTrees(root, trees); placePeople(root, people, 0); seatPeople(root, seats, 'q09b-seated-people');
  addRotationMotion(root, routeWalkers(root, Q09B_ROUTES, (x, z) => y(x, z) + .04, 'q09b-walkers'));
  // The stage rolls from the door to its place, plays there and goes home (54 s).
  const moving = new T.Group(), parts = new T.Group(), stage = Q09B_ROOMS[4]; rollingRoom(parts, 4, [], []); moving.name = 'q09b-moving-set'; moving.add(...bake(parts)); moving.rotation.y = stage.yaw; root.add(moving);
  const roll = (now: number) => {
    const t = T.MathUtils.euclideanModulo(now, 54), u = smooth((t - 3) / 12) * (1 - smooth((t - 40) / 11)), z = -321.2 + (stage.z + 321.2) * u;
    moving.position.set(stage.x, y(stage.x, z + 1) + .04, z);
  };
  roll(20); addRotationMotion(root, roll);
  return g.under(hall);
}
