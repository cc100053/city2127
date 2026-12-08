// Q09-C airship shelf's floor (surroundings-27 Phase B, 2026-12-08; target and prompt: artifacts/surroundings-27). The frame stood on an orange
// mat in a blob of block paving, 0.35 m over the ground at its feet. One stone floor now lies level under the frame, takes its 10 m bays as its
// own grid and runs on to the avenue and the promenade.
// The one future idea is delivery from the sky: the bay lines mark out room-sized plots on the sea side. One of the shelf's own rooms stands
// on a plot as today's shop, another is yesterday's tea house, the plot under the airship is kept clear inside a line of light, the free one is a place to sit and meet.
// World metres, then set into the shelf's frame (src/groundKit.ts).
import * as T from 'three';
import { box, paint } from './cityRig.ts';
import { depthIn, drapedPolygon, ribbon, sector, type Height, type P2 } from './drapedGround.ts';
import { glowLayer, groundKit, layer } from './groundKit.ts';
import { placeObject, placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { Q09A_CENTRE, SLOPE } from './q09aCourt.ts';
import { DRIVE_EDGE, offDrive, q09Ground, seaSide, westLawn } from './q09bCourt.ts';
import { q09Crossing } from './q09Crossing.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';

const { PI, hypot, max, abs, sin } = Math, [CX, CZ] = Q09A_CENTRE;
/** Half size of the level floor under the frame and its legs. */
const HALF = [25, 16.4] as const, BAY = 10, SEA = -334;
export const q09cGround = (x: number, z: number) => q09Ground(x, z, -.03 - hypot(max(0, abs(x - CX) - HALF[0]), max(0, abs(z - CZ) - HALF[1])) * SLOPE);
/** The sea edge runs along the grid; at the first bay line it turns down to the promenade. */
const LAWN_EDGE: P2[] = [[33, -343.2], [33, SEA], [72.2, SEA]];
export const Q09C_OUTLINE = seaSide(LAWN_EDGE.slice(0, 2));
/** Plot centres on the sea side, one per bay: [0] under the airship's drop is the clear one. */
const PZ = -325, PLOT = 4.3;
export const Q09C_PLOTS: P2[] = [[38, PZ], [48, PZ], [28, PZ], [58, PZ]];
export const Q09C_TABLES: P2[] = [[26.2, -326.6], [29.8, -326.2], [26.4, -323], [30, -322.8], [64.6, -327.6], [64.8, -324], [64.4, -321]];
const SEATS: [number, number][] = [[37.5, SEA + 1.1], [46, SEA + 1.1], [54.5, SEA + 1.1], [63, SEA + 1.1]];
export const Q09C_ROUTES: Route[] = [
  { path: [[65, -282], [69.8, -290], [70.6, -306], [69.6, -318.4], [68, -329], [63.4, -331], [58, -331]], count: 8 }, // crossing -> east end -> the shop
  { path: [[31, -268], [22.6, -279], [19.4, -287], [19.2, -306], [20.6, -319], [21.6, -331], [26, -340]], count: 9 }, // avenue -> west end -> promenade
  { path: [[28, -341], [23, -332], [21.4, -320], [33, -317.8], [53, -317.6], [65, -317.8], [69.8, -322], [70, -330]], count: 7 }, // promenade -> between the plots and the arches
  { path: [[44, -272], [43, -281], [43, -290], [43, -310], [43, -318]], count: 6 }, // avenue -> through the arches -> the plots
];
const floor = paint('#c4b8a2', .85), shade = layer('#cfc4b0', 1), joint = layer('#a79b86', 2), bay = layer('#eae4d6', 3), plot = layer('#8fa5a8', 3), edge = layer('#f6f2e8', 4), kerb = layer('#d8d2c6', 4), mark = layer('#3f5560', 5, .9), glow = glowLayer('#ffc14d', 6, .9), stripe = layer('#8a857b', 3), soil = layer('#6b6a4c', 4);
const canvas = paint('#e7b25a', .95), stone = paint('#d8cfbf', .85), timber = paint('#94765a', .85), white = paint('#eceae3', .5), goods = ['#c8553d', '#d98e32', '#5f8a86', '#e3c169'].map(c => paint(c, .8));

/** The floor for the placed `shelf`, in the shelf's own frame. Call it before the shelf is baked: the shop is a copy of one of its rooms. */
export function q09cCourt(shelf: T.Object3D) {
  const y = q09cGround, g = groundKit('q09c-court', y), { kit, root, lay } = g, keep: Height = (x, z) => Math.min(depthIn(Q09C_OUTLINE, x, z) - .02, offDrive(x, z));
  lay(Q09C_OUTLINE, floor);
  // Stone on the frame's grid: every second bay a shade lighter, slabs 2.5 by 1.25 m in bond, the bay lines pale and unbroken.
  const line = (a: P2, b: P2, w: number, m: T.Material) => lay(ribbon([a, b], w), m, keep, 2);
  for (let i = -4; i < 5; i++) for (let j = -5; j < 5; j++) if ((i + j) % 2) { const x = CX + i * BAY, z = CZ + j * BAY; lay([[x, z], [x + BAY, z], [x + BAY, z + BAY], [x, z + BAY]], shade, keep); }
  for (let z = CZ - 50, k = 0; z < CZ + 50; z += 1.25, k++) {
    line([CX - 42, z], [CX + 46, z], .04, joint);
    for (let x = CX - 40 + k % 2 * 1.25; x < CX + 45; x += 2.5) if (keep(x, z) > 0 && keep(x, z + 1.25) > 0) lay(ribbon([[x, z], [x, z + 1.25]], .04), joint, undefined, 4);
  }
  for (let i = -4; i <= 4; i++) line([CX + i * BAY, CZ - 50], [CX + i * BAY, CZ + 50], .3, bay);
  for (let j = -4; j <= 4; j++) line([CX - 42, CZ + j * BAY], [CX + 46, CZ + j * BAY], .3, bay);
  lay(ribbon(LAWN_EDGE, .4), kerb); lay(ribbon(DRIVE_EDGE, .24), kerb, undefined, 1);
  g.wall(Q09C_OUTLINE, floor, -.6, true);
  q09Crossing((poly, level, m) => kit.add(new T.Mesh(drapedPolygon(poly, () => level, 0, 5), m)), stripe);
  // The plots, a delivery grid seen from the air: blue-grey slabs the size of a room in a broad white line, strong corner marks. The clear one
  // has its whole line lit and a cross where the hook comes down.
  Q09C_PLOTS.forEach(([x, z], k) => {
    const c = (u: number, v: number): P2 => [x + u * PLOT, z + v * PLOT], ring = (q: number): P2[] => [c(-q, -q), c(q, -q), c(q, q), c(-q, q), c(-q, -q)];
    lay([c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)], plot); lay(ribbon(ring(1), .42), edge);
    for (const u of [-1, 1]) for (const v of [-1, 1]) { lay(ribbon([c(u * .62, v), c(u, v), c(u, v * .62)], .34), mark); const [a, b] = c(u * .86, v * .86); lay(sector(a, b, 0, .16, 0, PI * 2, .1), glow, undefined, 1); }
    if (!k) { lay(ribbon(ring(.86), .24), glow); for (const [a, b] of [[c(-.3, 0), c(.3, 0)], [c(0, -.3), c(0, .3)]]) lay(ribbon([a, b], .3), glow); }
  });
  const people: Person[] = [], seats: [number, number, number, number][] = [], stand = (x: number, z: number, yaw: number, lift = .04) => people.push({ x, y: y(x, z) + lift, z, yaw, walk: false });
  /** One of the shelf's own rooms set down on a plot, its glass front folded away, a step along its whole front (the sea side). */
  const setDown = (k: number, name: string) => {
    const g0 = g.at(...Q09C_PLOTS[k], PI), room = shelf.getObjectByName(name)?.clone(true);
    if (room) { room.position.set(0, 0, 0); const glass: T.Object3D[] = []; room.traverse(o => { if (((o as T.Mesh).material as T.Material | undefined)?.name === 'q08cs_g_clear') glass.push(o); }); for (const o of glass) o.removeFromParent(); g0.add(room); }
    box(g0, [7.6, .2, .6], [0, .1, 4.5], stone, .02);
    return g0;
  };
  // Today's shop: the counter inside, its goods spilling out on stands either side, a queue along the front.
  const shop = setDown(1, 'q08cs_module_f0_3');
  const crates = (p: T.Object3D, x: number, yy: number, z: number, n: number, k: number) => { for (let i = 0; i < n; i++) { box(p, [.7, .16, .56], [x + i * .8, yy, z], white, .02); for (let j = 0; j < 4; j++) box(p, [.22, .22, .2], [x - .18 + i * .8 + j % 2 * .36, yy + .16, z - .12 + (j >> 1) * .26], goods[(i + j + k) % 4], .06); } };
  box(shop, [4.4, .9, .7], [-.8, .85, 1.9], timber, .03); crates(shop, -2.6, 1.37, 1.9, 5, 0);
  for (const [x, z] of [[43.2, -328.4], [43.2, -325.2], [52.8, -328.4], [52.8, -325.2]]) { const d = g.at(x, z, PI / 2); box(d, [2.5, .5, .62], [0, .25, 0], timber, .02); box(d, [2.5, .06, .9], [0, .52, 0], timber, 0); crates(d, -.8, .62, 0, 3, Math.round(x)); }
  for (const [x, z, yaw] of [[44.6, -328, -1.6], [44.5, -325.6, -1.4], [51.5, -327.8, 1.5], [51.4, -324.8, 1.7]]) stand(x, z, yaw);
  for (let i = 0; i < 6; i++) stand(49.2 + i * .95, -331 + sin(i * 2.1) * .12, i ? -PI / 2 + sin(i) * .4 : 0);
  stand(48.6, -325.6, PI, .44); stand(45.9, -328.3, .5, .44); stand(47, -331, .2);
  // The next plot is the tea house that came with yesterday's airship; its tables stand out on the floor.
  setDown(3, 'q08cs_module_f0_0');
  stand(56.8, -327.2, .4, .44); stand(59.4, -327.4, -.5, .44);
  Q09C_TABLES.forEach(([x, z], i) => {
    const t = g.at(x, z, i * 1.1), top = new T.Mesh(new T.CylinderGeometry(.62, .62, .06, 20), white); top.position.y = .74; t.add(top); box(t, [.1, .72, .1], [0, .36, 0], timber, 0); box(t, [.16, .14, .16], [.18, .84, .1], goods[i % 4], .04);
    for (const a of [0, 2.1, 4.2]) { const q = a + i * 1.1, px = x + sin(q) * 1.12, pz = z + Math.cos(q) * 1.12, c = g.at(px, pz, q); box(c, [.46, .44, .46], [0, .22, 0], goods[(i + 1) % 4], .05); if ((i * 3 + Math.round(a)) % 4) seats.push([px, y(px, pz) + .48, pz, q + PI]); }
  });
  // The free plot is today's meeting place, under a sail on four posts that lift out when a room is due.
  { const [x, z] = Q09C_PLOTS[2], s = g.at(x, z); for (const u of [-3.4, 3.4]) for (const v of [-3.4, 3.4]) box(s, [.12, 3.2 + (u > 0 ? .5 : 0), .12], [u, (3.2 + (u > 0 ? .5 : 0)) / 2, v], white, 0); const sail = box(s, [7.4, .06, 7.2], [0, 3.46, 0], canvas, 0); sail.rotation.z = .073; }
  // Low stone seats along the lawn, looking over the plots to the shelf.
  SEATS.forEach(([x, z], k) => {
    const s = g.at(x, z); box(s, [5.4, .44, .62], [0, .22, 0], stone, .03); box(s, [5.2, .04, .5], [0, .46, 0], timber, .01);
    for (const u of k % 2 ? [-1.7, -.8, 1.5] : [-1.2, .9]) seats.push([x + u, y(x, z) + .5, z, 0]);
  });
  // Meeting on the free plots; the guest (src/guestAnchors.ts) waits by the line for the next room.
  for (const [x, z, yaw] of [[28, -330.6, .4], [26.6, -330.4, 1.4], [30, -281, 0], [55, -283, 2]]) stand(x, z, yaw);
  // One row of trees on the avenue side only.
  const trees: Tree[] = [-16, -10, -4, 8, 14].map((u, i): Tree => {
    const x = 44.3 + .832 * u - .555 * 3, z = -268.5 - .555 * u - .832 * 3;
    lay(sector(x, z, 0, 1.35, 0, PI * 2, .4), kerb, undefined, 1); lay(sector(x, z, 0, 1.12, 0, PI * 2, .4), soil, undefined, 1);
    return { x, y: y(x, z) + .03, z, h: 6.4 + i % 2 * .5, crown: 2, form: 'round' };
  });
  for (const [x, z] of [[18.6, -300], [18.6, -320], [68, -331.6], [74.6, -310], [75, -296]] as P2[]) kit.add(placeObject('slim-lamp', x, y(x, z) + .03, z, 0, 0, { label: '' }));
  g.finish(); westLawn(root); plantTrees(root, trees); placePeople(root, people, 0); seatPeople(root, seats, 'q09c-seated-people');
  addRotationMotion(root, routeWalkers(root, Q09C_ROUTES, (x, z) => y(x, z) + .04, 'q09c-walkers'));
  return g.under(shelf);
}
