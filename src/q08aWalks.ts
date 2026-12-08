// Q08-A solar furnace's warm walks (surroundings-27 Phase B, 2026-12-09; target and prompt: artifacts/surroundings-27). rex's picked layout
// (V1: stone band, threshold, sign, two trees) stays. The plaza was a slab that hung 0.9 m over the ring's lawn, its paths ended under it and the
// power grooves ran out into the air.
// The one future idea is ground that the furnace keeps warm: a copper line takes its spare heat round the pool and out along every walk to the
// street, and people sit and lie on the warm stone beside it. The lawn now rises to the plaza's rim, the walks fall 1:19 to the crossings.
// Metres in the GLB's frame (src/q08Ring.ts), y 0 the plaza (1.3 m in the world).
import * as T from 'three';
import { paint } from './cityRig.ts';
import { drapedPolygon, offsetPath, ribbon, sector, skirt, type Height, type P2 } from './drapedGround.ts';
import { curve, glowLayer, groundKit, layer } from './groundKit.ts';
import { placePeople, type Person } from './lotSurroundings.ts';
import { pedestrians } from './mobility.ts';
import { NEW_LOT_MODELS } from './newRotationLots.ts';
import { onSouthLot, polar, RING_CROSSINGS, RING_EDGE, RING_KERB, ringCrossings } from './q08Ring.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';
import { cityLawn } from './siteSurrounds.ts';

const { PI, hypot, cos, sin, min, max } = Math, TAU = PI * 2, RAD = PI / 180;
const FLOOR = NEW_LOT_MODELS.Q08.A.y, KERB = RING_KERB - FLOOR;
/** The plaza's raised rim (12 cm, r 75.6 to 76), which the walks ramp over. */
const RIM = 75.5, RIM_OUT = 76.1, LIP = .125;
const fall = (r: number, top: number) => top + (KERB - top) * min(1, max(0, (r - RIM_OUT) / (RING_EDGE - .3 - RIM_OUT)));
const lawnAt: Height = (x, z) => fall(hypot(x, z), .03);
/** Finished walk level, 3 cm under the laid paving. */
export const q08aGround: Height = (x, z) => { const r = hypot(x, z); return -.03 + (r < RIM ? LIP * max(0, (r - 73.2) / (RIM - 73.2)) : fall(r, LIP)); };
/** The copper ring: between the benches and the café tables the model sets round the pool. */
export const COPPER = 56.2;
const NOOK = polar(86, 45 * RAD), STOP = RING_CROSSINGS[4], END = RING_EDGE - .1;
/** Walks from the plaza's six gates: four on the lot axes, one to the shuttle stop's crossing, one to a round of warm seats in the lawn. */
const WALKS: { path: P2[]; width: number }[] = [
  ...[PI / 2, 0, PI, -PI / 2].map(a => ({ path: [polar(72.6, a), polar(84, a), polar(END, a)], width: a === PI / 2 ? 6 : 5 })),
  { path: curve([polar(72.6, 135 * RAD), polar(80, 134.4 * RAD), polar(89, 129 * RAD), polar(END, STOP)], 20), width: 4 },
  { path: [polar(72.6, 45 * RAD), polar(79, 45 * RAD), polar(82, 45 * RAD)], width: 4 },
];
/** Warm stone slabs outside the copper ring [bearing], clear of the gates, tables and feed stations. */
export const Q08A_SLABS = [32, 58.5, 121.5, 148, 201, 211.5, 328, 340];
const SLAB = [57.9, 59.8, 5.2 / 59] as const;
/** A second, thinner copper line along the pool's pale rim, and the warm edges to sit on behind it [bearing], facing the water. */
const RIMLINE = 51.15;
export const Q08A_EDGES = [44, 155.6, 170, 232, 250, 318, 338];
export const Q08A_EDGE = [51.75, 52.75, 2.1 / 52.2] as const;
const ring = (a0: number, a1: number, r = 53.3): [number, number][] => Array.from({ length: 13 }, (_, i) => polar(r, (a0 + (a1 - a0) * i / 12) * RAD));
export const Q08A_ROUTES: Route[] = [
  { path: [polar(95, PI / 2), polar(58, PI / 2), ...ring(88, 56)], count: 10 },
  { path: [...ring(124, 93)], count: 4 },
  { path: [polar(95, PI), polar(58, PI), ...ring(183, 213)], count: 8 },
  { path: [polar(95, 0), polar(58, 0), ...ring(3, 34)], count: 8 },
  { path: [polar(95, -PI / 2), polar(58, -PI / 2), ...ring(-87, -57)], count: 6 },
  { path: [polar(94.4, 128 * RAD), polar(89, 129 * RAD), polar(80, 134.4 * RAD), polar(73, 135 * RAD), polar(61.5, 135 * RAD)], count: 5 },
];
const stone = layer('#aaa79f', 1, .8), base = paint('#aaa79f', .8), edging = paint('#d6d3ca', .75), wall = paint('#99958c', .85), seam = layer('#85817a', 2), copper = glowLayer('#d2763c', 4, .45), white = layer('#fbfaf5', 3, .5), warm = paint('#c9a98c', .7);
const glow = new T.MeshStandardMaterial({ color: '#ffb070', emissive: '#ff8a3c', emissiveIntensity: .7, roughness: .5 });

/** Before the bake: the model's paving takes the walks' stone, and its power grooves end at the copper ring they feed. */
export function q08aPlaza(placed: T.Object3D) {
  placed.updateWorldMatrix(true, true);
  const into = placed.matrixWorld.clone().invert(), m = new T.Matrix4(), p = new T.Vector3();
  placed.traverse(o => {
    if (!(o instanceof T.Mesh) || Array.isArray(o.material)) return;
    if (o.material.name === 'q10a_paving' || o.material.name === 'q10a_walkway') o.material.color.set(o.material.name === 'q10a_paving' ? '#aaa79f' : '#cbc8bf');
    if (o.material.name !== 'q10a_groove' && o.material.name !== 'q10a_power_line') return;
    const g = (o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone()) as T.BufferGeometry, pos = g.attributes.position, keep: number[] = [];
    m.multiplyMatrices(into, o.matrixWorld);
    for (let i = 0; i < pos.count; i += 3) if ([0, 1, 2].every(k => { p.fromBufferAttribute(pos, i + k).applyMatrix4(m); return p.y > .5 || hypot(p.x, p.z) < COPPER + .3; })) keep.push(i, i + 1, i + 2);
    g.setIndex(keep); o.geometry = g.toNonIndexed();
  });
}

export function q08aWalks() {
  const y = q08aGround, g = groundKit('q08a-walks', y), { root, kit, lay } = g;
  // The lawn rises from the ring's kerb to the plaza's rim.
  for (let q = 0; q < 4; q++) { const m = new T.Mesh(drapedPolygon(sector(0, 0, RIM_OUT - .3, RING_EDGE - .1, q * PI / 2, (q + 1) * PI / 2), lawnAt, 0, 2), cityLawn); m.receiveShadow = true; root.add(m); }
  for (const { path, width } of WALKS) {
    lay(ribbon(path, width), stone);
    const out = path.filter(p => hypot(...p) > RIM), from = [polar(RIM_OUT, Math.atan2(path[0][1], path[0][0])), ...out];
    for (const s of [-1, 1]) { const side = offsetPath(from, s * (width / 2 + .1)); kit.add(new T.Mesh(skirt(offsetPath(from, s * (width / 2 + .22)), y, KERB - .3, false, .06), edging)); kit.add(new T.Mesh(drapedPolygon(ribbon(side, .26), y, .06, 1), edging)); }
    for (let i = 1; i < 9; i++) { const u = i / 9, k = min(path.length - 2, Math.floor(u * (path.length - 1))), f = u * (path.length - 1) - k, [a, b] = [path[k], path[k + 1]], x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f, l = hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l * width / 2, nz = (b[0] - a[0]) / l * width / 2; lay(ribbon([[x - nx, z - nz], [x + nx, z + nz]], .06), seam, undefined, 3); }
  }
  ringCrossings(kit, FLOOR, white, base, wall);
  // Joints concentric with the pool, and the copper line: round the pool, then out along every walk.
  for (const r of [54.6, 57.6]) for (let q = 0; q < 8; q++) lay(sector(0, 0, r - .04, r + .04, q * PI / 4, (q + 1) * PI / 4), seam);
  for (let q = 0; q < 8; q++) lay(sector(0, 0, COPPER - .24, COPPER + .24, q * PI / 4, (q + 1) * PI / 4), copper, undefined, 1.5);
  WALKS.forEach(({ path }) => lay(ribbon([polar(COPPER, Math.atan2(path[0][1], path[0][0])), ...path.slice(0, -1), [path.at(-1)![0] * .998, path.at(-1)![1] * .998]], .4), copper, undefined, 1.5));
  const seats: [number, number, number, number][] = [], lying: [number, number, number, number][] = [], people: Person[] = [];
  const slab = (poly: P2[], h: Height) => { kit.add(new T.Mesh(drapedPolygon(poly, h, 0, 2), warm), new T.Mesh(skirt(poly, (x, z) => h(x, z) - .1, -1.4, true), warm), new T.Mesh(skirt(poly, h, KERB + .2, true), warm), new T.Mesh(skirt(offsetPath([...poly, poly[0]], .015), (x, z) => h(x, z) - .3, -1.2), glow)); };
  Q08A_SLABS.forEach((deg, i) => {
    const a = deg * RAD, top = () => .42; slab(sector(0, 0, SLAB[0], SLAB[1], a - SLAB[2], a + SLAB[2], .8), top);
    for (const u of [-.8, -.62, .55]) { const q = a + u * SLAB[2], [x, z] = polar(SLAB[0] + .2, q); if ((i + u * 10) % 3 > .3) seats.push([x, .45, z, Math.atan2(-cos(q), -sin(q))]); }
    const q = a + (i % 2 ? .05 : -.1) * SLAB[2], [x, z] = polar(59.1, q); lying.push([x, .42, z, Math.atan2(-sin(q), cos(q))]);
  });
  for (let q = 0; q < 8; q++) lay(sector(0, 0, RIMLINE - .16, RIMLINE + .16, q * PI / 4, (q + 1) * PI / 4), copper, undefined, 1.5);
  Q08A_EDGES.forEach((deg, i) => {
    const a = deg * RAD; slab(sector(0, 0, Q08A_EDGE[0], Q08A_EDGE[1], a - Q08A_EDGE[2], a + Q08A_EDGE[2], .6), () => .42);
    for (const q of [-2.2, 4].map(d => (deg + d) * RAD)) lay(ribbon([polar(RIMLINE, q), polar(COPPER, q)], .2), copper, undefined, 1.5);
    for (const u of i % 2 ? [-.6, -.3, .5] : [-.55, .2, .5]) { const q = a + u * Q08A_EDGE[2], [x, z] = polar(Q08A_EDGE[0] + .2, q); seats.push([x, .45, z, Math.atan2(-cos(q), -sin(q))]); }
  });
  // The round of warm seats in the lawn at the end of the sixth walk.
  const disc = sector(NOOK[0], NOOK[1], 0, 5.4, 0, TAU); lay(disc, stone); kit.add(new T.Mesh(skirt(disc, y, KERB - .3, true, .03), edging));
  lay(sector(NOOK[0], NOOK[1], 2.5, 2.8, 0, PI), copper, undefined, 1); lay(sector(NOOK[0], NOOK[1], 2.5, 2.8, PI, TAU), copper, undefined, 1);
  for (const c of [-40, 45, 130]) { const a = c * RAD, level = y(...NOOK) + .45; slab(sector(NOOK[0], NOOK[1], 3.4, 4.5, a - .55, a + .55, .6), () => level); for (const u of [-.35, .05, .3]) { const q = a + u; seats.push([NOOK[0] + cos(q) * 3.6, level + .03, NOOK[1] + sin(q) * 3.6, Math.atan2(-cos(q), -sin(q))]); } }
  for (const [r, d, yaw] of [[78, 92.6, 2.8], [78.6, 93.6, -.4], [60.6, 4, 1.4], [61.4, 5, -1.8], [61, 176, .7], [84, 131, 2], [50.4, 166.6, 1.9], [50.6, 167.7, -1.4]] as const) { const [x, z] = polar(r, d * RAD); people.push({ x, y: y(x, z) + .04, z, yaw, walk: false }); }
  g.finish();
  placePeople(root, people, 0); seatPeople(root, seats, 'q08a-seated-people');
  const flat = pedestrians(root, lying.length, 'q08a-lying-people'), pose = new T.Object3D(); pose.rotation.order = 'YXZ';
  lying.forEach(([x, h, z, yaw], i) => { pose.position.set(x - sin(yaw) * -.8, h + .16, z - cos(yaw) * -.8); pose.rotation.set(-PI / 2, yaw, 0); pose.scale.setScalar(1.05); flat.set(i, pose); flat.gait(i, 0, 0); });
  flat.flush();
  addRotationMotion(root, routeWalkers(root, Q08A_ROUTES, (x, z) => y(x, z) + .04, 'q08a-walkers'));
  return onSouthLot(root, FLOOR);
}
/** After rex's baked layout is on: its stone is the walks' stone, so nothing looks laid on top. */
export function q08aOneStone(root: T.Object3D) { root.traverse(o => { if (o instanceof T.Mesh && !Array.isArray(o.material) && o.material.name === 'surround-stone') o.material = stone; }); }
