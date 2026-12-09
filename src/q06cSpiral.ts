// Q06-C, the island laid out by its own wind (surroundings-27 Phase B, 2026-12-09; target and prompt: artifacts/surroundings-27): six stone paths sweep
// from one railed shore walk to the hall in the turn of the vortex, with edged bands of silver grass between them, all leaning the same way.
// Windbreak benches stand in their lee and people fly kites. It replaces the flat green disc whose paths ended at the water.
// Metres from the middle of the island (world (-355, -270)), x east, z south; bearings in degrees, 0 east, 90 south. The island is flat.
import * as T from 'three';
import { box, paint } from './cityRig.ts';
import { drapedPolygon, ribbon, sector, skirt, type Height, type P2 } from './drapedGround.ts';
import { groundKit, layer } from './groundKit.ts';
import { placePeople, type Person } from './lotSurroundings.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';

const { PI, sin, cos, floor, hypot, atan2, log, sqrt, max } = Math, TAU = PI * 2, RAD = PI / 180;
const rand = (k: number) => { const v = sin(k * 71.9 + 2.3) * 16180.339; return v - floor(v); };
const at = (r: number, deg: number): [number, number] => [cos(deg * RAD) * r, sin(deg * RAD) * r];
export const Q06C_CENTRE = { x: -355, z: -270 } as const;
/** Height the stone is laid on, just over the old lawn and paths; the hall's own paving inside `hall` stays. The shore walk lies between `walk` and `rim`. */
export const Q06C_ISLE = { y: .135, hall: 40.4, walk: 71.5, rim: 77, pier: 30, landing: 150, path: 4.6 } as const;
const ground: Height = () => Q06C_ISLE.y;
/** Bearing the spiral has turned through at radius `r`: the vortex turns against the bearings, so its arms trail along them. */
const SWEEP = 58, turn = (r: number) => SWEEP * log(r / Q06C_ISLE.hall) / log(Q06C_ISLE.walk / Q06C_ISLE.hall);
export const q06cArm = (d0: number, r0: number, r1: number, n = 24) => Array.from({ length: n + 1 }, (_, i) => { const r = r0 + (r1 - r0) * i / n; return at(r, d0 + turn(r)); });
/** Bearings where the six paths leave the hall; the first one reaches the shore walk at the pier. */
export const Q06C_PATHS = Array.from({ length: 6 }, (_, k) => Q06C_ISLE.pier - SWEEP + k * 60);
/** Grass bands of each field between two paths: [share of the way to the next path, from radius, to radius, width]. The last one is a low one near the hall, where the street view looks in. */
export const Q06C_BANDS = [[.27, 50, 68.6, 3], [.5, 45, 69.4, 3.6], [.73, 47.5, 66.5, 3], [.2, 43, 47.5, 2.2]] as const;
/** Windbreak benches of each field: [share, middle radius]. */
export const Q06C_BENCHES = [[.385, 59], [.615, 54], [.4, 43.8]] as const;
const around = (r: number, a: number, b: number) => { const n = max(2, Math.ceil(Math.abs(b - a) / 4)); return Array.from({ length: n + 1 }, (_, i) => at(r, a + (b - a) * i / n)); };
/** The hall's own furniture on its ring of paving [x, z, distance a walker keeps]: lights, two planters, two rows of benches. */
export const Q06C_FIXED = [...Array.from({ length: 36 }, (_, k) => [...at(41.45, 5 + k * 10), .5] as const), ...[63.3, 107].map(d => [...at(38.8, d), 1.1] as const), ...[61.5, 64.5, 68, 102.5, 106, 109.5].map(d => [...at(40.5, d), 1.2] as const)];
export const Q06C_ROUTES: Route[] = [
  // From the pier up the first path and along the fans of the hall, stopping short of its benches; from the landing to the door.
  { path: [at(75.6, 30), ...q06cArm(Q06C_PATHS[0] - 4, 72.5, 42, 16), ...around(39.4, Q06C_PATHS[0] + 1, 54)], count: 9 },
  // This one keeps to the far side of its path: the street view stands on the near side.
  { path: [at(75, 148), ...q06cArm(Q06C_PATHS[2] - 4.5, 72.5, 42, 16), at(39.4, 88)], count: 8 },
  { path: around(74.2, 38, 144), count: 9 }, { path: around(74.2, 158, 262), count: 7 }, { path: around(74.2, 270, 382), count: 7 },
];

const field = layer('#b3aa9c', 1), joint = layer('#9a9184', 2), pathStone = layer('#cdc5b7', 3), edge = layer('#e0d8ca', 4), pathJoint = layer('#b7ae9f', 5);
const kerb = paint('#ddd5c6', .8), soil = paint('#77705a', .95), timber = paint('#b48a61', .8), white = paint('#e6e1d8', .7), steel = paint('#c9ced0', .4, .5), dockStone = paint('#b9b0a2', .85);
const kiteColours = ['#d9694f', '#e6b24a', '#4f93a8', '#f2ede2', '#8a6fa8', '#e08a4a'];
/** People flying kites [x, z], and how high and far down the wind each kite stands. */
export const Q06C_KITES: readonly (readonly [number, number, number, number])[] = [[...at(57, 47), 17, 10], [...at(74, 104), 21, 12], [...at(58.5, 128), 15, 9], [...at(73.6, 176), 19, 12], [...at(57, 240), 18, 10], [...at(73.6, 330), 20, 11]];

/** A tuft 1 m high: seven blades that all bow towards +x. */
function tuft() {
  const v: number[] = [];
  for (let i = 0; i < 7; i++) {
    const a = i * 2.4, x = cos(a) * .16 * (i % 3), z = sin(a) * .2 * (i % 3), h = .7 + rand(i) * .3, bow = .42 + rand(i + 5) * .3, w = .055, s = (rand(i + 9) - .5) * .3;
    const p = [x, 0, z - w], q = [x, 0, z + w], m = [x + bow * .3, h * .62, z - w + s * .4], n = [x + bow * .3, h * .62, z + w + s * .4], t = [x + bow, h, z + s];
    v.push(...p, ...m, ...q, ...q, ...m, ...n, ...m, ...t, ...n);
  }
  // Both faces as triangles of their own, all lit from above like a meadow: a double-sided finish would turn the light off on the back.
  for (let i = v.length - 9; i >= 0; i -= 9) v.push(...v.slice(i, i + 3), ...v.slice(i + 6, i + 9), ...v.slice(i + 3, i + 6));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
  return g;
}

export function q06cSpiral(model: T.Object3D) {
  const g = groundKit('q06c-spiral', ground), I = Q06C_ISLE, people: Person[] = [], seats: [number, number, number, number][] = [], tufts: [number, number, number, number, number][] = [], shrubs: typeof tufts = [];
  const stand = ([x, z]: P2, yaw: number) => people.push({ x, y: I.y + .05, z, yaw, walk: false });
  const arcs = (r0: number, r1: number, m: T.Material, n = 12) => { for (let k = 0; k < n; k++) g.lay(sector(0, 0, r0, r1, k * TAU / n, (k + 1) * TAU / n), m, undefined, 6); };
  arcs(I.hall, I.walk, field); arcs(I.walk, I.rim + .03, pathStone); arcs(I.walk - .15, I.walk + .15, edge); arcs(I.rim - .5, I.rim + .03, edge);
  for (let d = 0; d < 360; d += 3) g.lay(ribbon([at(I.walk + .2, d), at(I.rim - .5, d)], .05), pathJoint, undefined, 6);
  // The hall's own paving lies 7 cm lower: a band of stone slopes down to it.
  { const n = 180, v: number[] = []; for (let i = 0; i < n; i++) { const a = i * 360 / n, b = a + 360 / n, p = (r: number, d: number, y: number) => { const [x, z] = at(r, d); return [x, y, z]; }, hi = I.y + .045, lo = .1, c = p(I.hall - .85, a, lo), d = p(I.hall - .85, b, lo), e = p(I.hall + .05, a, hi), f = p(I.hall + .05, b, hi); v.push(...c, ...d, ...e, ...e, ...d, ...f); }
    const ramp = new T.BufferGeometry(); ramp.setAttribute('position', new T.Float32BufferAttribute(v, 3)); ramp.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); ramp.computeVertexNormals(); const mesh = new T.Mesh(ramp, kerb); mesh.receiveShadow = true; g.kit.add(mesh); }
  // Joints of the field follow the arms.
  for (let k = 0; k < 36; k++) if (k % 6) g.lay(ribbon(q06cArm(Q06C_PATHS[0] + k * 10, I.hall + .1, I.walk - .2), .05), joint, undefined, 4);
  for (const r of [46, 52, 58, 64.5]) for (let k = 0; k < 6; k++) { const a = Q06C_PATHS[k] + turn(r); g.lay(ribbon(around(r, a + 2.5, a + 57.5), .05), joint, undefined, 4); }
  for (const d of Q06C_PATHS) {
    // The path runs on past both rings and is cut to their curves.
    const line = q06cArm(d, I.hall - 3.5, I.walk + 3.5, 36), within: Height = (x, z) => Math.min(hypot(x, z) - I.hall, I.walk + .1 - hypot(x, z)); g.lay(ribbon(line, I.path), pathStone, within, 2);
    for (const s of [-1, 1]) g.lay(ribbon(ribbon(line, I.path - .25).slice(...(s < 0 ? [0, line.length] : [line.length])) as P2[], .25), edge, within, 2);
    for (let i = 1; i < 14; i++) { const r = I.hall + i * 2.25, [x, z] = at(r, d + turn(r)), [a, b] = at(r + .1, d + turn(r + .1)), l = hypot(a - x, b - z), nx = -(b - z) / l * 2.1, nz = (a - x) / l * 2.1; g.lay(ribbon([[x - nx, z - nz], [x + nx, z + nz]], .05), pathJoint, undefined, 4); }
  }

  // Grass bands: a kerb you can sit on, soil, and tufts leaning down the arm.
  Q06C_PATHS.forEach((d0, k) => Q06C_BANDS.forEach(([share, r0, r1, w], b) => {
    const n = 26, mid = q06cArm(d0 + share * 60, r0, r1, n), side = (s: number, inset: number) => mid.map(([x, z], i): P2 => { const [ax, az] = mid[max(0, i - 1)], [bx, bz] = mid[Math.min(n, i + 1)], l = hypot(bx - ax, bz - az), half = max(.12, w / 2 * sqrt(sin(PI * (i + .35) / (n + .7))) - inset); return [x - s * (bz - az) / l * half, z + s * (bx - ax) / l * half]; });
    const outer = [...side(1, 0), ...side(-1, 0).reverse()], inner = [...side(1, .28), ...side(-1, .28).reverse()], top: Height = () => I.y + .36;
    g.kit.add(new T.Mesh(drapedPolygon(inner, ground, .28, 4), soil), new T.Mesh(skirt(outer, top, 0, true), kerb), new T.Mesh(skirt(inner, top, 0, true), kerb));
    for (let i = 0; i < outer.length; i++) { const j = (i + 1) % outer.length; g.kit.add(new T.Mesh(drapedPolygon([outer[i], outer[j], inner[j], inner[i]], top, 0, 4), kerb)); }
    for (let i = 1; i < n; i++) {
      const [x, z] = mid[i], [ax, az] = mid[i - 1], [bx, bz] = mid[i + 1], l = hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, half = w / 2 * sqrt(sin(PI * (i + .35) / (n + .7))) - .55, long = l / 2;
      if (half > .1) for (let q = 0; q < Math.ceil(half * 2 * long * (b === 3 ? 14 : 3)); q++) { const id = k * 9999 + b * 999 + i * 37 + q, s = (rand(id) * 2 - 1) * (half + (b === 3 ? .2 : 0)), t = (rand(id + .3) - .5) * long; tufts.push([x - uz * s + ux * t, z + ux * s + uz * t, atan2(-uz, ux) + (rand(id + .6) - .5) * .3, .85 + rand(id + .8) * .45 - (b === 3 ? .35 : 0), rand(id + .9)]); }
      // Low cushions of shrub, pressed over by the same wind.
      if (i % 6 === 3 && half > .3) { const id = k * 71 + b * 13 + i; shrubs.push([x, z, atan2(-uz, ux), (b === 3 ? .34 : .75) + rand(id) * .2, rand(id + .5)]); }
    }
  }));

  // Windbreak benches on the stone between the bands: a curved back against the wind, a seat in its lee.
  Q06C_PATHS.forEach((d0, k) => { for (const [share, r] of Q06C_BENCHES) {
    if (r < 50 && k === 1) continue; // The hall's own benches stand there.
    const line = q06cArm(d0 + share * 60, r - 2, r + 2, 8); if (r < 50) line.reverse(); // The one by the hall looks out over its grass.
    for (let i = 0; i < 8; i++) {
      const [ax, az] = line[i], [bx, bz] = line[i + 1], l = hypot(bx - ax, bz - az), yaw = atan2(-(bz - az), bx - ax), p = g.at((ax + bx) / 2, (az + bz) / 2, yaw, .04);
      box(p, [l + .05, 1.25, .16], [0, .62, -.34], white, .02); box(p, [l + .04, .1, .55], [0, .43, .05], timber, .02); if (i % 2) box(p, [.12, .4, .45], [0, .2, .05], white, 0);
      if (i > 0 && i < 7 && rand(k * 31 + i * 7 + share * 10) > .58) { const u = .08; seats.push([p.position.x + sin(yaw) * u, I.y + .54, p.position.z + cos(yaw) * u, yaw]); }
    }
  } });

  // The boat landing: two broad steps down to the water outside the walk, and bollards.
  const near = (d: number, o: number, half: number) => Math.abs((d - o + 540) % 360 - 180) < half;
  for (const [r0, r1, y] of [[I.rim - .3, 81, I.y + .05], [81, 82.2, -.15], [82.2, 83.4, -.4]] as const) { const q = new T.Group(); q.rotation.y = -I.landing * RAD; g.kit.add(q); box(q, [r1 - r0, y + 1.6, 15], [(r0 + r1) / 2, (y - 1.6) / 2, 0], dockStone, 0); }
  { const q = new T.Group(); q.rotation.y = -I.landing * RAD; g.kit.add(q); for (const z of [-6.6, -2.2, 2.2, 6.6]) box(q, [.3, .55, .3], [80.5, I.y + .3, z], steel, .05); for (const s of [-1, 1]) { box(q, [4.4, .07, .07], [79.1, I.y + 1.05, s * 7.4], steel, 0); for (const x of [77.4, 79.2, 81]) box(q, [.07, 1.05, .07], [x, I.y + .55, s * 7.4], steel, 0); } }
  // One railing round the shore walk, open at the pier and the landing.
  for (let k = 0; k < 240; k++) {
    const d = k * 1.5 + .75; if (near(d, I.pier, 2.4) || near(d, I.landing, 5.4)) continue;
    const [x, z] = at(I.rim - .35, d), p = g.at(x, z, -d * RAD, .04); for (const y of [1.05, .72, .4]) box(p, [.06, .06, 2.02], [0, y, 0], steel, 0); box(p, [.08, 1.08, .08], [0, .54, 1], steel, 0);
  }
  for (const [r, d, q] of [[74.4, 66, 1.2], [75.6, 92, 0], [75.6, 94, .2], [75.7, 121, 0], [79.5, 148, 0], [79.8, 152.4, .4], [75.6, 205, 0], [75.6, 300, 0], [61, 88, 2], [61.6, 89.4, 5], [39.6, 121.5, 1.4], [39.4, 123, 4.4], [42.6, 100.5, .6]] as const) stand(at(r, d), PI / 2 - d * RAD + q);

  g.finish(); seatPeople(g.root, seats, 'q06c-seated');
  const d = new T.Object3D(), tint = new T.Color(), pale = new T.Color('#b9c3a0'), deep = new T.Color('#7f9668');
  const grass = new T.InstancedMesh(tuft(), new T.MeshStandardMaterial({ roughness: .9 }), tufts.length); grass.name = 'q06c-grass'; grass.receiveShadow = true;
  tufts.forEach(([x, z, yaw, s, c], i) => { d.position.set(x, I.y + .27, z); d.rotation.set(0, yaw, 0); d.scale.set(s * 1.25, s, s * 1.25); d.updateMatrix(); grass.setMatrixAt(i, d.matrix); grass.setColorAt(i, tint.lerpColors(deep, pale, c)); }); grass.computeBoundingSphere(); g.root.add(grass);
  const cushion = new T.IcosahedronGeometry(1, 2); { const p = cushion.attributes.position; for (let i = 0; i < p.count; i++) { const y = max(0, p.getY(i)); p.setXYZ(i, p.getX(i) * 1.25 + y * .75, y * .8, p.getZ(i) * .85); } cushion.computeVertexNormals(); }
  const low = new T.InstancedMesh(cushion, new T.MeshStandardMaterial({ roughness: .95 }), shrubs.length), leaf = new T.Color('#6f8f58'), frost = new T.Color('#93a883'); low.name = 'q06c-shrubs'; low.castShadow = low.receiveShadow = true;
  shrubs.forEach(([x, z, yaw, s, c], i) => { d.position.set(x, I.y + .25, z); d.rotation.set(0, yaw, 0); d.scale.setScalar(s); d.updateMatrix(); low.setMatrixAt(i, d.matrix); low.setColorAt(i, tint.lerpColors(leaf, frost, c)); }); low.computeBoundingSphere(); g.root.add(low);
  // Kites stand down the wind, east, and swing a little on their lines.
  const N = Q06C_KITES.length, shape = new T.BufferGeometry(); shape.setAttribute('position', new T.Float32BufferAttribute([0, 1.5, 0, -1, .35, 0, 0, -1.5, .25, 0, 1.5, 0, 0, -1.5, .25, 1, .35, 0, 0, -1.5, .25, -.14, -4.4, .5, .14, -4.4, .5], 3)); shape.computeVertexNormals();
  const kites = new T.InstancedMesh(shape, new T.MeshStandardMaterial({ roughness: .8, side: T.DoubleSide }), N), lines = new T.InstancedMesh(new T.CylinderGeometry(.018, .018, 1, 4), steel, N);
  kites.name = 'q06c-kites'; lines.name = 'q06c-kite-lines'; kites.frustumCulled = lines.frustumCulled = false; kiteColours.forEach((c, i) => kites.setColorAt(i, tint.set(c)));
  const hand = new T.Vector3(), kite = new T.Vector3(), up = new T.Vector3(0, 1, 0), dir = new T.Vector3(), m = new T.Matrix4(), q = new T.Quaternion(), one = new T.Vector3(1.15, 1.15, 1.15);
  const fly = (now: number) => {
    Q06C_KITES.forEach(([x, z, h, far], i) => {
      hand.set(x + .25, I.y + 1.5, z); kite.set(x + far + sin(now * .5 + i) * .8, I.y + h + sin(now * .7 + i * 2) * .7, z + sin(now * .43 + i * 1.7) * 2.4);
      d.position.copy(kite); d.scale.copy(one); d.lookAt(hand); d.rotateZ(sin(now * .9 + i) * .25); d.updateMatrix(); kites.setMatrixAt(i, d.matrix);
      dir.subVectors(kite, hand); const l = dir.length(); q.setFromUnitVectors(up, dir.divideScalar(l)); lines.setMatrixAt(i, m.compose(kite.add(hand).multiplyScalar(.5), q, d.scale.set(1, l, 1)));
    });
    kites.instanceMatrix.needsUpdate = lines.instanceMatrix.needsUpdate = true;
  };
  fly(0); addRotationMotion(g.root, fly); g.root.add(kites, lines);
  for (const [x, z] of Q06C_KITES) stand([x, z], PI / 2);
  placePeople(g.root, people, 0);
  addRotationMotion(g.root, routeWalkers(g.root, Q06C_ROUTES, () => I.y + .05, 'q06c-walkers'));
  g.root.position.set(Q06C_CENTRE.x, 0, Q06C_CENTRE.z); g.root.updateMatrix();
  return g.under(model);
}
