// What each Q07 building puts on the stone it shares (surroundings-27 Phase B, 2026-12-09; targets and prompts: artifacts/surroundings-27).
// The ground itself, its slopes and its tree pits are src/q07Ground.ts. Each building has one idea of its own:
//   A hung floors  - open ground: nothing stands under the building, so its shade is a square with long tables, a market and a dance floor.
//   B egg pods     - rooms that come down: two homes from the tower rest in cradles on the street, with a doorstep; the third cradle is empty.
//   C added floors - layers of time: the old street with its setts, kerbs and tram rails stays where it was, the later paving is laid round it.
// Platform metres: u along the avenue, v towards it (src/q07Ground.ts), y in world metres.
import * as T from 'three';
import { box, dark, paint, trim } from './cityRig.ts';
import { ribbon, sector, type P2 } from './drapedGround.ts';
import { glowLayer, groundKit, layer } from './groundKit.ts';
import { POD_TOWER } from './layout.ts';
import { placePeople, plantFlowers, type Person } from './lotSurroundings.ts';
import { Q07_REACH, Q07_SIDE_WAY, q07Level } from './q07Ground.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';
import { bench } from './siteSurrounds.ts';

const { PI, sin, cos, abs, hypot, floor } = Math;
const rand = (k: number) => { const v = sin(k * 57.31 + 19.7) * 28411.33; return v - floor(v); };
type Seat = [number, number, number, number];
const joint = layer('#bdb2a0', 1), timber = paint('#a17c5c', .8), timberDark = paint('#75583f', .85), stone = paint('#e6ddcb', .8), green = paint('#7f9f5c', .95), canvas = ['#e8b39b', '#efe3cf', '#d98e6c', '#c9d3b4'].map(c => paint(c, .9)),
  goods = ['#c8553d', '#e0a03a', '#6d9a5b', '#e9d48a'].map(c => paint(c, .8)), parasol = paint('#f0b23e', .9);

const podLamp = new T.MeshStandardMaterial({ color: '#fff1cf', emissive: '#ffd796', emissiveIntensity: .7, roughness: .4 });

/** The court's frame: a ground kit in platform metres with its people; `hang` sets it under the placed `model`. */
function court(name: string) {
  const g = groundKit(name, q07Level), people: Person[] = [], seats: Seat[] = [];
  return { ...g, people, seats,
    stand(u: number, v: number, yaw: number, lift = .04) { people.push({ x: u, y: q07Level(u, v) + lift, z: v, yaw, walk: false }); },
    sit(u: number, v: number, yaw: number, h = .47) { seats.push([u, q07Level(u, v) + .04 + h, v, yaw]); },
    hang(model: T.Object3D, routes: Route[]) {
      g.finish();
      placePeople(g.root, people, 0); seatPeople(g.root, seats, `${name}-seated`);
      addRotationMotion(g.root, routeWalkers(g.root, routes, (u, v) => q07Level(u, v) + .04, `${name}-walkers`));
      g.root.applyMatrix4(new T.Matrix4().makeRotationY(POD_TOWER.yaw).setPosition(POD_TOWER.x, 0, POD_TOWER.z));
      return g.under(model);
    } };
}
type Court = ReturnType<typeof court>;
/** Fine slab joints, 2.4 by 1.2 m in bond, over the platform where `open`; they divide the stone's own 2.4 m tiles, so the two line up. */
function slabs(c: Court, open: (u: number, v: number) => boolean) {
  const { halfWidth: W, halfDepth: D } = POD_TOWER;
  for (let v = -D, k = 0; v < D - 1; v += 1.2, k++) {
    let from = NaN;
    if (k % 2) for (let i = 0; i <= 62; i++) {
      const u = -W + i, ok = i < 62 && open(u + .5, v);
      if (ok && Number.isNaN(from)) from = u;
      if (!ok && !Number.isNaN(from)) { c.lay(ribbon([[from, v], [u, v]], .03), joint, undefined, 70); from = NaN; }
    }
    if (k % 2) for (let u = -W + 1.2; u < W; u += 2.4) if (open(u, v + .6)) c.lay(ribbon([[u, v], [u, v + 1.2]], .03), joint, undefined, 70);
  }
}
/** The coffee bar west of the link with its three parasols, as the avenue knows it. */
function coffee(c: Court) {
  const b = c.at(-7.6, 23.2);
  box(b, [3.4, .12, 2.4], [0, .06, 0], stone, .02); box(b, [3.2, 2.5, .1], [0, 1.35, -1.05], timber, .01); for (const x of [-1.55, 1.55]) box(b, [.1, 2.5, 2.1], [x, 1.35, 0], timber, .01);
  for (let k = 0; k < 13; k++) box(b, [.17, .94, .06], [-1.5 + k * .25, .59, 1.04], timberDark, 0);
  box(b, [3.5, .08, .7], [0, 1.1, 1.05], stone, .02); box(b, [3.9, .16, 3], [0, 2.72, .2], trim, .04); box(b, [3.6, .05, .1], [0, 2.6, 1.6], podLamp, 0);
  for (const y of [1.55, 2]) { box(b, [2.8, .05, .3], [0, y, -.85], stone, 0); for (let k = 0; k < 9; k++) box(b, [.16, .2, .16], [-1.2 + k * .3, y + .13, -.85], goods[k % 4], .03); }
  box(b, [.6, .5, .45], [.9, 1.4, .95], dark, .05); c.stand(-7.8, 23.2, 0, .14);
  for (const [i, [u, v]] of ([[-11.2, 26.4], [-7.2, 27], [-4.4, 20.6]] as P2[]).entries()) {
    const t = c.at(u, v), top = new T.Mesh(new T.CylinderGeometry(.6, .6, .06, 16), stone); top.position.y = .75; t.add(top);
    box(t, [.06, 2.4, .06], [0, 1.2, 0], dark, 0); const shade = new T.Mesh(new T.ConeGeometry(1.5, .5, 12), parasol); shade.position.y = 2.5; t.add(shade);
    for (const a of [0, PI]) { const q = a + i; box(c.at(u + sin(q) * .95, v + cos(q) * .95, q), [.42, .45, .42], [0, .22, 0], timber, .05); if ((i + a) % 2 < 1.9) c.sit(u + sin(q) * .95, v + cos(q) * .95, q + PI); }
  }
  c.stand(-6.6, 25.4, PI); c.stand(-8.4, 25.6, PI - .3);
}

// ---- A: the square under the hung floors -------------------------------------------------------------------------------------------
/** Long tables [u, v, turn], the timber floor (centre, half sizes), market stalls [u, v, yaw] and the game tables. */
export const Q07A_TABLES: readonly (readonly [number, number, number])[] = [[-26, -18, 0], [-18.6, -18, 0], [-26, -12.4, 0], [-18.6, -12.4, 0], [-9, -17, 0], [-1.6, -17, 0], [12, 9, PI / 2], [16.4, 9, PI / 2]];
export const Q07A_FLOOR = { u: -20, v: 12.4, hu: 5.4, hv: 4.8 } as const;
export const Q07A_STALLS: readonly (readonly [number, number, number])[] = [[-9.4, 5, -PI / 2], [-9.4, 9.4, -PI / 2], [-9.4, 13.8, -PI / 2], [-4.6, 5, PI / 2], [-4.6, 9.4, PI / 2], [-4.6, 13.8, PI / 2]];
export const Q07A_GAMES: P2[] = [[8, -14], [14, -14], [8, -7.5], [14, -7.5]];
/** The four strut feet, each in a planted ring with a seat edge. */
export const Q07_FEET: P2[] = [[-16, -25], [-16, 25], [16, -25], [16, 25]];
export const Q07A_ROUTES: Route[] = [
  { path: [[0, 37.5], [0, 29.4], [4.6, 24], [2, 16], [.6, 4], [-1, -5], [-5, -8], [-14.4, -7], [-14.4, -21]], count: 8 }, // avenue, past the lift, behind the market, to the tables
  { path: [[-35, 18.6], [-27, 19], [-13, 18.6], [-12.4, 4], [-11.4, .6], [-6.8, .2], [3, 1], [20, 1], [34, 2]], count: 9 }, // west path, along the market, out on the east side
  { path: [[-7, 16.6], [-7, 2.6]], count: 4 }, // down the middle of the market
];
const board = layer('#a5815f', 3, .85), boardLine = layer('#7d6046', 4, .9), boardEdge = layer('#efe6d4', 4), soil = paint('#5d6b45', 1), tt = paint('#4f8a86', .7);

export function q07aSquare(model: T.Object3D) {
  const c = court('q07a-square'), F = Q07A_FLOOR;
  slabs(c, (u, v) => !(abs(u - F.u) < F.hu && abs(v - F.v) < F.hv) && hypot(u, v - 24) > 3.8);
  // Long tables with a bench on both sides.
  Q07A_TABLES.forEach(([u, v, turn], i) => {
    const t = c.at(u, v, turn);
    for (let k = 0; k < 5; k++) box(t, [5.6, .07, .19], [0, .74, (k - 2) * .205], timber, 0);
    for (const x of [-2.2, 2.2]) box(t, [.1, .72, .86], [x, .36, 0], timberDark, .02);
    for (const s of [-1, 1]) { box(t, [5.6, .07, .4], [0, .44, s * .95], timber, .01); for (const x of [-2.2, 2.2]) box(t, [.08, .42, .34], [x, .21, s * .95], timberDark, 0); }
    for (let k = 0; k < 3; k++) { const p = new T.Mesh(new T.CylinderGeometry(.16, .13, .05, 12), stone); p.position.set(-1.7 + k * 1.6 + rand(i * 7 + k) * .5, .8, (k % 2 - .5) * .4); t.add(p); }
    box(t, [.22, .18, .22], [.5, .86, 0], goods[i % 4], .06);
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) if (rand(i * 31 + k * 3 + s) > .66) { const x = -2.1 + k * 1.02, z = s * .95; c.sit(u + cos(turn) * x + sin(turn) * z, v - sin(turn) * x + cos(turn) * z, turn + (s > 0 ? PI : 0)); }
  });
  // The dance floor: boards flush in the stone inside a pale edge.
  const at = (a: number, b: number): P2 => [F.u + a * F.hu, F.v + b * F.hv];
  c.lay([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)], board, undefined, 60);
  for (let v = F.v - F.hv + .4; v < F.v + F.hv - .1; v += .4) c.lay(ribbon([[F.u - F.hu, v], [F.u + F.hu, v]], .04), boardLine, undefined, 60);
  c.lay(ribbon([at(-1, -1), at(1, -1), at(1, 1), at(-1, 1), at(-1, -1)], .24), boardEdge, undefined, 60);
  for (const [a, b] of [[-.45, -.3], [.35, .3]]) { const [u, v] = at(a, b), q = a * 5; c.stand(u, v, q); c.stand(u + sin(q) * .8, v + cos(q) * .8, q + PI); }
  // The market: two rows of three stalls back to the walks, open to the lane between them.
  Q07A_STALLS.forEach(([u, v, yaw], i) => {
    const s = c.at(u, v, yaw);
    box(s, [3, .86, 1], [0, .43, .5], timber, .03); box(s, [3.1, .07, 1.2], [0, .9, .5], stone, .01);
    for (const x of [-1.6, 1.6]) for (const z of [-1.1, 1.2]) box(s, [.08, z > 0 ? 2.3 : 2.5, .08], [x, z > 0 ? 1.15 : 1.25, z], trim, 0);
    const roof = new T.Mesh(new T.ConeGeometry(2.55, .9, 4).rotateY(PI / 4), canvas[i % 4]); roof.position.set(0, 2.85, .05); roof.castShadow = true; s.add(roof);
    for (let k = 0; k < 5; k++) { box(s, [.5, .12, .74], [-1.16 + k * .58, .99, .5], timberDark, 0); for (let n = 0; n < 4; n++) box(s, [.19, .17, .2], [-1.27 + k * .58 + n % 2 * .22, 1.09, .3 + (n >> 1) * .34], goods[(k + i + (n === 3 ? 1 : 0)) % 4], .06); }
    const p = (x: number, z: number): P2 => [u + cos(yaw) * x + sin(yaw) * z, v - sin(yaw) * x + cos(yaw) * z];
    c.stand(...p(.2, -.5), yaw); c.stand(...p(-.8, 1.7), yaw + PI); if (i % 2) c.stand(...p(.7, 1.8), yaw + PI - .4);
  });
  // Table tennis deep in the shade.
  Q07A_GAMES.forEach(([u, v], i) => {
    const t = c.at(u, v); box(t, [2.74, .06, 1.52], [0, .76, 0], tt, 0); box(t, [.03, .16, 1.7], [0, .87, 0], trim, 0); for (const x of [-.9, .9]) box(t, [.12, .74, 1.1], [x, .37, 0], stone, .02);
    c.stand(u - 2.2, v + .2, PI / 2); c.stand(u + 2.2, v - .2, -PI / 2); if (i % 2) c.stand(u + .4, v + 2, PI);
  });
  // Nobody walks into a cable: each foot stands in a planted ring with a timber seat edge.
  const shrubs: [number, number, number, number][] = [];
  for (const [u, v] of Q07_FEET) {
    const r = c.at(u, v, 0, 0), ring = (a: number, b: number, h: number, m: T.Material, y0: number) => { const s = new T.Shape().absarc(0, 0, b, 0, PI * 2, false); s.holes.push(new T.Path().absarc(0, 0, a, 0, PI * 2, true)); const q = new T.Mesh(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 28 }).rotateX(-PI / 2), m); q.position.y = y0; q.castShadow = q.receiveShadow = true; r.add(q); };
    ring(2.1, 2.75, .4, stone, 0); ring(2.15, 2.8, .07, timber, .4);
    const bed = new T.Mesh(new T.CircleGeometry(2.12, 28).rotateX(-PI / 2), soil); bed.position.y = .3; r.add(bed);
    for (let k = 0; k < 16; k++) { const a = k / 16 * PI * 2 + rand(k) * .2, q = 1.68 + rand(k + 9) * .16, m = new T.Mesh(new T.IcosahedronGeometry(.34 + rand(k + 5) * .1, 1), green); m.scale.y = .8; m.position.set(cos(a) * q, .42, sin(a) * q); m.castShadow = true; r.add(m); shrubs.push([u + cos(a) * q, q07Level(u, v) + .62, v + sin(a) * q, k]); }
    for (const a of [.4, 1.3, 3.5, 4.6]) if (rand(u + v * 3 + a) > .25) c.sit(u + sin(a) * 2.5, v + cos(a) * 2.5, a, .45);
  }
  coffee(c); plantFlowers(c.root, shrubs);
  for (const v of [8, 12.4, 16.8]) { bench(c.at(-28.6, v, PI / 2)); if (v !== 12.4) c.sit(-28.6, v + .4, PI / 2); }
  for (const [u, v, q] of [[22, -4, 1], [22.8, -3.4, -2], [5, -22, .4], [6, -21.6, -1]]) c.stand(u, v, q);
  return c.hang(model, Q07A_ROUTES);
}

// ---- B: pods that have come down ----------------------------------------------------------------------------------------------------
/** Cradles on the street side: [u, v, the pod that rests there]. The pods are copies of two in the tower's back wall, placed as its build script lists them. */
export const Q07B_CRADLES: readonly (readonly [number, number, 'sage' | 'pink' | null])[] = [[-16, 25.4, 'pink'], [8.6, 25.2, 'sage'], [-7.6, 26.4, null]];
export const Q07B_CRADLE = 3.5;
const POD = { sage: { at: [9, 24.9, 15.6], size: [7.4, 4.2, 5] }, pink: { at: [-6, 15.9, 15.4], size: [7, 4, 4.8] } } as const;
/** How deep a pod sits in its cradle: its floor then lies one step over the paving. */
const SINK = .95;
export const Q07B_ROUTES: Route[] = [
  { path: [[0, 37.5], [0, 29], [.4, 21], [3.4, 18.4]], count: 6 }, // avenue to the doors
  { path: [[-35, 33.8], [-17, 33.6], [-8, 32.4], [0, 32.2], [11.5, 32.2]], count: 8 }, // along the street, past the doorsteps, to the stop
  { path: [[-25, 28], [-21.6, 18.4], [-10, 18.6], [3, 18.6], [12, 18.4]], count: 5 }, // between the pods and the tower
];
const bowl = paint('#a9c4c0', .6), surround = layer('#c4b8a3', 2), rim = paint('#f4efe4', .6), ringGlow = glowLayer('#ffd9a0', 5, .6), doorWood = paint('#9a6238', .7), steel = paint('#5a6b73', .4, .4), soilB = layer('#5f6b44', 3), bedEdge = layer('#efe8da', 2);

export function q07bStreet(tower: T.Object3D) {
  const c = court('q07b-street'), dots: [number, number, number, number][] = [];
  slabs(c, (u, v) => !(abs(u) < 18.5 && abs(v) < 17) && Q07B_CRADLES.every(([a, b]) => hypot(u - a, v - b) > Q07B_CRADLE + 1.1));
  for (const [u, v, pod] of Q07B_CRADLES) {
    // A shallow stone bowl with a seat-high rim and a thin ring of light.
    const g = c.at(u, v, 0, 0), R = Q07B_CRADLE, profile = [[0, .05], [1.2, .06], [2.1, .12], [2.8, .25], [3.1, .4], [3.2, .42], [R - .05, .42], [R, .36], [R, -.3]].map(([x, y]) => new T.Vector2(x, y));
    const b = new T.Mesh(new T.LatheGeometry(profile, 48), pod ? rim : bowl); (b.material as T.Material).side = T.DoubleSide; b.castShadow = b.receiveShadow = true; g.add(b);
    c.lay(sector(u, v, R - .1, R + 1.1, 0, PI, .6), surround); c.lay(sector(u, v, R - .1, R + 1.1, PI, PI * 2, .6), surround);
    c.lay(sector(u, v, R + .1, R + .24, 0, PI, .6), ringGlow); c.lay(sector(u, v, R + .1, R + .24, PI, PI * 2, .6), ringGlow);
    if (!pod) { // children play in the empty one
      for (const [a, r, q] of [[.4, 1.1, 2], [2.4, 1.4, 5], [4.4, .9, 1]]) c.people.push({ x: u + cos(a) * r, y: q07Level(u, v) + .08, z: v + sin(a) * r, yaw: q, walk: false });
      for (const a of [2.6, 3.1, .3]) c.sit(u + sin(a) * 3.3, v + cos(a) * 3.3, a + PI, .4);
      continue;
    }
    const home = new T.Group(), [L, H, D] = POD[pod].size; home.position.y = H / 2 - SINK; home.rotation.y = PI; g.add(home); home.add(...liftPod(tower, pod));
    // Its front door stands beside the window under a small white hood, with one broad step down to the street.
    const a = pod === 'sage' ? .95 : -.95, dx = sin(a) * L / 2 * .9, dz = cos(a) * D / 2 * .94, door = new T.Group(); door.position.set(dx, 0, dz); door.rotation.y = a * .62; g.add(door);
    const arch = (w: number, h: number) => { const s = new T.Shape(); s.moveTo(-w, 0); s.lineTo(-w, h - w); s.absarc(0, h - w, w, PI, 0, true); s.lineTo(w, 0); return s; };
    const hood = arch(.86, 2.5); hood.holes.push(new T.Path(arch(.66, 2.3).getPoints(16))); const hoodMesh = new T.Mesh(new T.ExtrudeGeometry(hood, { depth: 1.7, bevelEnabled: false, curveSegments: 16 }), rim); hoodMesh.position.set(0, .2, -.8); hoodMesh.castShadow = true; door.add(hoodMesh);
    const leafMesh = new T.Mesh(new T.ExtrudeGeometry(arch(.66, 2.3), { depth: .06, bevelEnabled: false, curveSegments: 16 }), doorWood); leafMesh.position.set(0, .2, .5); door.add(leafMesh); box(door, [.05, .26, .06], [.44, 1.25, .6], trim, 0);
    const pane = new T.Mesh(new T.CircleGeometry(.24, 20), podLamp); pane.position.set(0, 1.85, .575); door.add(pane);
    box(door, [2.2, .38, 1.5], [0, .16, 1.1], stone, .03); box(door, [2.2, .2, .5], [0, .1, 2.05], stone, .03);
    const out = (x: number, z: number): P2 => { const q = a * .62, X = u + dx, Z = v + dz; return [X + cos(q) * x + sin(q) * z, Z - sin(q) * x + cos(q) * z]; };
    // The household's things: a chair and a plant on the doorstep, a bicycle, a garden the size of a doormat on each side.
    const s = a > 0 ? 1 : -1; box(door, [.46, .46, .44], [.8 * s, .56, 1], timber, .04); box(door, [.46, .5, .07], [.8 * s, 1, .8], timber, .02);
    const pot = new T.Mesh(new T.CylinderGeometry(.22, .16, .4, 12), goods[0]), bush = new T.Mesh(new T.IcosahedronGeometry(.38, 1), green); pot.position.set(-.85 * s, .55, 1.1); bush.position.set(-.85 * s, 1, 1.1); door.add(pot, bush);
    const bike = c.at(...out(2.3 * s, 1.6), a * .62 + .5); for (const z of [-.54, .54]) { const w = new T.Mesh(new T.TorusGeometry(.32, .035, 5, 16).rotateY(PI / 2), dark); w.position.set(0, .35, z); bike.add(w); }
    const tube = (y0: number, z0: number, y1: number, z1: number) => { box(bike, [.06, .06, hypot(y1 - y0, z1 - z0)], [0, (y0 + y1) / 2, (z0 + z1) / 2], s > 0 ? goods[0] : steel, 0).rotation.x = -Math.atan2(y1 - y0, z1 - z0); };
    tube(.35, -.54, .38, -.05); tube(.38, -.05, .82, -.22); tube(.38, -.05, .78, .38); tube(.35, .54, .98, .34); tube(.35, -.54, .74, -.2); box(bike, [.14, .06, .28], [0, .86, -.24], dark, 0); box(bike, [.5, .05, .05], [0, 1, .33], dark, 0);
    for (const [gu, w] of [[-2.2 * s, 1.5], [-4.4 * s, 1.5]]) {
      const [x, z] = [u + dx + gu, v + 4.5], bed: P2[] = [[x - w / 2, z - .5], [x + w / 2, z - .5], [x + w / 2, z + .6], [x - w / 2, z + .6]];
      c.lay(ribbon([...bed, bed[0]], .2), bedEdge); c.lay(bed, soilB);
      for (let k = 0; k < 9; k++) { const px = x - w / 2 + .2 + rand(k + u) * (w - .4), pz = z - .35 + rand(k + v) * .8, m = c.at(px, pz), h = new T.Mesh(new T.IcosahedronGeometry(.17 + rand(k) * .1, 0), green); h.position.y = .1; m.add(h); if (k % 2) dots.push([px, q07Level(px, pz) + .22, pz, k]); }
    }
    // Neighbours talk at the doorstep: one sits on the chair, two have stopped in the street.
    const [cu, cv] = out(.8 * s, 1.1); c.seats.push([cu, q07Level(u, v) + .82, cv, a * .62]);
    c.stand(...out(.3 * s, 3), a * .62 + PI); c.stand(...out(1.3 * s, 3.2), a * .62 + PI + .5);
  }
  plantFlowers(c.root, dots);
  for (const [u, v, q] of [[-21, 17.6, 1], [-20, 17.8, -1.4], [14.4, 19, 2.6], [-23, -14, 1.2], [-22.2, -13.6, -2], [22, -8, .5]]) c.stand(u, v, q);
  for (const v of [-10, -2, 6]) { bench(c.at(-29, v, PI / 2)); bench(c.at(29, v, -PI / 2)); c.sit(v > 0 ? 29 : -29, v + .3, v > 0 ? -PI / 2 : PI / 2); }
  return c.hang(tower, Q07B_ROUTES);
}

/** One of the tower's own pods in its local frame (window towards -z): the faces of the model that lie inside the pod's egg, room and resident included, without the struts that hold it. */
function liftPod(tower: T.Object3D, name: keyof typeof POD) {
  const { at, size } = POD[name], out: T.Mesh[] = [], v = new T.Vector3(), n = new T.Vector3();
  tower.updateWorldMatrix(true, true); const inverse = tower.matrixWorld.clone().invert();
  // The build turned these pods by pi: local = centre - model, across and deep.
  const toPod = new T.Matrix4().makeRotationY(PI).multiply(new T.Matrix4().makeTranslation(-at[0], -at[1], -at[2])).multiply(inverse);
  let sage: T.Material | undefined; tower.traverse(o => { const m = (o as T.Mesh).material as T.Material | undefined; if (m?.name === 'pft_pod_s') sage = m; });
  tower.traverse(o => {
    const mesh = o as T.Mesh; if (!mesh.isMesh || Array.isArray(mesh.material) || !/^pft_(?!concrete|green|leaf|vine|arch|crop|rail|slate|room|shop|paving|flower)/.test(mesh.material.name)) return;
    const { position, normal } = mesh.geometry.attributes, index = mesh.geometry.index, count = index?.count ?? position.count, m = toPod.clone().multiply(mesh.matrixWorld), nm = new T.Matrix3().getNormalMatrix(m);
    // White is also the struts': only what lies on the window's rim and bars, in front of the egg's flank, is the pod's own.
    const white = mesh.material.name === 'pft_white', inside = new Float32Array(position.count);
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(m); const x = v.x / (size[0] / 2), f = 1 - .12 * x, r = hypot(x, v.y / (size[1] / 2 * f), v.z / (size[2] / 2 * f));
      inside[i] = r < 1.05 && (!white || (v.z < -size[2] * .2 && (x / .68) ** 2 + ((v.y - size[1] * .11) / (size[1] * .33)) ** 2 < 1.3)) ? 1 : 0;
    }
    const pos: number[] = [], nor: number[] = [];
    for (let i = 0; i < count; i += 3) {
      const t = [0, 1, 2].map(k => index ? index.getX(i + k) : i + k); if (!t.every(k => inside[k])) continue;
      for (const k of t) { v.fromBufferAttribute(position, k).applyMatrix4(m); pos.push(v.x, v.y, v.z); n.fromBufferAttribute(normal, k).applyMatrix3(nm).normalize(); nor.push(n.x, n.y, n.z); }
    }
    if (!pos.length) return;
    const geometry = new T.BufferGeometry(); geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geometry.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    // The tower's cream shell would be lost on the warm stone: that home wears the tower's sage.
    const part = new T.Mesh(geometry, mesh.material.name === 'pft_pod_y' && sage ? sage : mesh.material); part.castShadow = !mesh.material.transparent; out.push(part);
  });
  return out;
}

// ---- C: the old street stays in the ground ------------------------------------------------------------------------------------------
/** The old street in front of the porch (setts between two granite kerbs, one pair of rails) and the band of the second age round the house. The
 * street runs on to the stone's edge on both sides, where the block's walk takes it (rex 2026-12-09: ending in the square it looked cut off). */
export const Q07C_STREET = { v0: Q07_SIDE_WAY - 2.2, v1: Q07_SIDE_WAY + 2.2, u: POD_TOWER.halfWidth + Q07_REACH.side - .35 } as const, Q07C_BAND = { inner: 20.4, outer: 24.6, back: -19.4 } as const;
export const Q07C_BENCHES: readonly (readonly [number, number, number])[] = [[-15, 15.3, 0], [-10.6, 15.3, 0], [10.6, 15.3, 0], [15, 15.3, 0], [-15.6, 20.9, PI], [9, 20.9, PI], [13.6, 20.9, PI],
  [20, 8, PI / 2], [20, -2, PI / 2], [25, 3, -PI / 2], [25, -9, -PI / 2], [-20, 8, -PI / 2], [-20, -2, -PI / 2], [-25, 3, PI / 2], [-25, -9, PI / 2]];
export const Q07C_ROUTES: Route[] = [
  { path: [[0, 37.5], [0, 28], [0, 21], [0, 16.4]], count: 7 }, // avenue, over the old street, to the porch
  { path: [[-35, 18], [-26, 18], [-10, 18.2], [10, 18], [26, 18.1], [35, 18]], count: 9 }, // along the old street
  { path: [[-22.5, 16], [-22.5, -17.6], [0, -17.8], [22.5, -17.6], [22.5, 16]], count: 7 }, // round the house on the second age
];
const sett = layer('#67635f', 2, .9), settTones = ['#7a756f', '#59565a', '#6f665c'].map(c => layer(c, 3, .9)), settJoint = layer('#4a4744', 4, 1), granite = layer('#b4aea5', 5, .85), rail = layer('#8a5a3c', 6, .5), groove = layer('#2e2b29', 5, 1),
  glassPave = layer('#62676b', 2, .5), glassJoint = layer('#868b8d', 3, .6), porchStone = layer('#e9dcb9', 1, .85);

export function q07cLayers(model: T.Object3D) {
  const c = court('q07c-layers'), S = Q07C_STREET, B = Q07C_BAND, rect = (a: number, b: number, e: number, f: number): P2[] => [[a, e], [b, e], [b, f], [a, f]];
  // The newest stone outside, the house's own warm stone inside.
  slabs(c, (u, v) => (v > S.v1 + .3 || v < B.back - .2 || abs(u) > B.outer + .1) && !(v > S.v0 - .3 && v < S.v1 + .3 && abs(u) < S.u));
  c.lay(rect(-B.inner, B.inner, B.back + 4.2, S.v0), porchStone, (u, v) => Math.max(abs(u) - 16.2, abs(v) - 12.2), 4);
  for (let v = B.back + 5.4; v < S.v0; v += 1.2) for (const s of [-1, 1]) if (abs(v) < 12.4) c.lay(ribbon([[s * 16.3, v], [s * B.inner, v]], .035), joint, undefined, 60); else if (s > 0) c.lay(ribbon([[-B.inner, v], [B.inner, v]], .035), joint, undefined, 60);
  // Second age: dark glass-grey slabs of the storey added on top of the old house, round three sides.
  for (const s of [-1, 1]) {
    c.lay(rect(...(s < 0 ? [-B.outer, -B.inner] : [B.inner, B.outer]) as [number, number], B.back, S.v0), glassPave, undefined, 60);
    for (let v = B.back + 2.1; v < S.v0; v += 2.1) c.lay(ribbon([[s * B.inner, v], [s * B.outer, v]], .05), glassJoint, undefined, 60);
    c.lay(ribbon([[s * (B.inner + 2.1), B.back + 4.2], [s * (B.inner + 2.1), S.v0]], .05), glassJoint, undefined, 60);
  }
  c.lay(rect(-B.inner, B.inner, B.back, B.back + 4.2), glassPave, undefined, 60); c.lay(ribbon([[-B.outer, B.back + 2.1], [B.outer, B.back + 2.1]], .05), glassJoint, undefined, 60);
  for (let u = -B.inner; u <= B.inner + .1; u += 2.04) c.lay(ribbon([[u, B.back], [u, B.back + 4.2]], .05), glassJoint, undefined, 60);
  // First age: the street as it was, worn setts in rows, their colours uneven, a granite kerb each side and the two rails.
  c.lay(rect(-S.u, S.u, S.v0, S.v1), sett, undefined, 60);
  const rows = 11, row = (S.v1 - S.v0) / rows;
  for (let j = 0; j < rows; j++) {
    const v = S.v0 + j * row; if (j) c.lay(ribbon([[-S.u, v], [S.u, v]], .045), settJoint, undefined, 60);
    for (let u = -S.u + (j % 2) * .3, k = j * 200; u < S.u - .1; u += .6, k++) { c.lay(ribbon([[u, v], [u, v + row]], .045), settJoint, undefined, 60); const q = rand(k); if (q < .5 && u + .6 < S.u) c.lay(rect(u, u + .6, v, v + row), settTones[floor(q * 6)], undefined, 60); }
  }
  for (const v of [S.v0, S.v1]) { c.lay(ribbon([[-S.u, v], [S.u, v]], .34), granite, undefined, 60); for (let u = -S.u + 1.1; u < S.u; u += 1.1) c.lay(ribbon([[u, v - .17], [u, v + .17]], .03), rail, undefined, 60); }
  for (const v of [Q07_SIDE_WAY - .72, Q07_SIDE_WAY + .72]) { c.lay(ribbon([[-S.u, v + .07], [S.u, v + .07]], .1), groove, undefined, 60); c.lay(ribbon([[-S.u, v], [S.u, v]], .085), rail, undefined, 60); }
  // Long plain benches exactly on the joint between two ages.
  Q07C_BENCHES.forEach(([u, v, yaw], i) => {
    const b = c.at(u, v, yaw); box(b, [3.6, .1, .56], [0, .44, 0], timber, .02); for (const x of [-1.3, 1.3]) box(b, [.3, .4, .5], [x, .2, 0], stone, .02);
    for (const x of [-1.1, 0, 1]) if (rand(i * 5 + x) > .52) c.sit(u + cos(yaw) * x, v - sin(yaw) * x, yaw + (rand(i + x) > .3 ? 0 : PI));
  });
  coffee(c);
  for (const [u, v, q] of [[-3.4, 16.8, 1.2], [-2.6, 17, -1.6], [5.4, 22.6, 2], [6.2, 23.2, -1.2], [3.2, 15.2, .4], [-21, 11, 2], [21.8, 12, 1], [22.4, 12.8, -2.2]]) c.stand(u, v, q);
  return c.hang(model, Q07C_ROUTES);
}
