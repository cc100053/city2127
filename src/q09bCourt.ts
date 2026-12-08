// Q09-B reconfigurable hall's court (surroundings-27 Phase B, 2026-12-08; target and prompt: artifacts/surroundings-27). The hall hung 0.35 m over a
// blob of block paving with an orange mat at its door. One court now rises to both doors, takes the hall's own oval in its courses and opens to
// the avenue and, where a leftover lawn lay, to the whole promenade.
// The one future idea is rooms that move: the hall rearranges itself every day, and its sets roll on out of the sea door on rails laid flush in
// the stone. A tea room and a market counter stand out on the court today, people simply step up and sit down; a third set comes and goes.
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
  const bay = -.19 - max(0, (x - 23.5) * .3536 + (z + 339.8) * .9354) * SLOPE; // the promenade east of its bend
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

/** The rails: a loop out of the sea door, along the promenade and back, and a siding down its middle. */
const DOOR: P2 = [CX, CZ - 14];
export const Q09B_LOOP = curve([DOOR, [42.6, -320], [38.6, -327.4], [30, -331.6], [22.6, -331.4], [21, -333.6], [25.4, -337], [35.6, -342.4], [44, -343.8], [49.4, -339], [49, -331], [44.6, -324], [43.2, -319], DOOR], 120);
export const Q09B_SIDING = curve([DOOR, [43, -320], [42.8, -327], [40.4, -334.4], [38.6, -338]], 40);
const GAUGE = 2.2;
/** Wagons standing out today: how far along the loop. */
export const Q09B_WAGONS = [.3, .735] as const;
const DECK = .34, WAGON = [6.2, 4] as const;
export const along = (path: readonly P2[], u: number) => {
  const d = [0]; for (let i = 1; i < path.length; i++) d.push(d[i - 1] + hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  const s = min(.9999, max(0, u)) * d[d.length - 1], i = d.findIndex(v => v > s), [a, b] = [path[i - 1], path[i]], k = (s - d[i - 1]) / (d[i] - d[i - 1]);
  return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) };
};
export const Q09B_ROUTES: Route[] = [
  { path: [[65, -280], [60, -283.4], [52, -279.6], [43.5, -280.6]], count: 8 }, // crossing -> the avenue door
  { path: [[65, -282], [70.4, -292], [70.4, -306], [65, -318], [57.4, -325], [56.4, -334], [54.4, -339.8], [49.4, -344.2], [43.4, -349.6]], count: 9 }, // avenue -> round the east end -> promenade
  { path: [[31, -268], [22.6, -279], [18.5, -292], [18.4, -300], [18.5, -307], [18.6, -320], [13.8, -331]], count: 8 }, // avenue -> west side -> promenade
];
const court = paint('#b4afa4', .85), course = layer('#bcb7ac', 1), joint = layer('#989387', 2), kerb = layer('#d8d2c6', 3), rail = layer('#4d565c', 4, .9), slot = layer('#85847e', 3, .9), stripe = layer('#8a857b', 3), soil = layer('#6b6a4c', 3);
const body = paint('#eceae3', .45), boards = paint('#a98a66', .75), tatami = paint('#a9b27a', .95), border = paint('#3f5a4c', .9), timber = paint('#7d5f45', .8), paper = new T.MeshStandardMaterial({ color: '#fbf6e8', emissive: '#ffe9bd', emissiveIntensity: .25, roughness: .9 });
const goods = ['#c8553d', '#d98e32', '#8d9a4b', '#e3c169'].map(c => paint(c, .8)), cloth = paint('#4d6f8c', .95), seat = paint('#b4584a', .9);

/** A set's wagon: a deck 0.34 m up over a recessed plinth, one long side with a full-width step. Local z runs along the rails. */
function wagon(g: T.Object3D) {
  const [l, w] = WAGON;
  box(g, [w, .14, l], [0, DECK - .07, 0], body, .04); box(g, [w - .5, DECK - .1, l - .5], [0, (DECK - .1) / 2, 0], dark, 0);
  box(g, [.5, .17, l - 1.2], [w / 2 + .25, .085, 0], body, .03); box(g, [w - .16, .02, l - .16], [0, DECK + .01, 0], boards, 0);
}
function teaRoom(g: T.Object3D) {
  wagon(g);
  for (let i = 0; i < 2; i++) for (let j = 0; j < 3; j++) { box(g, [1.6, .05, 1.74], [-.86 + i * 1.66, DECK + .045, -1.8 + j * 1.8], tatami, 0); for (const s of [-.8, .8]) box(g, [.05, .055, 1.74], [-.86 + i * 1.66 + s, DECK + .045, -1.8 + j * 1.8], border, 0); }
  for (const z of [-2.9, 2.9]) for (const x of [-1.85, 1.85]) box(g, [.11, 2.3, .11], [x, DECK + 1.15, z], timber, 0);
  for (const x of [-1.85, 1.85]) box(g, [.11, .13, 6], [x, DECK + 2.32, 0], timber, 0);
  for (let z = -2.9; z < 3; z += .58) box(g, [3.9, .07, .07], [0, DECK + 2.42, z], timber, 0);
  for (const z of [-1.95, 0, 1.95]) { box(g, [.03, 1.9, 1.8], [-1.85, DECK + 1.1, z], paper, 0); for (const y of [.6, 1.1, 1.6]) box(g, [.05, .03, 1.8], [-1.85, DECK + y, z], timber, 0); }
  box(g, [.7, .28, 1.1], [.1, DECK + .2, 0], timber, .02); for (const z of [-.3, .25]) box(g, [.1, .08, .1], [.1, DECK + .38, z], body, .02);
}
function marketRoom(g: T.Object3D) {
  wagon(g);
  box(g, [.75, .9, 5], [.7, DECK + .45, 0], timber, .03); box(g, [.5, 1.9, 5], [-1.6, DECK + .95, 0], boards, .02);
  for (let i = 0; i < 7; i++) { box(g, [.62, .14, .6], [.7, DECK + .97, -2.1 + i * .7], boards, 0); for (let j = 0; j < 4; j++) { const f = new T.Mesh(new T.IcosahedronGeometry(.11, 1), goods[(i + (j >> 1)) % 4]); f.position.set(.56 + j % 2 * .28, DECK + 1.08, -2.22 + i * .7 + (j > 1 ? .24 : 0)); g.add(f); } }
  for (const z of [-2.9, 2.9]) for (const x of [-1.85, 1.6]) box(g, [.08, 2.5, .08], [x, DECK + 1.25, z], body, 0);
  const awning = box(g, [4.2, .06, 6.2], [0, DECK + 2.6, 0], cloth, 0); awning.rotation.z = -.07;
}
function stageRoom(g: T.Object3D) {
  wagon(g);
  for (const z of [1, 1.9, 2.7]) for (const x of [-1.2, 0, 1.2]) { box(g, [.6, .08, .5], [x, DECK + .45, z], seat, .03); box(g, [.6, .5, .07], [x, DECK + .74, z + .25], seat, .03); box(g, [.08, .42, .3], [x, DECK + .21, z], dark, 0); }
  box(g, [3.4, .22, 1.9], [0, DECK + .12, -1.9], timber, .02); for (const x of [-1.75, 1.75]) box(g, [.1, 2.6, .1], [x, DECK + 1.3, -2.8], body, 0); box(g, [3.6, .1, .1], [0, DECK + 2.6, -2.8], body, 0); box(g, [3.3, 2.2, .05], [0, DECK + 1.45, -2.82], cloth, 0);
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
  // Rails: two steel strips and the dark slot beside each, flush in the courses. They start under the hall's door sill.
  const outside: Height = (x, z) => hallDistance(x, z) + .1;
  for (const path of [Q09B_LOOP, Q09B_SIDING]) for (const s of [-1, 1]) { const line = offsetPath(path, s * GAUGE / 2); lay(ribbon(line, .3), slot, outside, 1); lay(ribbon(line, .12), rail, outside, 1); }
  const people: Person[] = [], seats: [number, number, number, number][] = [];
  Q09B_WAGONS.forEach((u, k) => {
    const { x, z, yaw } = along(Q09B_LOOP, u), w = g.at(x, z, yaw + (k ? 0 : PI)), world = (lx: number, lz: number): P2 => [x + lx * cos(w.rotation.y) + lz * sin(w.rotation.y), z - lx * sin(w.rotation.y) + lz * cos(w.rotation.y)];
    (k ? marketRoom : teaRoom)(w);
    const stand = (lx: number, lz: number, turn: number, up = true) => { const [px, pz] = world(lx, lz); people.push({ x: px, y: up ? w.position.y + DECK + .02 : y(px, pz) + .04, z: pz, yaw: w.rotation.y + turn, walk: false }); };
    if (k) { stand(-.5, -1, PI / 2); stand(-.6, 1.3, PI / 2); stand(2.9, -1.2, -PI / 2, false); stand(3, .2, -PI / 2, false); stand(2.9, 1.8, -PI / 2, false); }
    else { for (const [lx, lz, turn] of [[.1, -1.35, 0], [.1, 1.35, PI], [1.75, -2, PI / 2], [1.75, 1.4, PI / 2]]) { const [px, pz] = world(lx, lz); seats.push([px, w.position.y + DECK + (lx > 1 ? .06 : .16), pz, w.rotation.y + turn]); } stand(3.2, .4, -PI / 2, false); }
  });
  // Shade trees in round openings, clear of the rails and the ways; lamps along the edges.
  const trees: Tree[] = ([[17.5, -283.5], [29, -275.5], [56, -273.8], [69.4, -314.6], [31, -323], [57, -331.4]] as P2[]).map(([x, z], i) => { lay(sector(x, z, 0, 1.45, 0, PI * 2, .4), kerb, undefined, 1); lay(sector(x, z, 0, 1.2, 0, PI * 2, .4), soil, undefined, 1); return { x, y: y(x, z) + .03, z, h: 6.6 + i % 3 * .6, crown: 2.3 + i % 2 * .3, form: 'round' }; });
  for (const [x, z] of [[19.4, -311.5], [15.2, -324], [67.6, -330], [58, -339.4], [38, -269.6], [75.4, -298]]) kit.add(placeObject('slim-lamp', x, y(x, z) + .03, z, 0, 0, { label: '' }));
  for (const [x, z, yaw] of [[29, -326, .4], [46.8, -279.8, PI], [40.8, -279.6, PI + .3], [58.6, -322, 2]]) people.push({ x, y: y(x, z) + .04, z, yaw, walk: false });
  g.finish(); westLawn(root); plantTrees(root, trees); placePeople(root, people); seatPeople(root, seats, 'q09b-seated-people');
  addRotationMotion(root, routeWalkers(root, Q09B_ROUTES, (x, z) => y(x, z) + .04, 'q09b-walkers'));
  // The third set rolls from half out of the door down the siding, waits there and goes home (54 s).
  const moving = new T.Group(), parts = new T.Group(); stageRoom(parts); moving.name = 'q09b-moving-set'; moving.add(...bake(parts)); root.add(moving);
  const roll = (now: number) => {
    const t = T.MathUtils.euclideanModulo(now, 54), u = smooth((t - 4) / 13) * (1 - smooth((t - 34) / 13)), { x, z, yaw } = along(Q09B_SIDING, .2 + .66 * u), h = y(x, z - .5) + .04;
    moving.position.set(x, max(h, hallDistance(x, z) < 3 ? .1 : h), z); moving.rotation.y = yaw;
  };
  roll(20); addRotationMotion(root, roll);
  return g.under(hall);
}
