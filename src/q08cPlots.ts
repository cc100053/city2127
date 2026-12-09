// Q08-C spiral soil hill's garden (surroundings-27 Phase B, 2026-12-09; target and prompt: artifacts/surroundings-27). The hill stood on a
// bright green disc that ended 0.84 m over the ring's lawn, with paths that stopped in the grass.
// The one future idea is soil that ripens in step with the hill: round it lie two rings of edged plots, each a little further along than the
// last, from the crumbs of old furniture beside the feed tube, through brown and black earth, to rows ready to pick. The round ends where it
// began, at tables where the neighbours eat what grew. Paved walks run between the plots, fall 1:20 and reach the street at every crossing.
// Metres in the GLB's frame (src/q08Ring.ts), y 0 the hill's own floor (0.95 m in the world).
import * as T from 'three';
import { bake, box, dark, paint } from './cityRig.ts';
import { drapedPolygon, ribbon, sector, skirt, type Height, type P2 } from './drapedGround.ts';
import { groundKit, layer } from './groundKit.ts';
import { placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { pedestrians } from './mobility.ts';
import { NEW_LOT_MODELS } from './newRotationLots.ts';
import { cafeTables } from './q01Apron.ts';
import { onSouthLot, polar, RING_CROSSINGS, RING_EDGE, RING_KERB, ringCrossings } from './q08Ring.ts';
import { flatCart, wornChair } from './q08bYard.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';

const { PI, hypot, cos, sin, min, max } = Math, TAU = PI * 2, RAD = PI / 180;
const FLOOR = NEW_LOT_MODELS.Q08.C.y, KERB = RING_KERB - FLOOR;
/** The garden is level out to LEVEL, then falls to FOOT at its outer edge, level with the ring's lawn paths. */
const LEVEL = 72.7, OUT = 88.5, FOOT = -.775;
/** Foot of the hill's bank (spiral.py's ghost turn): it winds in from 65.1 m at bearing 118° to 52 m a round later. */
const START = 118 * RAD;
export const hillFoot = (a: number) => 65.1 - 13.07 * (((START - a) % TAU + TAU) % TAU) / TAU;
/** Finished level, 3 cm under the laid paving (groundKit lifts it). */
export const q08cGround: Height = (x, z) => { const r = hypot(x, z); return -.03 + (r < OUT ? FOOT * max(0, (r - LEVEL) / (OUT - LEVEL)) : FOOT + (KERB - FOOT) * min(1, (r - OUT) / (RING_EDGE - .4 - OUT))); };
/** The feed walk runs from the crossing at the shuttle stop to the tube, so it swings a little off its radius. */
const FEED = RING_CROSSINGS[4], feed = (r: number) => FEED + (132.3 * RAD - FEED) * min(1, (RING_EDGE - r) / (RING_EDGE - LEVEL));
/** Walks between the plots [bearing at a radius, half width], by falling bearing: the plots ripen in that order, as the hill's channel climbs. */
const WALKS: { a: (r: number) => number; half: number }[] = [{ a: feed, half: 1.9 }, ...[90, 60, 30, 0, -30, -60, -90, -120, -150, -180, -210].map(d => ({ a: () => d * RAD, half: d % 90 ? 1.4 : 2.5 }))];
export const Q08C_RINGS = [[74, 79.2], [82, 86.6]] as const;
const EDGE = .34, RIM = .42, LANE = 80.6;
/** A plot between walk `k` and the next one, drawn in by `d`. */
function plot(k: number, [r0, r1]: readonly [number, number], d = 0): P2[] {
  const a = WALKS[k], b = WALKS[(k + 1) % 12], turn = k === 11 ? -TAU : 0, at = (r: number) => [b.a(r) + turn + (b.half + d) / r, a.a(r) - (a.half + d) / r], n = 20;
  const arc = (r: number) => { const [lo, hi] = at(r); return Array.from({ length: n + 1 }, (_, i) => polar(r, lo + (hi - lo) * i / n)); };
  return [...arc(r1 - d), ...arc(r0 + d).reverse()];
}
/** Small beds on the wide level [r0, r1, from and to bearing, ripeness 0 to 11]: ripe and raw either side of the guest, three more to the west. */
export const Q08C_BEDS = [[67.2, 70.3, 134.4, 139.4, 11], [67.2, 70.3, 124.6, 130.2, 0], [63.2, 66.6, 187, 200, 9], [63.2, 66.6, 203.5, 217, 8], [63.8, 67, 220.5, 233, 7]] as const;
const bed = ([r0, r1, a0, a1]: (typeof Q08C_BEDS)[number], d = 0): P2[] => { const lo = a0 * RAD + d / r0, hi = a1 * RAD - d / r0, arc = (r: number) => Array.from({ length: 13 }, (_, i) => polar(r, lo + (hi - lo) * i / 12)); return [...arc(r1 - d), ...arc(r0 + d).reverse()]; };
/** Tables on the wide level by the tube, at the ripe end of the round. */
export const Q08C_TABLES: P2[] = [[66.4, 147], [61.2, 151.6], [67, 154.6], [61, 160], [66.6, 163], [60.6, 167.4]].map(([r, d]) => polar(r, d * RAD));
const round = (r: number, a0: number, a1: number): [number, number][] => Array.from({ length: 13 }, (_, i) => polar(r, (a0 + (a1 - a0) * i / 12) * RAD));
export const Q08C_ROUTES: Route[] = [
  { path: [polar(95, PI / 2), polar(73, PI / 2), ...round(70.6, 94, 114), polar(67, 121 * RAD), polar(61.4, 124 * RAD)], count: 9 }, // front crossing -> the start of the climb
  { path: [polar(95, 0), polar(73, 0), ...round(69.4, 6, 60)], count: 8 }, // east crossing -> the lift
  { path: [polar(95, PI), polar(73, PI), ...round(71, 176, 141)], count: 8 }, // west crossing -> the tables
  { path: [polar(95, -PI / 2), polar(73, -PI / 2), ...round(70, -84, -6)], count: 6 }, // sea side
  { path: round(70, -96, -174), count: 5 },
];
const stone = paint('#bdb6a7', .85), wall = paint('#a59e90', .85), edging = paint('#e6dcc8', .75), seam = layer('#968e80', 1), white = layer('#fbfaf5', 3, .5), course = layer('#8c7663', 2), band = layer('#ded3bd', 2, .75), pale = layer('#cfc9bb', 1), pit = layer('#6b6a4c', 3), crate = paint('#b98f62', .8), leaf = paint('#5f9a45', .9);
/** Crumbs, brown, dark, black with sprouts, rows. */
const EARTH = ['#927c64', '#7c6450', '#644d3c', '#4b392d', '#392b23', '#30241d'].map(c => paint(c, .95));
const CHIPS = ['#c4a580', '#77583f', '#dccdb2', '#7b8587'], CROPS = ['#6fae3f', '#4f8f3a', '#93c24d', '#3f7f46'], FRUIT = ['#e2553d', '#efb53c', '#f3efe2'];
const rand = (k: number) => { const v = sin(k * 57.3 + 21.7) * 43758.5453; return v - Math.floor(v); };
const ripeness = (k: number) => k / 11, soilOf = (k: number) => EARTH[min(5, Math.floor(ripeness(k) * 8))];

export function q08cPlots() {
  const y = q08cGround, g = groundKit('q08c-plots', y), { root, kit, lay } = g;
  const trees: Tree[] = [], people: Person[] = [], seats: [number, number, number, number][] = [], lumps: { at: T.Vector3; s: number; c: string; flat: number }[] = [];
  // Paving from under the bank's foot to the outer edge, in two halves.
  for (const h of [0, 1]) {
    const bearings = Array.from({ length: 91 }, (_, i) => START - h * PI - i / 90 * PI - (i === 0 && !h ? 1e-5 : 0) + (i === 90 && h ? 1e-5 : 0));
    lay([...bearings.map(a => polar(OUT, a)), ...[...bearings].reverse().map(a => polar(hillFoot(a) - .25, a))], stone);
  }
  const rim = sector(0, 0, 0, OUT, 0, TAU);
  kit.add(new T.Mesh(skirt(rim, () => FOOT, FOOT - .25, true), wall));
  // Walks over the ring's lawn to the crossings, in the same stone, up to the kerb.
  for (const a of RING_CROSSINGS) {
    const half = a === FEED ? 1.9 : 2.5, path = a === FEED ? [polar(OUT - .4, feed(OUT - .4)), polar(RING_EDGE - .1, FEED)] : [polar(OUT - .4, a), polar(RING_EDGE - .1, a)], edge = ribbon(path, half * 2);
    lay(edge, stone); kit.add(new T.Mesh(skirt(edge, y, FOOT - .25, true, .03), wall));
  }
  ringCrossings(kit, FLOOR, white, stone, wall);
  // Joints: rings concentric with the hill, and short cross joints in the lane between the plots.
  for (const r of [68.4, 72.7, 79.6, 81.6, 87]) for (let q = 0; q < 4; q++) lay(sector(0, 0, r - .05, r + .05, q * PI / 2, (q + 1) * PI / 2), seam);
  for (let i = 0; i < 144; i++) { const a = i / 144 * TAU; lay(ribbon([polar(79.65, a), polar(81.55, a)], .06), seam, undefined, 4); if (i % 2) lay(ribbon([polar(68.45, a), polar(72.65, a)], .06), seam, undefined, 6); }
  // The hill's own spiral goes on in the ground: two courses of earth-coloured stone wind in with its foot, a paler walk between them.
  const wind = (d: number, w: number, m: T.Material) => { for (let q = 0; q < 6; q++) lay(ribbon(Array.from({ length: 31 }, (_, i) => { const a = START - .02 - (q * 30 + i) / 180 * (TAU - .04); return polar(min(71.6, hillFoot(a) + d), a); }), w), m); };
  wind(3.1, .5, course); wind(6.2, .5, course); wind(4.65, 2.5, pale);
  for (let i = 0; i < 72; i++) { const a = (i + .5) / 72 * TAU, r = hillFoot(a) + .2; if (r < 67) lay(ribbon([polar(r, a), polar(68.35, a)], .06), seam, undefined, 6); }
  for (const r of [60.4, 64.4]) lay(sector(0, 0, r - .04, r + .04, 119 * RAD, 190 * RAD).filter(p => hypot(...p) > 0), seam);
  // The soil bar by the tube: five open bins from crumbs to black earth, where people fill a pot to take home.
  EARTH.slice(0, 5).forEach((earth, i) => {
    const a = (136.4 + i * 2.1) * RAD, bin = g.at(...polar(60.4, a), PI / 2 - a); box(bin, [2, .86, 1.5], [0, .43, 0], edging, .05); box(bin, [1.76, .1, 1.26], [0, .86, 0], earth, .03);
    const heap = new T.Mesh(new T.SphereGeometry(.62, 12, 6, 0, TAU, 0, PI / 2).scale(1.2, .5, .85), earth); heap.position.y = .88; bin.add(heap);
    if (i % 2 === 0) { const [px, pz] = polar(61.7, a + .004); people.push({ x: px, y: y(px, pz) + .04, z: pz, yaw: Math.atan2(-cos(a), -sin(a)), walk: false }); }
    for (const t of [-.5, .1]) { const pot = new T.Mesh(new T.CylinderGeometry(.17, .12, .26, 10), crate); pot.position.set(t, .13, 1.05); if ((i + t * 10) % 2 > 0) { bin.add(pot); const sprout = new T.Mesh(new T.IcosahedronGeometry(.17, 0), leaf); sprout.position.set(t, .36, 1.05); bin.add(sprout); } }
  });
  // Old chairs wait for their turn at the tube, their owners beside them.
  [[61.2, 122.4, 2.4], [62, 123.8, 2.9], [61, 125.2, 2.2], [62.3, 126.4, 3.3], [60.6, 127.6, 2.7]].forEach(([r, b, yaw], i) => wornChair(g.at(...polar(r, b * RAD), yaw), i));
  // The plots: a stone rim at sitting height, soil 12 cm under it.
  const grow = (k: number, n: number, outer: P2[], inner: P2[], [r0, r1]: readonly [number, number], lo: number, hi: number) => {
    const f = ripeness(k), mid = (r0 + r1) / 2, span = (hi - lo) * mid, small = n > 1, top: Height = (x, z) => y(x, z) + RIM;
    const soil = new T.Mesh(drapedPolygon(inner, y, RIM - .12, 2), soilOf(k)); soil.receiveShadow = true; kit.add(soil);
    kit.add(new T.Mesh(skirt(outer, top, FOOT - .2, true), edging), new T.Mesh(skirt(inner, top, FOOT - .2, true), edging));
    for (let i = 0; i < outer.length; i++) { const j = (i + 1) % outer.length; kit.add(new T.Mesh(drapedPolygon([outer[i], outer[j], inner[j], inner[i]], top, 0, 3), edging)); }
    const put = (r: number, q: number, s: number, c: string, flat = 1, lift = 0) => { const [x, z] = polar(r, q); lumps.push({ at: new T.Vector3(x, y(x, z) + RIM - .12 + s * flat * .5 + lift, z), s, c, flat }); };
    const seed = k * 400 + n * 5000;
    if (f < .34) for (let i = 0; i < (small ? 46 : 130) * (1 - f * 1.6); i++) put(r0 + .7 + rand(seed + i) * (r1 - r0 - 1.4), lo + rand(seed + i + .4) * (hi - lo), .1 + rand(seed + i + .7) * .2 * (1 - f), CHIPS[i % 4], .7);
    else if (f > .5) {
      // Rows along the ring: sprouts first, then leaves that close up, then fruit and flowers between them.
      const size = min(.42, .1 + (f - .5) * .85), rows = small ? 3 : 5, step = .95;
      for (let w = 0; w < rows; w++) for (let i = 0; i < span / step; i++) { const r = r0 + .85 + (r1 - r0 - 1.7) * w / (rows - 1), q = lo + (i + .5 * (w % 2)) * step / mid, crop = (Math.floor(i / 12) + w + k) % 4; if (q > hi) continue; put(r, q, size * (.85 + rand(seed + w * 60 + i) * .3), CROPS[(Math.floor(i / 12) + k + n) % 4], 1.1); if (f > .78 && crop === 0) put(r, q + .16 / mid, .11, FRUIT[(k + n) % 3], 1, size * .8); }
    }
    // One tree in each plot, by a walk, so the walks have shade.
    if (!small && (k + n) % 2 === 0 && f > .2) { const [x, z] = polar(mid, n ? lo : hi); trees.push({ x, y: y(x, z) + RIM - .14, z, h: 5 + rand(seed) * 1.2, crown: 1.7, form: 'round' }); }
    // People sit on the rims, and stand at the ripe plots picking.
    if (n !== 1) for (const u of [.18, .24, .62]) if (rand(seed + u * 90) > .3) { const q = lo + (hi - lo) * u, [x, z] = polar(r0 + .12, q); seats.push([x, y(x, z) + RIM + .03, z, Math.atan2(-cos(q), -sin(q))]); }
    if (f > .5 && k % 2 === n) { const q = lo + (hi - lo) * .4, [x, z] = polar(r0 - .42, q), [cx, cz] = polar(r0 - .45, q + .016); people.push({ x, y: y(x, z) + .04, z, yaw: Math.atan2(cos(q), sin(q)), walk: false }); const c = g.at(cx, cz, -q); box(c, [.5, .3, .7], [0, .15, 0], crate, .03); box(c, [.42, .1, .6], [0, .3, 0], leaf, .04); }
  };
  for (let k = 0; k < 12; k++) Q08C_RINGS.forEach((ring, n) => {
    const mid = (ring[0] + ring[1]) / 2, a = WALKS[k], b = WALKS[(k + 1) % 12];
    grow(k, n, plot(k, ring), plot(k, ring, EDGE), ring, b.a(mid) - (k === 11 ? TAU : 0) + (b.half + .9) / mid, a.a(mid) - (a.half + .9) / mid);
    // The rims' lines run on across the walk beside the plot, so the beds and the paving keep one rhythm.
    for (const r of ring) lay(sector(0, 0, r - EDGE / 2, r + EDGE / 2, a.a(r) - a.half / r, a.a(r) + a.half / r), band);
  });
  Q08C_BEDS.forEach((b, i) => grow(b[4], 2 + i, bed(b), bed(b, EDGE), [b[0], b[1]], b[2] * RAD + .8 / b[0], b[3] * RAD - .8 / b[0]));
  // Both walk edges run in over the level to the spiral's courses, and the beds beside the guest are joined by their own lines.
  for (const w of WALKS) for (const s of [-1, 1]) { const q = w.a(LEVEL) + s * (w.half - .1) / LEVEL; if (hillFoot(q) + 7 < 73.9) lay(ribbon([polar(max(hillFoot(q) + 6.5, 67.6), q), polar(74, q)], .22), band); }
  for (const r of [67.2, 70.3]) lay(sector(0, 0, r - EDGE / 2, r + EDGE / 2, 130.2 * RAD, 134.4 * RAD), band);
  seats.push(...cafeTables(kit, y, Q08C_TABLES));
  for (const [r, d, yaw] of [[64.6, 141.6, 1.2], [65.4, 142.6, -1.9], [70.4, 168, 2.4], [63.6, 123, 2.6], [63.5, 125, -2.9], [71.4, 81, 1], [71.6, 82.2, -2.2]] as const) { const [x, z] = polar(r, d * RAD); if (r > hillFoot(d * RAD) + .6) people.push({ x, y: y(x, z) + .04, z, yaw, walk: false }); }
  for (const [r, b] of [[70.6, 149.6], [58.4, 156], [70.4, 159], [57.4, 172], [69, 172]] as const) { const [x, z] = polar(r, b * RAD); lay(sector(x, z, 0, 1.1, 0, TAU, .5), pit); trees.push({ x, y: y(x, z), z, h: 5.6, crown: 1.9, form: 'round' }); }
  g.finish();
  const lump = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshStandardMaterial({ roughness: .9, flatShading: true }), lumps.length), d = new T.Object3D(), c = new T.Color();
  lump.name = 'q08c-crops'; lump.receiveShadow = true;
  lumps.forEach((l, i) => { d.position.copy(l.at); d.rotation.set(0, i * 1.7, 0); d.scale.set(l.s, l.s * l.flat, l.s); d.updateMatrix(); lump.setMatrixAt(i, d.matrix); lump.setColorAt(i, c.set(l.c)); });
  lump.computeBoundingSphere(); root.add(lump);
  plantTrees(root, trees); placePeople(root, people, 0); seatPeople(root, seats, 'q08c-seated-people');
  addRotationMotion(root, routeWalkers(root, Q08C_ROUTES, (x, z) => y(x, z) + .04, 'q08c-walkers'));
  soilCarts(root);
  return onSouthLot(root, FLOOR);
}

/** Seven flat carts stroll round the lane between the plots with a box of soil or of greens, each beside its owner. */
function soilCarts(root: T.Object3D) {
  const COUNT = 7, PACE = .9, carts = Array.from({ length: COUNT }, (_, i) => {
    const g = new T.Group(), body = new T.Group(); flatCart(body); box(body, [.72, .34, 1.2], [0, .57, 0], crate, .03); box(body, [.62, .1, 1.1], [0, .73, 0], i % 2 ? leaf : EARTH[4], .04);
    g.name = `q08c-cart-${i}`; g.add(...bake(body)); root.add(g); return g;
  });
  const owners = pedestrians(root, COUNT, 'q08c-cart-owners'), pose = new T.Object3D();
  const motion = (now: number) => {
    carts.forEach((g, i) => {
      const a = (i + .35 * rand(i)) / COUNT * TAU + now * PACE / LANE, [x, z] = polar(LANE - .5, a), [ox, oz] = polar(LANE + .6, a - .006), yaw = Math.atan2(-sin(a), cos(a));
      g.position.set(x, q08cGround(x, z) + .04, z); g.rotation.y = yaw;
      pose.position.set(ox, q08cGround(ox, oz) + .04, oz); pose.rotation.set(0, yaw, 0); pose.scale.setScalar(1.05); owners.set(i, pose); owners.gait(i, now * PACE * 6.5 + i, .4); owners.social(i, .3 * sin(now * .6 + i), 0);
    });
    owners.flush();
  };
  motion(0); addRotationMotion(root, motion);
}
