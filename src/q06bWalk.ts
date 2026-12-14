// Q06-B, a walk that floats (surroundings-27 Phase B, 2026-12-09; target and prompt: artifacts/surroundings-27): a slim timber walk lies on the water round the
// floating terraces and swings ashore on both sides, so people walk out, round and back. Between its landings the reed shelves of the shore become broad
// stone steps whose thin coloured lips mark the heights of past tides and storms. World metres; bearings from the building's middle, 0 east, 90 south.
import * as T from 'three';
import { box, paint, publicLight } from './cityRig.ts';
import { offsetPath, resample, skirt, type Height, type P2 } from './drapedGround.ts';
import { groundKit, smooth } from './groundKit.ts';
import { shoreLine } from './layout.ts';
import { placePeople, type Person } from './lotSurroundings.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';
import { extrudeShore, shoreDistance } from './shoreBank.ts';

const { PI, sin, cos, hypot, atan2, floor } = Math, RAD = PI / 180;
const rand = (k: number) => { const v = sin(k * 91.7 + 4.1) * 43758.5; return v - floor(v); };
export const Q06B_CENTRE = { x: -230, z: -245 } as const;
/** Middle of the ring, its width, and the deck over the bay (−0.8). The masts end at 43.5 m, the hull at 40. */
export const Q06B_RING = { r: 47.8, w: 3.6, y: -.38 } as const;
const at = (r: number, deg: number): [number, number] => [Q06B_CENTRE.x + cos(deg * RAD) * r, Q06B_CENTRE.z + sin(deg * RAD) * r];
/** The two landings: a point on the shore line and the way out to sea there. */
export const Q06B_LANDINGS = { west: { p: [-250, -171.63], n: [.0854, -.9963] }, east: { p: [-169.8, -190.7], n: [-.5801, -.8146] } } as const;
const out = (l: keyof typeof Q06B_LANDINGS, d: number): [number, number] => { const { p, n } = Q06B_LANDINGS[l]; return [p[0] + n[0] * d, p[1] + n[1] * d]; };
/** Deck height by the distance from the shore line: off the promenade 1:12.8 over its lit kerb, then a 1:23 gangway down to the floating walk. */
export const q06bLevel = (d: number) => d < 2.6 ? -.03 : d < 4.9 ? -.03 + .18 * (d - 2.6) / 2.3 : d < 17 ? .15 - .53 * (d - 4.9) / 12.1 : Q06B_RING.y;
export const q06bDeck: Height = (x, z) => q06bLevel(shoreDistance(x, z));
const spaced = (points: readonly P2[]): P2[] => { const c = new T.CatmullRomCurve3(points.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal'); c.arcLengthDivisions = 2000; return c.getSpacedPoints(Math.round(c.getLength() / .5)).map(p => [p.x, p.z]); };
export const Q06B_PATH: P2[] = spaced([...[2.2, 6, 11, 17].map(d => out('west', d)), [-253.5, -199.5], ...Array.from({ length: 24 }, (_, i) => at(Q06B_RING.r, 144 + i * 10)), at(Q06B_RING.r, 381), ...[22, 17, 11, 6, 2.2].map(d => out('east', d))]);
/** The bathing deck on the inner side, and the water beside it. */
export const Q06B_BATH = { from: 197, to: 207, r0: 42.6, swim: [209, 221] } as const;
export const Q06B_ROUTES: Route[] = [{ path: Q06B_PATH.filter((_, i) => i % 5 === 0 || i === Q06B_PATH.length - 1).map(([x, z]) => [x, z] as [number, number]), count: 26 }];
/** People with a fishing rod on the outer edge, by bearing. */
export const Q06B_RODS = [171, 184, 186.5, 244, 301] as const;
/** Steps [metres out from, to, height], from the promenade's lit kerb down into the water, and the colour of each lip. */
export const Q06B_STEPS = [[5.25, 7.8, -.17], [7.8, 10.2, -.29], [10.2, 12.6, -.41], [12.6, 14.8, -.52], [14.8, 17, -.63], [17, 18.4, -.95]] as const;
const LIPS = ['#9c5f4e', '#a98462', '#8f9284', '#5f8588', '#41657a'];
/** The stretch of shore with steps: from the corner west of one landing to a little past the other. */
const onSteps = (x: number, z: number) => x > -266 && x < -158.5 && z < -165;

const boardA = paint('#a58d73', .9), boardB = paint('#97806a', .9), beam = paint('#6f5f50', .9), float = paint('#d7d9d6', .7), stepStone = paint('#b5ac9d', .85), quay = paint('#cfc8bb', .85), riser = paint('#a79e90', .9), cheek = paint('#d3cbbc', .8), steel = paint('#c9ced0', .4, .5), rod = paint('#4a4f52', .6);

export function q06bWalk(model: T.Object3D) {
  const g = groundKit('q06b-walk', q06bDeck), people: Person[] = [], seats: [number, number, number, number][] = [], R = Q06B_RING, half = R.w / 2, path = Q06B_PATH, n = path.length;
  const face = (x: number, z: number, tx: number, tz: number) => atan2(tx - x, tz - z);
  const stood = (x: number, y: number, z: number, yaw: number) => { const p = new T.Group(); p.position.set(x, y, z); p.rotation.y = yaw; g.kit.add(p); return p; };
  // Boards across the walk in two tones, a low edge beam on both sides over the water, floats below and a light every 10 m.
  for (let i = 0; i < n; i++) {
    const [x, z] = path[i], a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], d = shoreDistance(x, z), p = stood(x, q06bLevel(d), z, atan2(b[0] - a[0], b[1] - a[1]));
    // On the promenade side of the lit kerb the ramp is the promenade's own stone; the boards begin on the kerb.
    if (d < 5.1) box(p, [R.w, .2, .51], [0, -.1, 0], quay, 0); else box(p, [R.w, .1, .48], [0, -.05, 0], rand(i) > .5 ? boardA : boardB, 0);
    if (d > 17.5 && i % 2 === 0) for (const s of [-1, 1]) box(p, [.14, .12, 1.04], [s * (half - .07), .05, 0], beam, 0);
    if (d > 20 && i % 14 === 0) box(p, [R.w + .5, .42, 2.2], [0, -.36, 0], float, .05);
    if (d > 18 && i % 20 === 6) { box(p, [.16, .55, .16], [half - .2, .28, 0], steel, 0); box(p, [.18, .1, .18], [half - .2, .56, 0], publicLight, 0); }
  }
  for (const s of [-1, 1]) g.kit.add(new T.Mesh(skirt(offsetPath(path, s * (half - .02)), q06bDeck, -.72, false, -.04), beam));
  // Bathing deck with towels, two ladders and people in the water.
  const B = Q06B_BATH, inner = R.r - half;
  for (let d = B.from, k = 0; d < B.to; d += .6, k++) { const [x, z] = at((B.r0 + inner) / 2, d + .3), p = stood(x, R.y, z, -(d + .3) * RAD); box(p, [inner - B.r0 + .3, .1, .49], [.1, -.05, 0], k % 2 ? boardA : boardB, 0); box(p, [.12, .4, .49], [-(inner - B.r0) / 2, -.2, 0], beam, 0); }
  for (const deg of [B.swim[0] - .6, B.swim[1]]) { const [x, z] = at(inner - .05, deg), p = stood(x, R.y, z, -deg * RAD); for (const s of [-.28, .28]) { box(p, [.06, 1.5, .06], [-.1, .2, s], steel, 0); box(p, [.5, .06, .06], [.12, .95, s], steel, 0); } for (const y of [-.15, -.4]) box(p, [.06, .05, .56], [-.1, y, 0], steel, 0); }
  for (const [deg, r, c] of [[198.5, 43.8, '#d9694f'], [200.5, 44.6, '#f2ede2'], [203.6, 43.7, '#4f93a8']] as const) box(stood(...[at(r, deg)[0], R.y, at(r, deg)[1], -deg * RAD] as const), [1.8, .03, .75], [0, .02, 0], paint(c, .9), 0);
  for (const [deg, r] of [[211, 43], [213.4, 42.2], [214.6, 44], [218, 42.8], [219.6, 43.6]] as const) { const [x, z] = at(r, deg), [tx, tz] = at(44, deg - 12); people.push({ x, y: -2.3, z, yaw: face(x, z, tx, tz), walk: false }); }
  for (const [deg, r] of [[202, 44.9], [205.6, 43.8], [206.2, 44.6]] as const) { const [x, z] = at(r, deg), [tx, tz] = at(42, deg + 12); people.push({ x, y: R.y, z, yaw: face(x, z, tx, tz), walk: false }); }
  // People on the outer edge: feet over the water, or with a fishing rod.
  for (const deg of [163, 164.4, 178, 191, 192.2, 232, 233.3, 258, 287, 288.4, 320, 346]) { const [x, z] = at(R.r + half - .12, deg), [tx, tz] = at(80, deg); seats.push([x, R.y + .2, z, face(x, z, tx, tz)]); }
  for (const deg of Q06B_RODS) { const [x, z] = at(R.r + half - .45, deg), [tx, tz] = at(80, deg); people.push({ x, y: R.y, z, yaw: face(x, z, tx, tz), walk: false }); }

  // The steps, one sweep along the shore, each with its coloured lip; a low wall closes them at both ends.
  const sweep = (profile: readonly (readonly [number, number])[], m: T.Material) => { const mesh = new T.Mesh(extrudeShore(profile, undefined, onSteps), m); mesh.receiveShadow = true; g.kit.add(mesh); };
  Q06B_STEPS.forEach(([a, b, y], i) => {
    sweep([[a, i ? Q06B_STEPS[i - 1][2] : -.05], [a, y]], riser); sweep([[a, y], [b, y]], stepStone);
    if (LIPS[i]) sweep([[b - .2, y + .012], [b - .02, y + .012]], paint(LIPS[i], .75));
  });
  const shore = resample(shoreLine, 8), kept = shore.map((p, i) => i > 0 && onSteps((p[0] + shore[i - 1][0]) / 2, (p[1] + shore[i - 1][1]) / 2)), first = kept.indexOf(true) - 1, last = kept.lastIndexOf(true);
  const off = new Map<number, P2[]>(), line = (d: number) => { let l = off.get(d); if (!l) off.set(d, l = offsetPath(shore, -d)); return l; };
  for (const i of [first, last]) { const a = line(5.3)[i], b = line(17.2)[i]; box(stood((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2, atan2(-(b[1] - a[1]), b[0] - a[0])), [hypot(b[0] - a[0], b[1] - a[1]), 1.2, .5], [0, -.52, 0], cheek, .03); }
  // People along the steps, looking out over the water.
  for (let k = 0, i = first + 1; i <= last; i++) for (const u of [.2, .5, .8]) {
    k++; if (rand(k) < .4) continue;
    const [, b, y] = Q06B_STEPS[1 + floor(rand(k + 50) * 3)], on = (l: P2[]) => [l[i - 1][0] + (l[i][0] - l[i - 1][0]) * u, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * u] as const, [x, z] = on(line(b - .22)), [tx, tz] = on(line(b + 6));
    if (path.some(([a, c]) => hypot(a - x, c - z) < 3) || Math.abs(x + 230) < 4.5) continue;
    if (rand(k + 90) > .35) seats.push([x, y + .1, z, face(x, z, tx, tz)]); else people.push({ x, y: y + .01, z, yaw: face(x, z, tx, tz) + rand(k + 7) - .5, walk: false });
  }

  g.finish(); seatPeople(g.root, seats, 'q06b-seated'); placePeople(g.root, people, 0);
  const rods = new T.InstancedMesh(new T.CylinderGeometry(.012, .025, 3.2, 5).translate(0, 1.6, 0), rod, Q06B_RODS.length), d = new T.Object3D(); rods.name = 'q06b-rods'; rods.frustumCulled = false;
  const cast = (now: number) => { Q06B_RODS.forEach((deg, i) => { const [x, z] = at(R.r + half - .2, deg + .25); d.position.set(x, R.y + 1, z); d.rotation.set(0, -deg * RAD, -.95 - .08 * smooth(sin(now * .6 + i * 2)), 'YXZ'); d.updateMatrix(); rods.setMatrixAt(i, d.matrix); }); rods.instanceMatrix.needsUpdate = true; };
  cast(0); addRotationMotion(g.root, cast); g.root.add(rods);
  addRotationMotion(g.root, routeWalkers(g.root, Q06B_ROUTES, (x, z) => q06bDeck(x, z) + .01, 'q06b-walkers'));
  return g.under(model);
}
