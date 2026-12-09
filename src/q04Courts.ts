// What two of the Q04 homes put on the ground under them (surroundings-27 Phase B, 2026-12-09; targets and prompts: artifacts/surroundings-27):
//   B sky village   - a kitchen garden for every house overhead, worked side by side; baskets ride straight up from the bed to the house.
//   C round floors  - one table: a ring of timber under the edge of the lowest floor, with four open kitchens, for the house and whoever passes.
// Both lie flush on the block's paving in a stone a shade off its own. Metres from the middle of the lot (world (-410, 175)), x east, z south.
import * as T from 'three';
import { box, dark, paint, trim } from './cityRig.ts';
import { drapedPolygon, ribbon, sector, skirt, type Height, type P2 } from './drapedGround.ts';
import { groundKit, layer } from './groundKit.ts';
import { placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';

const { PI, sin, cos, abs, floor, min, max } = Math, TAU = PI * 2, RAD = PI / 180;
const rand = (k: number) => { const v = sin(k * 63.7 + 5.9) * 31415.927; return v - floor(v); };
export const Q04_CENTRE = { x: -410, z: 175 } as const;
// Terrain (cm), x and z -55..55 every 5 m from the centre, sampled once from the terrain mesh at the pivot site. Sample again if it changes.
const TERRAIN: readonly (readonly number[])[] = [
  [-13, -10, -7, -4, -2, 1, 3, 5, 6, 8, 9, 10, 7, 5, 3, 2, 2, 1, 1, 0, 0, 0, 0],
  [-12, -9, -6, -3, -1, 1, 3, 5, 7, 8, 9, 9, 7, 5, 4, 3, 3, 3, 2, 0, 0, 0, 0],
  [-11, -8, -5, -3, 0, 2, 4, 6, 7, 8, 8, 9, 7, 6, 5, 4, 4, 3, 2, 0, 0, 0, 0],
  [-10, -7, -5, -2, 0, 2, 4, 6, 7, 7, 8, 9, 8, 7, 6, 6, 5, 3, 2, 0, 0, 0, 0],
  [-9, -7, -4, -2, 0, 2, 4, 6, 7, 8, 8, 9, 8, 7, 7, 7, 5, 3, 2, 1, 1, 1, 1],
  [-9, -6, -4, -2, 0, 2, 4, 6, 7, 8, 8, 8, 8, 7, 7, 7, 5, 4, 3, 2, 2, 2, 4],
  [-9, -7, -5, -3, -1, 2, 4, 7, 7, 8, 8, 8, 7, 7, 7, 7, 6, 5, 4, 4, 4, 5, 8],
  [-9, -7, -5, -3, -1, 2, 4, 7, 7, 7, 7, 7, 7, 8, 8, 8, 7, 6, 6, 5, 7, 9, 12],
  [-9, -7, -5, -3, 0, 2, 5, 8, 8, 8, 8, 8, 8, 8, 9, 9, 8, 8, 7, 6, 9, 12, 14],
  [-10, -8, -5, -2, 0, 3, 6, 10, 10, 10, 10, 9, 9, 10, 10, 10, 10, 9, 8, 8, 10, 13, 15],
  [-10, -7, -4, -1, 1, 4, 8, 11, 11, 11, 11, 11, 11, 11, 11, 12, 11, 10, 10, 9, 12, 14, 17],
  [-10, -7, -4, -1, 2, 6, 9, 13, 13, 12, 12, 12, 12, 12, 13, 13, 12, 12, 11, 11, 13, 16, 18],
  [-10, -7, -4, -1, 3, 6, 10, 13, 12, 12, 12, 13, 13, 13, 13, 13, 13, 12, 12, 11, 14, 16, 18],
  [-11, -8, -5, -1, 2, 5, 9, 12, 11, 11, 12, 13, 13, 14, 14, 13, 13, 12, 12, 11, 13, 16, 17],
  [-12, -9, -5, -2, 1, 5, 8, 11, 10, 11, 12, 13, 14, 14, 13, 13, 12, 12, 11, 10, 13, 14, 15],
  [-13, -10, -6, -3, 1, 4, 7, 10, 10, 11, 13, 14, 14, 13, 13, 13, 12, 11, 11, 10, 11, 12, 13],
  [-13, -9, -6, -2, 1, 4, 7, 10, 11, 13, 14, 15, 14, 14, 14, 14, 13, 13, 12, 10, 11, 12, 13],
  [-12, -8, -5, -1, 2, 5, 8, 12, 13, 14, 15, 16, 15, 15, 15, 17, 16, 15, 14, 12, 12, 13, 14],
  [-11, -7, -4, -1, 2, 6, 9, 13, 14, 15, 16, 17, 16, 17, 18, 19, 18, 17, 15, 13, 13, 15, 16],
  [-10, -7, -3, 0, 4, 7, 11, 15, 16, 16, 17, 18, 18, 19, 20, 21, 20, 18, 16, 14, 15, 16, 18],
  [-11, -8, -4, 0, 4, 7, 11, 14, 15, 15, 16, 18, 19, 20, 21, 22, 20, 18, 16, 14, 16, 17, 19],
  [-13, -10, -6, -1, 2, 6, 9, 12, 13, 14, 15, 18, 19, 20, 21, 21, 19, 17, 15, 15, 16, 18, 18],
  [-16, -11, -7, -2, 1, 4, 7, 10, 11, 13, 15, 17, 19, 19, 20, 20, 18, 17, 16, 15, 17, 17, 16],
];
export const q04Ground: Height = (x, z) => {
  const u = min(21.999, max(0, (x + 55) / 5)), v = min(21.999, max(0, (z + 55) / 5)), i = floor(u), j = floor(v), a = u - i, b = v - j, g = TERRAIN;
  return ((g[j][i] * (1 - a) + g[j][i + 1] * a) * (1 - b) + (g[j + 1][i] * (1 - a) + g[j + 1][i + 1] * a) * b) / 100;
};
const at = (r: number, deg: number): P2 => [cos(deg * RAD) * r, sin(deg * RAD) * r];
/** Yaw that looks outwards at a bearing. */
const outward = (deg: number) => PI / 2 - deg * RAD;

function court(name: string) {
  const g = groundKit(name, q04Ground), people: Person[] = [], seats: [number, number, number, number][] = [], trees: Tree[] = [];
  return { ...g, people, seats, trees,
    stand([x, z]: P2, yaw: number) { people.push({ x, y: q04Ground(x, z) + .04, z, yaw, walk: false }); },
    /** The stone: a round of `r` m with ring courses and radial joints; its rim is one course a little paler, as at the neighbours' court. */
    floor(r: number, courses: readonly number[], spokes: number, clear: (r: number, deg: number) => boolean = () => true) {
      g.lay(sector(0, 0, 0, r, 0, TAU), field, undefined, 4);
      for (let q = 0; q < 4; q++) g.lay(sector(0, 0, r - .3, r, q * PI / 2, (q + 1) * PI / 2), rimStone, undefined, 5);
      for (const c of courses) for (let k = 0; k < 24; k++) if (clear(c, k * 15 + 7.5)) g.lay(sector(0, 0, c - .03, c + .03, k * 15 * RAD, (k + 1) * 15 * RAD), joint, undefined, 5);
      // A neck of the same stone to the neighbours' court in the north (src/q04Court.ts), flared at both ends; neither rim crosses it.
      const far = -40.75, near = -r + .9, mid = (far + near) / 2, half = (z: number) => 2.6 + 2.6 * ((z - mid) / (near - mid)) ** 2, line = Array.from({ length: 9 }, (_, i) => near + (far - near) * i / 8);
      g.lay([...line.map((z): P2 => [half(z), z]), ...[...line].reverse().map((z): P2 => [-half(z), z])], neck, undefined, 2);
      for (const s of [-1, 1]) g.lay(ribbon(line.slice(1, -1).map((z): P2 => [s * half(z), z]), .3), neckRim, undefined, 2);
      for (let z = near - 1.2; z > far + .8; z -= 2.4) g.lay(ribbon([[-half(z) + .2, z], [half(z) - .2, z]], .05), neckJoint, undefined, 2);
      [0, ...courses, r].forEach((c, i, all) => { if (!i || i === all.length - 1) return; const n = spokes * (i > courses.length / 2 ? 2 : 1); for (let k = 0; k < n; k++) { const d = (k + (i % 2) / 2) * 360 / n; if (clear((c + all[i + 1]) / 2, d)) g.lay(ribbon([at(c, d), at(all[i + 1], d)], .05), joint, undefined, 5); } });
    },
    hang(model: T.Object3D, routes: readonly Route[]) {
      g.finish(); plantTrees(g.root, trees); placePeople(g.root, people, 0); seatPeople(g.root, seats, `${name}-seated`);
      addRotationMotion(g.root, routeWalkers(g.root, routes, (x, z) => q04Ground(x, z) + .04, `${name}-walkers`));
      g.root.position.set(Q04_CENTRE.x, 0, Q04_CENTRE.z); g.root.updateMatrix();
      return g.under(model);
    } };
}
const field = layer('#b9b0a2', 1), joint = layer('#9f968a', 2), rimStone = layer('#cfc7b9', 3), neck = layer('#b9b0a2', 4), neckJoint = layer('#9f968a', 5), neckRim = layer('#cfc7b9', 5), kerb = paint('#e2dacb', .8), soil = paint('#6b523d', .95), timber = paint('#b48a61', .8), timberDark = paint('#80603f', .85), steel = paint('#c9ced0', .4, .5), stone = paint('#ece5d8', .75);

// ---- B: a garden for every house ------------------------------------------------------------------------------------------------------
/** Twenty beds in ten pairs: each pair fills 36 degrees between two walks, wider for the ways in from the east and the west. */
export const Q04B_BED = { r0: 17, r1: 29.6, walk: 1.3, way: 2.4, share: .35 } as const;
export const Q04B_R = 33;
/** Bearings (degrees) of bed `k` at radius `r`. */
export const q04bBed = (k: number, r: number): readonly [number, number] => {
  const pair = floor(k / 2), from = pair * 36, to = from + 36, mid = from + 18, deg = (m: number) => m / r / RAD, { walk, way, share } = Q04B_BED;
  return k % 2 ? [mid + deg(share), to - deg(pair % 5 === 4 ? way : walk)] : [from + deg(pair % 5 === 0 ? way : walk), mid - deg(share)];
};
/** Where a house's basket line comes down [x, z, underside of the house]: solved by rays, clear of every branch and lower house. Four houses have no clear line. */
export const Q04B_HOISTS: readonly (readonly [number, number, number])[] = [[13.15, 24.92, 8.37], [-22.81, -10.81, 8.33], [-2.14, -26.85, 8.25], [-12.32, 19.66, 8.18], [19.85, -20.53, 16.2], [-2.15, 25.36, 16.35], [-26.4, 11.44, 16.33], [-11.27, -26.37, 16.35],
  [-18.01, -20.99, 24.38], [2.68, -24.41, 24.35], [-24.53, 14.16, 24.33], [-3.51, 26.45, 32.17], [1.39, 18.36, 32.35], [-25.58, -10.8, 32.35], [4.76, -25.07, 40.29], [16.93, 7.46, 40.36]];
/** Bearings of the two long tables, on the side of the ring the way through leaves free; they stand at 14.1 m. */
export const Q04B_TABLES = [235, 325] as const;
export const Q04B_ROUTES: Route[] = [
  { path: [[50, 0], [33, 0], [16, 0], [13, 5.4], [9.95, 9.95], [5.4, 13], [0, 14.1], [-5.4, 13], [-9.95, 9.95], [-13, 5.4], [-16, 0], [-33, 0], [-48, 0]], count: 9 }, // from the avenue side round the trunk to the promenade
  { path: [[0, -44], [0, -31.4], [-9.6, -29.9], [-18.4, -25.3], [-25.2, -18.3], [-29.8, -9.7], [-31.3, 0]], count: 6 }, // in from the neighbours' court, along the outer walk
  { path: [[9.6, -29.6], [4.9, -15]], count: 2 },
];
const crops = ['#6fa34a', '#4f8a43', '#8fb85a', '#a9c46c', '#a5624c', '#c9a24e', '#7d6a86'];

/** A leafy head 1 m in radius: eight folded leaves in two rounds, the inner one steeper. */
function rosette() {
  const v: number[] = [];
  for (let i = 0; i < 8; i++) {
    const inner = i > 4, a = i * TAU / (inner ? 3 : 5) + (inner ? .5 : 0), out = inner ? .55 : 1, up = inner ? 1.05 : .6, w = inner ? .4 : .5;
    const p = (r: number, s: number, y: number) => [cos(a) * r - sin(a) * s, y, sin(a) * r + cos(a) * s], root = p(0, 0, 0), tip = p(out, 0, up), l = p(out * .6, w, up * .8), q = p(out * .6, -w, up * .8), mid = p(out * .6, 0, up * .55);
    v.push(...root, ...l, ...mid, ...mid, ...l, ...tip, ...root, ...mid, ...q, ...q, ...mid, ...tip);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.computeVertexNormals();
  return g;
}
export function q04bGardens(model: T.Object3D) {
  const c = court('q04b-gardens'), B = Q04B_BED, inBed = (r: number, deg: number) => r > B.r0 - .3 && r < B.r1 + .3 && Array.from({ length: 20 }, (_, k) => q04bBed(k, r)).some(([a, b]) => ((deg % 360) + 360) % 360 > a - .5 && ((deg % 360) + 360) % 360 < b + .5);
  c.floor(Q04B_R, [12, 14.4, 16.6, 19.4, 22.2, 25, 27.8, 30.2], 20, (r, deg) => !inBed(r, deg));
  const plants: { x: number; y: number; z: number; s: number; c: string }[] = [];
  for (let k = 0; k < 20; k++) {
    const edge = (inset: number): P2[] => { const r0 = B.r0 + inset, r1 = B.r1 - inset, n = 7, line = (r: number) => { const [a, b] = q04bBed(k, r), d = inset / r / RAD; return Array.from({ length: n }, (_, i) => at(r, a + d + (b - a - 2 * d) * i / (n - 1))); }; return [...line(r1), ...line(r0).reverse()]; };
    const outer = edge(0), inner = edge(.28), top: Height = (x, z) => q04Ground(x, z) + .34;
    c.kit.add(new T.Mesh(drapedPolygon(inner, q04Ground, .27, 3), soil), new T.Mesh(skirt(outer, top, -.2, true), kerb), new T.Mesh(skirt(inner, top, -.2, true), kerb));
    for (let i = 0; i < outer.length; i++) { const j = (i + 1) % outer.length; c.kit.add(new T.Mesh(drapedPolygon([outer[i], outer[j], inner[j], inner[i]], top, 0, 3), kerb)); }
    // Rows follow the ring; every household grows its own mix.
    for (let r = B.r0 + .9, row = 0; r < B.r1 - .6; r += 1.15, row++) {
      const [a, b] = q04bBed(k, r), d = .75 / r / RAD, pick = rand(k * 17 + floor(row / 2)), color = crops[pick < .72 ? floor(pick / .18) : 4 + floor((pick - .72) / .0934)], size = .2 + rand(k * 5 + floor(row / 2)) * .16;
      if (rand(k * 7 + row) > .88) continue; // just harvested
      for (let q = a + d; q < b - d; q += .62 / r / RAD) { const [x, z] = at(r, q); if (Q04B_HOISTS.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < .9)) continue; plants.push({ x, y: q04Ground(x, z) + .27, z, s: size * 1.5 * (.85 + rand(q * 9 + r) * .3), c: color }); }
    }
    // Neighbours at the edge of their beds, with a crate on the kerb.
    if (rand(k * 3 + 1) > .4) { const [a, b] = q04bBed(k, B.r1), q = a + (b - a) * (.25 + rand(k) * .5); c.stand(at(B.r1 + .55, q), outward(q) + PI); }
    if (k % 3 === 0) { const [a, b] = q04bBed(k, B.r0), q = (a + b) / 2, [x, z] = at(B.r0 - .6, q), crate = c.at(x, z, outward(q)); box(crate, [.7, .3, .45], [0, .15, 0], timber, .02); for (const v of [-.18, .02, .2]) plants.push({ x: x + v, y: q04Ground(x, z) + .4, z: z + v * .3, s: .13, c: crops[(k + 4) % 7] }); c.stand(at(B.r0 - 1, q + 4), outward(q) + .4); }
  }
  // Two long tables on the ring round the trunk.
  for (const deg of Q04B_TABLES) {
    const [x, z] = at(14.1, deg), yaw = outward(deg), t = c.at(x, z, yaw);
    box(t, [7.2, .08, .95], [0, .75, 0], timber, .02); for (const a of [-3, 0, 3]) box(t, [.1, .72, .8], [a, .36, 0], timberDark, 0);
    for (const s of [-1, 1]) { box(t, [7, .07, .36], [0, .44, s * .95], timber, .01); for (const a of [-3, 3]) box(t, [.08, .42, .3], [a, .21, s * .95], timberDark, 0); for (let i = 0; i < 6; i++) if (rand(i * 7 + s + deg) > .45) { const a = -2.9 + i * 1.16, q = s * .95; c.seats.push([x + cos(yaw) * a + sin(yaw) * q, q04Ground(x, z) + .5, z - sin(yaw) * a + cos(yaw) * q, yaw + (s > 0 ? PI : 0)]); } }
    for (const a of [-2, -.4, 1.6]) box(t, [.4, .14, .3], [a, .86, 0], a < 0 ? stone : timberDark, .04);
  }
  // The basket lines: a post with its wheel in the bed, two thin ropes up to the house.
  for (const [x, z, high] of Q04B_HOISTS) {
    const y = q04Ground(x, z), p = c.at(x, z, Math.atan2(x, z), 0);
    box(p, [1.1, .08, 1.1], [0, .34, 0], stone, .02); for (const s of [-1, 1]) box(p, [.1, 1.2, .1], [s * .5, .9, 0], timberDark, 0); box(p, [1.1, .1, .12], [0, 1.5, 0], timberDark, 0);
    for (const s of [-1, 1]) { const rope = new T.Mesh(new T.CylinderGeometry(.035, .035, high - y - 1.5, 5), steel); rope.position.set(s * .42, (high - y + 1.5) / 2, 0); p.add(rope); }
  }
  const root = c.hang(model, Q04B_ROUTES), d = new T.Object3D(), tint = new T.Color();
  const greens = new T.InstancedMesh(rosette(), new T.MeshStandardMaterial({ roughness: .9, side: T.DoubleSide }), plants.length); greens.name = 'q04b-crops'; greens.receiveShadow = true;
  plants.forEach((p, i) => { d.position.set(p.x, p.y, p.z); d.rotation.set(0, i * 2.3, 0); d.scale.setScalar(p.s); d.updateMatrix(); greens.setMatrixAt(i, d.matrix); greens.setColorAt(i, tint.set(p.c)); }); greens.computeBoundingSphere();
  // Baskets with what was picked, each on its own time: up, a stop at the house, down, a stop in the bed.
  const baskets = new T.InstancedMesh(new T.CylinderGeometry(.36, .27, .42, 10), timber, Q04B_HOISTS.length), load = new T.InstancedMesh(new T.IcosahedronGeometry(.33, 1), new T.MeshStandardMaterial({ roughness: .9, flatShading: true }), Q04B_HOISTS.length);
  baskets.name = 'q04b-baskets'; load.name = 'q04b-basket-loads'; baskets.castShadow = true; baskets.frustumCulled = load.frustumCulled = false;
  Q04B_HOISTS.forEach((_, i) => load.setColorAt(i, tint.set(crops[i % crops.length])));
  d.rotation.set(0, 0, 0); d.scale.setScalar(1);
  const ride = (now: number) => {
    Q04B_HOISTS.forEach((h, i) => { const y = basketHeight(now, i); d.position.set(h[0], y, h[1]); d.updateMatrix(); baskets.setMatrixAt(i, d.matrix); d.position.y += .2; d.updateMatrix(); load.setMatrixAt(i, d.matrix); });
    baskets.instanceMatrix.needsUpdate = load.instanceMatrix.needsUpdate = true;
  };
  ride(0); addRotationMotion(root, ride);
  root.add(greens, baskets, load);
  return root;
}
/** Height of basket `i`: between 1 m over the bed and just under the house, at about 0.8 m/s. */
export function basketHeight(now: number, i: number) {
  const [x, z, high] = Q04B_HOISTS[i], low = q04Ground(x, z) + 1, top = high - .5, run = (top - low) / .8, stop = 6, t = ((now + i * 11.3) % (2 * (run + stop)) + 2 * (run + stop)) % (2 * (run + stop));
  const u = t < stop ? 0 : t < stop + run ? (t - stop) / run : t < 2 * stop + run ? 1 : 1 - (t - 2 * stop - run) / run;
  return low + (top - low) * u * u * (3 - 2 * u);
}

// ---- C: one table ----------------------------------------------------------------------------------------------------------------------
/** The ring table: middle radius, half width, height over the middle of the lot; its openings and its kitchens [from, to bearing]. */
export const Q04C_TABLE = { r: 26.2, half: .6, top: .87 } as const;
export const Q04C_R = 36;
export const Q04C_OPEN: readonly (readonly [number, number])[] = [[-38, -2], [86, 101], [175, 184], [259, 272.5]];
export const Q04C_KITCHENS = [65, 152, 204, 296] as const;
/** The two lift doors, facing north. */
export const Q04C_DOORS = { x: [-1.15, 1.15], z: 10.2 } as const;
const KITCHEN = 7; // half width, degrees
export const Q04C_TREES: readonly (readonly [number, number])[] = [[32, 20], [32, 60], [32.4, 112], [32, 160], [32.6, 198], [32.2, 246], [32, 290]];
export const Q04C_ROUTES: Route[] = [
  { path: [[-48, 0], [-30, 0], [-14, 1], [-6, 4.5], [6, 4.5], [14, 0], [25, -6], [48, -3]], count: 9 }, // promenade, under the floors, out to the avenue
  { path: [[-2, -44], [-1.4, -30], [-1.9, -25.2], [-4.5, -21], [-7, -14], [-7, 8], [-4.5, 17], [-4.4, 21], [-1.9, 25.2], [-1.4, 30], [0, 44]], count: 8 }, // from the court through the house
];

export function q04cTable(model: T.Object3D) {
  const c = court('q04c-table'), K = Q04C_TABLE, open = (d: number) => Q04C_OPEN.some(([a, b]) => { const q = ((d - a) % 360 + 360) % 360; return q < b - a; });
  c.floor(Q04C_R, [6, 10, 14, 18, 22, 24, 28.4, 32], 24);
  const arc = (r0: number, r1: number, a0: number, a1: number, y: number, h: number, m: T.Material) => {
    const s = new T.Shape(); s.absarc(0, 0, r1, -a1 * RAD, -a0 * RAD, false); s.absarc(0, 0, r0, -a0 * RAD, -a1 * RAD, true);
    const q = new T.Mesh(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: max(4, Math.ceil((a1 - a0) / 2)) }).rotateX(-PI / 2), m); q.position.y = y; q.castShadow = q.receiveShadow = true; c.kit.add(q);
  };
  const bar = (r: number, deg: number, size: [number, number, number], y: number, m: T.Material) => { const [x, z] = at(r, deg), g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = outward(deg); c.kit.add(g); box(g, size, [0, y, 0], m, .02); };
  // The stretches of table between the openings and the kitchens.
  const runs: [number, number][] = []; let from = NaN;
  for (let d = -38; d <= 322; d += .5) { const cut = d >= 322 || open(d) || Q04C_KITCHENS.some(k => abs(((d - k + 540) % 360) - 180) < KITCHEN); if (!cut && Number.isNaN(from)) from = d; if (cut && !Number.isNaN(from)) { runs.push([from, d]); from = NaN; } }
  runs.forEach(([a, b], n) => {
    if (b - a < 4) return;
    arc(K.r - K.half, K.r + K.half, a, b, K.top - .09, .09, timber); arc(K.r - .05, K.r + .05, a + .3, b - .3, K.top - .22, .13, timberDark);
    for (const s of [-1, 1]) arc(K.r + s * 1.15 - .2, K.r + s * 1.15 + .2, a + .6, b - .6, K.top - .39, .08, timber);
    for (let d = a + 1; d < b - .5; d += 4.6) { bar(K.r, d, [.12, .95, .9], K.top - .56, timberDark); for (const s of [-1, 1]) bar(K.r + s * 1.15, d + .8, [.1, .62, .3], K.top - .7, timberDark); }
    for (let d = a + 1.6, i = 0; d < b - 1.2; d += 1.7, i++) for (const s of [-1, 1]) if (rand(n * 91 + i * 3 + s) > .68) { const [x, z] = at(K.r + s * 1.15, d); c.seats.push([x, K.top - .3, z, outward(d) + (s > 0 ? PI : 0)]); if (rand(i + n * 5) > .35) bar(K.r + s * .28, d, [.3, .04, .24], K.top + .02, i % 3 ? stone : timberDark); }
    for (let d = a + 3; d < b - 2; d += 7.4) { bar(K.r, d, [.2, .22, .2], K.top + .11, i3(d)); }
  });
  // Open kitchens: a counter in the ring with a hob and a sink, pots and herbs on a low rack, someone cooking.
  Q04C_KITCHENS.forEach((d, n) => {
    arc(K.r - .8, K.r + .75, d - KITCHEN + .4, d + KITCHEN - .4, -.1, K.top + .06, stone); arc(K.r - .86, K.r + .81, d - KITCHEN + .3, d + KITCHEN - .3, K.top - .04, .07, timber);
    for (const s of [-1.9, 1.4]) bar(K.r - .1, d + s, [.9, .03, .6], K.top + .05, dark); for (const s of [-2.2, -1.6, 1.4]) bar(K.r - .1, d + s, [.34, .24, .34], K.top + .18, steel);
    bar(K.r, d + 4, [.8, .03, .5], K.top + .05, steel); bar(K.r + .5, d - 4.4, [1, .2, .24], K.top + .14, green3); bar(K.r + .2, d + .0, [.9, .06, .5], K.top + .06, timberDark);
    for (const s of [-KITCHEN + 1, KITCHEN - 1]) bar(K.r + .5, d + s, [.08, 2.5, .08], 1.2, trim);
    const a = at(K.r + .5, d - KITCHEN + 1), b = at(K.r + .5, d + KITCHEN - 1); bar(K.r * cos((KITCHEN - 1) * RAD) + .3, d, [Math.hypot(a[0] - b[0], a[1] - b[1]) + .2, .1, .5], 2.45, timber);
    for (let i = 0; i < 6; i++) bar(K.r * cos((KITCHEN - 1) * RAD) + .3, d - 4 + i * 1.6, [.22, .26, .22], 2.28, i % 2 ? steel : copper);
    c.stand(at(K.r - 1.35, d - 1.8), outward(d)); if (n % 2) c.stand(at(K.r - 1.4, d + 3), outward(d) + .3); c.stand(at(K.r + 1.5, d + 1.6), outward(d) + PI);
  });
  // The lift's own sills lie 33 cm under the block here. The paving runs on level into the car, so there is no step: a steel sill marks each door.
  for (const x of Q04C_DOORS.x) box(c.at(x, Q04C_DOORS.z, 0, .03), [1.15, .03, .34], [0, .01, 0], steel, 0);
  // Trees in round pits outside the ring, each with a seat.
  for (const [r, d] of Q04C_TREES) {
    const [x, z] = at(r, d), p = c.at(x, z, outward(d), 0); c.lay(sector(x, z, 0, 1.15, 0, TAU, .5), pit); c.lay(sector(x, z, 1.1, 1.3, 0, PI, .5), rimStone); c.lay(sector(x, z, 1.1, 1.3, PI, TAU, .5), rimStone);
    c.trees.push({ x, y: q04Ground(x, z), z, h: 6.2 + rand(d) * 1.2, crown: 2.1 + rand(d + 2) * .4, form: 'round' });
    box(p, [2.2, .1, .5], [0, .45, 1.8], timber, .03); for (const s of [-.8, .8]) box(p, [.1, .42, .44], [s, .21, 1.8], timberDark, 0); if (rand(d * 3) > .4) { const [sx, sz] = at(r + 1.8, d); c.seats.push([sx, q04Ground(sx, sz) + .52, sz, outward(d)]); }
  }
  for (const [r, d, q] of [[30, 226, 1], [30.6, 227.5, -2.2], [12, 120, .3], [12.8, 121, 3], [17, 250, 1.4], [30, -10, 2]] as const) c.stand(at(r, d), q);
  return c.hang(model, Q04C_ROUTES);
}
const pit = layer('#6d7450', 4), green3 = paint('#6fa34a', .95), copper = paint('#b9744a', .45, .4), i3 = (d: number) => [green3, copper, stone][floor(abs(d)) % 3];
