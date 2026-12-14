// Q02-A, the water that has worked (surroundings-27 Phase B, 2026-12-09; target and prompt: artifacts/surroundings-27): a screw lifts the water of the last
// fall out of the pool to the deck, from where it runs on by itself: over small weirs in a straight stone channel round the platform, beside the walk
// to the shore, into a shallow basin on the promenade. Sea steps face the city, trees stand in rows. It replaces a bare tray with scattered trees.
// Metres in the frame of the platform (src/hydroTerrace.ts `site`): deck at y 0, x towards the pool, z towards the city.
import * as T from 'three';
import { box, paint, publicLight } from './cityRig.ts';
import { ribbon, type Height, type P2 } from './drapedGround.ts';
import { groundKit, layer } from './groundKit.ts';
import { placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { editIslands } from './meshIslands.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';

const { PI, sin, cos, hypot, min, max, atan2 } = Math;
/** The walk to the shore in this frame: start, unit direction, its side with the channel, length to the kerb, and how far it falls to there. */
export const Q02A_WALK = (() => { const dx = -78.23 + 139, dz = -346.62 + 380, l = hypot(dx, dz), u: P2 = [-dx / l, dz / l]; return { from: [-31, -5] as P2, u, s: [u[1], -u[0]] as P2, length: l, fall: 1.08 }; })();
const along = (t: number, s: number): [number, number] => [Q02A_WALK.from[0] + Q02A_WALK.u[0] * t + Q02A_WALK.s[0] * s, Q02A_WALK.from[1] + Q02A_WALK.u[1] * t + Q02A_WALK.s[1] * s];
/** The channel beside the walk: middle and width, metres to the side of the walk's middle. */
export const Q02A_TROUGH = { s: 1.35, w: 1 } as const;
const LEG = { z: 26, x: -28.2 } as const, turnT = (LEG.x - along(0, Q02A_TROUGH.s)[0]) / Q02A_WALK.u[0], TURN = along(turnT, Q02A_TROUGH.s), EDGE = along(1.16 + Q02A_TROUGH.s * .55, Q02A_TROUGH.s);
export const Q02A_CHANNEL = { w: 1.6, path: [[8.5, LEG.z], [LEG.x, LEG.z], TURN, EDGE] as P2[] } as const;
/** Reaches between the weirs, each a little lower than the one before; the walk's channel takes over at `foot` below its deck. */
export const Q02A_REACHES: readonly (readonly [number, readonly P2[]])[] = [
  [-.06, [[8.5, LEG.z], [-5, LEG.z]]], [-.085, [[-5, LEG.z], [-18, LEG.z]]], [-.11, [[-18, LEG.z], [LEG.x, LEG.z], [LEG.x, 15]]], [-.135, [[LEG.x, 15], [LEG.x, 4]]], [-.16, [[LEG.x, 4], TURN, EDGE]],
];
export const Q02A_WALK_WATER = [-.17, -.05] as const;
/** Flush stone slabs over the channel [x, z, along x?], 2.4 m wide. */
export const Q02A_CROSSINGS: readonly (readonly [number, number, boolean])[] = [[4, LEG.z, true], [-12, LEG.z, true], [LEG.x, 20, false], [LEG.x, 9, false]];
export const Q02A_POOL = { x: 17, z: 15, r: 12.75 } as const;
const POOL: Height = (x, z) => hypot(x - Q02A_POOL.x, z - Q02A_POOL.z) - Q02A_POOL.r;
/** Long beds with trees in a row [x from, x to, z]. */
export const Q02A_BEDS = [[-24, -15, 28.9], [-9.5, -1, 28.9], [-28, -17, -28.6], [-14, -3, -28.6], [0, 11, -28.6]] as const;
const STEPS = 4, TREAD = .95, RISE = .45;
/** Height of the ground people walk on: the deck, then the walk down to the shore. */
export const q02aGround: Height = (x, z) => { const t = (x - Q02A_WALK.from[0]) * Q02A_WALK.u[0] + (z - Q02A_WALK.from[1]) * Q02A_WALK.u[1]; return x > -32 || t < 0 ? 0 : -min(1, t / Q02A_WALK.length) * Q02A_WALK.fall; };
export const Q02A_ROUTES: Route[] = [
  { path: [along(66, -.5), along(34, -.5), along(1, -.5), [-24, -10], [-18, -8], [-8, -7.5]], count: 9 },
  { path: [[-24.4, 3], [-24.4, 9], [-30.3, 9], [-30.3, 20], [-30, 31], [-20, 31], [-2, 31]], count: 8 },
  { path: [[-22, -24.5], [-8, -23], [8, -24.5], [17, -22], [17, -6]], count: 6 },
];

const stoneField = layer('#b9b0a1', 1), joint = layer('#9f9687', 2), walkway = layer('#cbc3b5', 3), jointPale = layer('#b5ac9d', 4);
const kerb = paint('#d9d1c3', .8), soil = paint('#6f7a4f', .95), steel = paint('#c9ced0', .4, .5), stepStone = paint('#c2b9aa', .85), tide = paint('#8d8a7d', .9), weir = paint('#f0ece3', .7), timber = paint('#b48a61', .8);
export const q02aWater = new T.MeshStandardMaterial({ color: '#27adb8', roughness: .08 }), foam = paint('#f4fbfa', .6);

/** The quad of each straight of the channel, cut on the mitre. */
export function channelQuads(width: number = Q02A_CHANNEL.w): P2[][] { const r = ribbon(Q02A_CHANNEL.path, width), n = Q02A_CHANNEL.path.length; return Array.from({ length: n - 1 }, (_, i) => [r[i], r[i + 1], r[2 * n - 2 - i], r[2 * n - 1 - i]] as P2[]); }
/** Opens the model's plaza slab over the channel, and clears the scattered trees, their kerbs and the guide lines that led nowhere. */
export function openPlaza(model: T.Object3D) {
  model.traverse(o => {
    if (!(o instanceof T.Mesh)) return;
    if (/^q02a_(bark|leaf\d?|grass)$/.test(o.name)) editIslands(o, { drop: c => c.y < 7.4 });
    if (o.name === 'q02a_glow') editIslands(o, { drop: c => c.y < .12 && c.y > -.1 && POOL(c.x, c.z) > 0 });
    // The plaza's north kerb ran straight across the pool; `q02aChannel` sets it again on both sides.
    if (o.name === 'q02a_concrete') editIslands(o, { drop: (c, size) => c.y < .26 && c.y > .02 && POOL(c.x, c.z) > .3 || size === 12 && Math.abs(c.x - 20) < .2 && Math.abs(c.z) < .5 && c.y < 0 });
  });
  const plaza = model.getObjectByName('q02a_plaza'); if (!(plaza instanceof T.Mesh)) return;
  const v = (n: number) => n.toFixed(3), tests = channelQuads().map(q => {
    const mx = q.reduce((a, p) => a + p[0], 0) / 4, mz = q.reduce((a, p) => a + p[1], 0) / 4;
    return q.map(([ax, az], i) => { const [bx, bz] = q[(i + 1) % 4], nx = -(bz - az), nz = bx - ax, k = Math.sign((mx - ax) * nx + (mz - az) * nz); return `dot(deckAt.xz-vec2(${v(ax)},${v(az)}),vec2(${v(nx * k)},${v(nz * k)}))>0.`; }).join('&&');
  });
  const m = (plaza.material as T.Material).clone(), compile = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 deckAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\ndeckAt=position;');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 deckAt;').replace('#include <clipping_planes_fragment>', `if(deckAt.y>-.5&&(${tests.map(t => `(${t})`).join('||')}))discard;\n#include <clipping_planes_fragment>`);
  };
  m.customProgramCacheKey = () => 'q02a-plaza-channel'; plaza.material = m; plaza.castShadow = false; // its shadow would fill the open channel; the island below casts
}

/** A level or sloping sheet over a quad, seen from above. */
function sheet(p: readonly P2[], y: (i: number) => number) {
  const g = new T.BufferGeometry(), q = p.map(([x, z], i) => [x, y(i), z]), area = p.reduce((a, [x, z], i) => { const [u, w] = p[(i + 1) % p.length]; return a + x * w - u * z; }, 0), o = area > 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3];
  g.setAttribute('position', new T.Float32BufferAttribute(o.flatMap(i => q[i]), 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(12), 2)); g.computeVertexNormals(); return g;
}

export function q02aChannel() {
  const g = groundKit('q02a-channel', () => 0), C = Q02A_CHANNEL, people: Person[] = [], trees: Tree[] = [], seats: [number, number, number, number][] = [];
  const stand = (x: number, z: number, yaw: number) => people.push({ x, y: q02aGround(x, z) + .05, z, yaw, walk: false });
  const n = C.path.length, sides = ribbon(C.path, C.w), a = sides.slice(0, n), b = sides.slice(n).reverse(), dist = (p: P2) => hypot(p[0] + 5, p[1] - 5), [inner, outer] = dist(a[1]) < dist(b[1]) ? [a, b] : [b, a];
  // The plaza inside the channel in field stone; the promenade between the channel and the sea steps paler.
  g.lay([inner[0], ...inner.slice(1), [-32, -32], [20, -32], [20, inner[0][1]]], stoneField, POOL, 1);
  g.lay([outer[0], ...outer.slice(1), [-32, 32], [20, 32], [20, inner[0][1]], inner[0]], walkway, POOL, 1);
  for (let x = -28; x < 20; x += 4) g.lay(ribbon([[x, -32], [x, x < -26 ? -8.5 : 25.1]], .05), joint, POOL, 1);
  for (let z = -28; z < 25; z += 4) g.lay(ribbon([[z < -7 ? -32 : -27.3, z], [20, z]], .05), joint, POOL, 1);
  for (let x = -30; x < 20; x += 2) g.lay(ribbon([[x, 27], [x, 32]], .05), jointPale, undefined, 4);
  for (let z = 0; z < 27; z += 2) g.lay(ribbon([[-32, z], [-29.1, z]], .05), jointPale, undefined, 4);
  // Channel: walls, steel edges, water in level reaches, a weir where each one ends.
  for (const line of [inner, outer]) for (let i = 1; i < n; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = hypot(bx - ax, bz - az), p = g.at((ax + bx) / 2, (az + bz) / 2, atan2(-(bz - az), bx - ax), 0); box(p, [l + .1, .5, .1], [0, -.21, 0], steel, 0);
  }
  for (const [k, [y, path]] of Q02A_REACHES.entries()) {
    const r = ribbon(path as P2[], C.w), m = path.length; for (let i = 0; i < m - 1; i++) g.kit.add(new T.Mesh(sheet([r[i], r[i + 1], r[2 * m - 2 - i], r[2 * m - 1 - i]], () => y), q02aWater));
    if (k === Q02A_REACHES.length - 1) continue;
    const [ex, ez] = path[m - 1], [px, pz] = path[m - 2], l = hypot(ex - px, ez - pz), ux = (ex - px) / l, uz = (ez - pz) / l, p = g.at(ex, ez, atan2(-uz, ux), 0);
    box(p, [.2, .3, C.w], [0, y - .14, 0], weir, 0); box(p, [.28, .02, C.w - .1], [.24, y - .015, 0], foam, 0);
  }
  for (const [x, z, ax] of Q02A_CROSSINGS) { const p = g.at(x, z, 0, 0); box(p, ax ? [2.4, .05, C.w + .3] : [C.w + .3, .05, 2.4], [0, .03, 0], kerb, 0); }
  // The screw that lifts the water out of the pool, in its own half-pipe, pouring into the head of the channel.
  const low = new T.Vector3(15.4, -1.35, LEG.z), high = new T.Vector3(9.5, .62, LEG.z), lift = low.distanceTo(high), slope = atan2(high.y - low.y, low.x - high.x);
  const cradle = new T.Group(); cradle.position.copy(low).add(high).multiplyScalar(.5); cradle.rotation.z = -slope; g.kit.add(cradle);
  const pipe = new T.Mesh(new T.CylinderGeometry(.74, .74, lift, 20, 1, true, PI, PI).rotateZ(PI / 2), paint('#dcdcd6', .6)); (pipe.material as T.Material).side = T.DoubleSide; cradle.add(pipe);
  box(cradle, [.22, .9, 1.7], [-lift / 2 - .1, -.5, 0], weir, .03); box(cradle, [lift, .12, .12], [0, 0, .74], steel, 0); box(cradle, [lift, .12, .12], [0, 0, -.74], steel, 0);
  for (const s of [-1, 1]) box(g.kit, [1.9, .75, .16], [8.75, .02, LEG.z + s * .82], weir, .02); box(g.kit, [1.6, .06, 1.5], [8.8, .24, LEG.z], q02aWater, 0); box(g.kit, [.08, .34, 1.48], [7.98, .1, LEG.z], foam, 0);

  // Sea steps towards the city: wide enough to sit on, down to the water, with a tide band on the last.
  for (let k = 0; k < STEPS; k++) box(g.kit, [52, 2.6, TREAD], [-6, -RISE * (k + 1) - 1.3, 32 + TREAD * (k + .5)], k === STEPS - 1 ? tide : stepStone, 0);
  for (const x of [-24, -6, 12]) for (let k = 0; k < STEPS; k++) box(g.kit, [2.4, RISE / 2, TREAD / 2], [x, -RISE * (k + .75), 32 + TREAD * (k + .25)], kerb, 0);
  for (let x = -30; x < 19; x += 1.15) { const r = sin(x * 91.7) * 4375.5, q = r - Math.floor(r); if (q > .68 && hypot(x - 5.7, 33 - 38.6) > 3.4 && [-24, -6, 12].every(s => Math.abs(x - s) > 1.6)) seats.push([x, .13 - (q > .84 ? RISE + .04 : 0), 31.98 + (q > .84 ? TREAD : 0), 0]); }
  // A railing on the other sides, open where the walk comes in and where the pool has its own rim.
  const rail = (from: P2, to: P2) => { const l = hypot(to[0] - from[0], to[1] - from[1]), k = Math.ceil(l / 2.2), p = g.at((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, atan2(-(to[1] - from[1]), to[0] - from[0])); for (const y of [.4, .75, 1.08]) box(p, [l, .06, .06], [0, y, 0], steel, 0); for (let i = 0; i <= k; i++) box(p, [.08, 1.1, .08], [-l / 2 + l * i / k, .55, 0], steel, 0); };
  rail([-31.75, 31.9], [-31.75, -1.9]); rail([-31.75, -7.1], [-31.75, -31.75]); rail([-31.75, -31.75], [19.75, -31.75]); rail([19.75, -31.75], [19.75, 1.9]);
  for (const [z0, z1] of [[-32, 2.7], [27.3, 32]]) box(g.kit, [.6, 3, z1 - z0], [20, -1.49, (z0 + z1) / 2], kerb, 0);
  // Trees in rows, in long beds with a kerb to sit on.
  for (const [x0, x1, z] of Q02A_BEDS) {
    const p = g.at((x0 + x1) / 2, z, 0, 0), l = x1 - x0; box(p, [l, .42, 1.9], [0, .21, 0], kerb, .03); box(p, [l - .5, .06, 1.4], [0, .42, 0], soil, 0); box(p, [l - .2, .04, .06], [0, .1, .96], publicLight, 0);
    for (let x = x0 + 1.4; x < x1 - .6; x += 2.8) trees.push({ x, y: .42, z, h: 4.6, crown: 1.25, form: 'round' });
    for (let i = 0; i < 3; i++) if ((i + Math.round(x0)) % 2) seats.push([x0 + 2 + i * (l - 4) / 2, .5, z + (z > 0 ? -.8 : .8), z > 0 ? PI : 0]);
  }
  for (const [x, z] of [[-10, -15.5], [-2, -19], [8, -13], [13, -20]] as const) { const p = g.at(x, z, .0); box(p, [2.6, .1, .6], [0, .45, 0], timber, .02); for (const s of [-1, 1]) box(p, [.14, .42, .5], [s, .21, 0], kerb, 0); seats.push([x - .5, .54, z + .05, 0]); }

  // The basin on the shore: the channel of the walk runs into it, and it stands over the promenade's own line of water.
  const shore = new T.Group(), [fx, fz] = along(Q02A_WALK.length + 2.1, 0); shore.position.set(fx, -1.25, fz); shore.rotation.y = atan2(Q02A_WALK.u[0], Q02A_WALK.u[1]); g.kit.add(shore);
  const right = new T.Vector3(1, 0, 0).applyAxisAngle(new T.Vector3(0, 1, 0), shore.rotation.y), sgn = Math.sign(right.x * Q02A_WALK.s[0] + right.z * Q02A_WALK.s[1]);
  const put = (w: number, h: number, d: number, s: number, y: number, t: number, m: T.Material) => box(shore, [w, h, d], [s * sgn, y, t], m, 0);
  put(7.6, .1, 2.2, 5.7, .06, -.7, q02aWater); put(7.9, .3, .25, 5.75, .05, .5, kerb); put(7.6, .3, .25, 5.9, .05, -1.9, kerb); put(.25, .3, 2.4, 9.6, .05, -.7, kerb);
  put(1, .1, 2, Q02A_TROUGH.s, .08, -1.1, q02aWater); put(.14, .34, 2.4, .78, .07, -1, kerb); put(1.25, .34, .14, 1.4, .07, .02, kerb); put(1.2, .3, .16, 1.95, .02, .5, kerb); put(.1, .03, 1.5, 1.92, .125, -.8, foam);
  for (const s of [3.6, 5.4, 7.2]) put(.7, .16, .7, s, .06, -.7 + (s === 5.4 ? .35 : -.2), weir);
  const onShore = (s: number, t: number) => along(Q02A_WALK.length + 2.1 + t, s), face = atan2(-Q02A_WALK.u[0], -Q02A_WALK.u[1]);
  for (const [s, t, turn] of [[4.4, 1.35, 0], [5.2, 1.4, .3], [7.6, 1.3, -.2]] as const) { const [x, z] = onShore(s, t); people.push({ x, y: -1.25, z, yaw: face + turn, walk: false }); }
  for (const t of [12, 12.9, 30, 47]) { const [x, z] = along(t, -.1 + (t % 2) * .2); stand(x, z, atan2(Q02A_WALK.s[0], Q02A_WALK.s[1])); }
  for (const [x, z, yaw] of [[-7.6, 24.2, 0], [-8.6, 24.1, .3], [-12.4, 27.5, PI], [-26.5, 14, -PI / 2], [-26.4, 12.9, -PI / 2], [6.6, 28, 2.4], [7.6, 28.2, 2.9]] as const) stand(x, z, yaw);

  g.finish(); plantTrees(g.root, trees); seatPeople(g.root, seats, 'q02a-seated'); placePeople(g.root, people, 0);
  addRotationMotion(g.root, routeWalkers(g.root, Q02A_ROUTES, (x, z) => q02aGround(x, z) + .05, 'q02a-walkers'));
  // The turning screw: a shaft with one helical blade.
  const blade: number[] = [], turns = 7, N = turns * 18; for (let i = 0; i < N; i++) { const p = (k: number, r: number) => { const t = k / N, w = t * turns * 2 * PI; return [(t - .5) * lift, sin(w) * r, cos(w) * r]; }, q = [p(i, .14), p(i, .66), p(i + 1, .14), p(i + 1, .66)]; blade.push(...q[0], ...q[1], ...q[2], ...q[2], ...q[1], ...q[3]); }
  const helix = new T.BufferGeometry(); helix.setAttribute('position', new T.Float32BufferAttribute(blade, 3)); helix.computeVertexNormals();
  const screw = new T.Group(), bladeSteel = new T.MeshStandardMaterial({ color: '#4f93a8', roughness: .4, metalness: .3, side: T.DoubleSide }); screw.name = 'q02a-screw'; screw.position.copy(cradle.position); screw.rotation.z = -slope;
  const spin = new T.Group(); spin.add(new T.Mesh(helix, bladeSteel), new T.Mesh(new T.CylinderGeometry(.14, .14, lift + .4, 10).rotateZ(PI / 2), steel)); spin.traverse(o => { o.castShadow = true; }); screw.add(spin); g.root.add(screw);
  // Toy boats that children let go at the head of the walk; they ride down to the shore.
  const hull = new T.ConeGeometry(.13, .5, 4).rotateX(PI / 2).scale(1, .5, 1), sail = new T.BufferGeometry(); sail.setAttribute('position', new T.Float32BufferAttribute([0, .06, .16, 0, .46, -.02, 0, .06, -.2, 0, .06, -.2, 0, .46, -.02, 0, .06, .16], 3)); sail.computeVertexNormals();
  const boats = 7, hulls = new T.InstancedMesh(hull, new T.MeshStandardMaterial({ roughness: .6 }), boats), sails = new T.InstancedMesh(sail, paint('#f6f1e6', .7), boats), d = new T.Object3D(), heading = atan2(Q02A_WALK.u[0], Q02A_WALK.u[1]); hulls.name = 'q02a-boats'; hulls.frustumCulled = sails.frustumCulled = false;
  ['#d9694f', '#e6b24a', '#4f93a8', '#8a6fa8', '#e08a4a', '#5f9a6b', '#d9694f'].forEach((c, i) => hulls.setColorAt(i, new T.Color(c)));
  const run = Q02A_WALK.length - 2, move = (now: number) => {
    spin.rotation.x = now * 1.6;
    for (let i = 0; i < boats; i++) { const t = 1.5 + ((now * .55 + i * run / boats + sin(i * 9) * 2) % run + run) % run, [x, z] = along(t, Q02A_TROUGH.s + sin(now * .4 + i * 2) * .22), k = t / Q02A_WALK.length; d.position.set(x, -Q02A_WALK.fall * k + Q02A_WALK_WATER[0] + (Q02A_WALK_WATER[1] - Q02A_WALK_WATER[0]) * k + .05, z); d.rotation.set(0, heading + sin(now * .5 + i) * .25, 0); d.scale.setScalar(max(.01, min(1, (t - 1.5) / 1.5, (run + 1.5 - t) / 1.5))); d.updateMatrix(); hulls.setMatrixAt(i, d.matrix); sails.setMatrixAt(i, d.matrix); }
    hulls.instanceMatrix.needsUpdate = sails.instanceMatrix.needsUpdate = true;
  };
  move(0); addRotationMotion(g.root, move); g.root.add(hulls, sails);
  return g.root;
}
