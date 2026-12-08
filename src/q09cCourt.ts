// Q09-C airship shelf's floor (surroundings-27 Phase B, 2026-12-08; target and prompt: artifacts/surroundings-27). The frame stood on an orange
// mat in a blob of block paving, 0.35 m over the ground at its feet. One stone floor now lies level under the frame, takes its 10 m bays as its
// own grid and runs on to the avenue and the promenade.
// The one future idea is delivery from the sky: the bay lines mark out room-sized plots on the sea side. One of the shelf's own rooms stands
// on a plot as today's shop, the plot under the airship is kept clear inside a line of light, the others are floor to sit and meet on.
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

const { PI, hypot, max, abs } = Math, [CX, CZ] = Q09A_CENTRE;
/** Half size of the level floor under the frame and its legs. */
const HALF = [25, 16.4] as const, BAY = 10, SEA = -334;
export const q09cGround = (x: number, z: number) => q09Ground(x, z, -.03 - hypot(max(0, abs(x - CX) - HALF[0]), max(0, abs(z - CZ) - HALF[1])) * SLOPE);
/** The sea edge runs along the grid; at the first bay line it turns down to the promenade. */
const LAWN_EDGE: P2[] = [[33, -343.2], [33, SEA], [72.2, SEA]];
export const Q09C_OUTLINE = seaSide(LAWN_EDGE.slice(0, 2));
/** Plot centres on the sea side, one per bay: [0] under the airship's drop is the clear one. */
const PZ = -325, PLOT = 4.3;
export const Q09C_PLOTS: P2[] = [[38, PZ], [48, PZ], [28, PZ], [58, PZ]];
const SEATS: [number, number][] = [[37.5, SEA + 1.1], [46, SEA + 1.1], [54.5, SEA + 1.1], [63, SEA + 1.1]];
export const Q09C_ROUTES: Route[] = [
  { path: [[65, -282], [69.8, -290], [70.6, -306], [67.4, -318.4], [64.6, -331], [56, -331.4]], count: 8 }, // crossing -> east end -> the shop
  { path: [[31, -268], [22.6, -279], [19.4, -287], [19.2, -306], [20.6, -319], [21.6, -331], [26, -340]], count: 9 }, // avenue -> west end -> promenade
  { path: [[28, -341], [24, -331.6], [22, -320], [33, -317.8], [53, -317.6], [65, -318.6], [67.4, -329]], count: 7 }, // promenade -> between the plots and the arches
  { path: [[44, -272], [43, -281], [43, -290], [43, -310], [43, -318]], count: 6 }, // avenue -> through the arches -> the plots
];
const floor = paint('#b3b0a8', .85), shade = layer('#bab7af', 1), joint = layer('#9a978f', 2), bay = layer('#d6d2c8', 3), kerb = layer('#d8d2c6', 4), mark = layer('#5f6a70', 4, .9), glow = glowLayer('#ffe3a6', 5, .7), stripe = layer('#8a857b', 3), soil = layer('#6b6a4c', 4);
const stone = paint('#cfcac0', .85), timber = paint('#94765a', .85), white = paint('#eceae3', .5), goods = ['#c8553d', '#d98e32', '#5f8a86', '#e3c169'].map(c => paint(c, .8));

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
  // The plots: four corner marks and a small flush light in each corner; the clear one has its whole line lit.
  Q09C_PLOTS.forEach(([x, z], k) => {
    const c = (u: number, v: number): P2 => [x + u * PLOT, z + v * PLOT];
    for (const u of [-1, 1]) for (const v of [-1, 1]) { lay(ribbon([c(u * .72, v), c(u, v), c(u, v * .72)], .16), mark); const [a, b] = c(u * .9, v * .9); lay(sector(a, b, 0, .13, 0, PI * 2, .1), glow, undefined, 1); }
    if (!k) { const q = .93; lay(ribbon([c(-q, -q), c(q, -q), c(q, q), c(-q, q), c(-q, -q)], .14), glow); }
  });
  const people: Person[] = [], seats: [number, number, number, number][] = [], stand = (x: number, z: number, yaw: number, lift = .04) => people.push({ x, y: y(x, z) + lift, z, yaw, walk: false });
  // Today's shop: the shelf's own room, its glass front folded away, a step along its whole front.
  const [SX, SZ] = Q09C_PLOTS[1], shop = g.at(SX, SZ, PI), room = shelf.getObjectByName('q08cs_module_f0_3')?.clone(true);
  if (room) { room.position.set(0, 0, 0); room.traverse(o => { o.visible = true; const m = (o as T.Mesh).material as T.Material | undefined; if (m?.name === 'q08cs_g_clear') o.visible = false; }); for (const o of [...room.children].flatMap(c => [c, ...c.children])) if (!o.visible) o.removeFromParent(); shop.add(room); }
  box(shop, [7.6, .2, .6], [0, .1, 4.5], stone, .02);
  box(shop, [4.4, .9, .7], [-.8, .85, 1.9], timber, .03);
  for (let i = 0; i < 5; i++) { box(shop, [.7, .14, .56], [-2.6 + i * .9, 1.37, 1.9], white, .02); for (let j = 0; j < 4; j++) box(shop, [.2, .2, .2], [-2.8 + i * .9 + j % 2 * .36, 1.52, 1.78 + (j >> 1) * .26], goods[(i + j) % 4], .05); }
  stand(48.6, -325.6, PI, .44); stand(47.2, -331, 0); stand(49.4, -331.2, .3); stand(45.8, -328.3, .5, .44);
  // Low stone seats along the lawn, looking over the plots to the shelf.
  SEATS.forEach(([x, z], k) => {
    const s = g.at(x, z); box(s, [5.4, .44, .62], [0, .22, 0], stone, .03); box(s, [5.2, .04, .5], [0, .46, 0], timber, .01);
    for (const u of k % 2 ? [-1.7, -.8, 1.5] : [-1.2, .9]) seats.push([x + u, y(x, z) + .5, z, 0]);
  });
  // Meeting on the free plots; the guest (src/guestAnchors.ts) waits by the line for the next room.
  for (const [x, z, yaw] of [[27, -324, .9], [28.4, -323.4, -2], [28, -325.2, -.3], [57, -326.4, 1.2], [58.6, -326, -1.6], [60.4, -322.6, 2.6], [30, -281, 0], [55, -283, 2]]) stand(x, z, yaw);
  // One row of trees on the avenue side only.
  const trees: Tree[] = [-16, -10, -4, 8, 14].map((u, i): Tree => {
    const x = 44.3 + .832 * u - .555 * 3, z = -268.5 - .555 * u - .832 * 3;
    lay(sector(x, z, 0, 1.35, 0, PI * 2, .4), kerb, undefined, 1); lay(sector(x, z, 0, 1.12, 0, PI * 2, .4), soil, undefined, 1);
    return { x, y: y(x, z) + .03, z, h: 6.4 + i % 2 * .5, crown: 2, form: 'round' };
  });
  for (const [x, z] of [[18.6, -300], [18.6, -320], [68, -331.6], [74.6, -310], [75, -296]] as P2[]) kit.add(placeObject('slim-lamp', x, y(x, z) + .03, z, 0, 0, { label: '' }));
  g.finish(); westLawn(root); plantTrees(root, trees); placePeople(root, people); seatPeople(root, seats, 'q09c-seated-people');
  addRotationMotion(root, routeWalkers(root, Q09C_ROUTES, (x, z) => y(x, z) + .04, 'q09c-walkers'));
  return g.under(shelf);
}
