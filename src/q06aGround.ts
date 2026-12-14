// Q06-A, ready ground (surroundings-27 Phase B, 2026-12-09; target and prompt: artifacts/surroundings-27): the square in front of the refuge is a
// playground every day and the assembly place in an emergency. Its coloured rounds are ball courts and games, and each is where one neighbourhood
// meets; the bench blocks open into stoves and water points. A deck over the turning shell's rails, with ramps both ways, is the entrance the
// refuge did not have. Metres from the middle of the refuge (world (-408, 272)), x east, z south; bearings in degrees, 0 east, 90 south.
import * as T from 'three';
import { box, paint } from './cityRig.ts';
import { ribbon, sector, type Height, type P2 } from './drapedGround.ts';
import { groundKit, layer } from './groundKit.ts';
import { placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { fountain, raisedBeds, BED_HEIGHT, benchRing } from './parkKit.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';

export const Q06A_CENTRE = { x: -408, z: 272 } as const;
// Terrain (cm), world x -505..-415 and z 255..345 every 5 m, sampled once from the terrain mesh at the pivot site. Sample again if it changes.
const TERRAIN: readonly (readonly number[])[] = [
  [-35, -35, -35, -35, -32, -29, -27, -24, -19, -13, -7, -1, 1, 4, 7, 9, 12, 15, 18],
  [-35, -35, -35, -35, -32, -30, -27, -26, -20, -14, -8, -3, 0, 3, 5, 8, 11, 14, 16],
  [-35, -35, -35, -35, -32, -30, -29, -29, -23, -17, -11, -5, -3, 0, 3, 6, 8, 11, 15],
  [-35, -35, -35, -35, -32, -31, -31, -31, -25, -20, -14, -8, -5, -3, 0, 3, 6, 9, 13],
  [-35, -35, -35, -35, -34, -34, -34, -34, -28, -22, -16, -11, -8, -5, -2, 1, 4, 8, 11],
  [-35, -35, -35, -35, -35, -35, -35, -35, -29, -23, -17, -12, -9, -6, -3, -1, 2, 6, 9],
  [-35, -35, -35, -35, -35, -35, -35, -35, -29, -23, -18, -13, -10, -7, -5, -4, 0, 4, 8],
  [-35, -35, -35, -35, -35, -35, -35, -35, -29, -24, -18, -13, -10, -8, -7, -6, -2, 2, 7],
  [-35, -35, -35, -35, -35, -35, -35, -35, -29, -24, -19, -14, -12, -10, -9, -8, -4, 1, 6],
  [-35, -35, -35, -35, -35, -35, -35, -35, -30, -24, -19, -14, -13, -12, -11, -9, -4, 1, 6],
  [-35, -35, -35, -35, -35, -35, -35, -35, -30, -24, -20, -16, -14, -13, -11, -9, -4, 1, 5],
  [-35, -35, -35, -35, -35, -35, -35, -35, -30, -25, -21, -17, -15, -14, -11, -9, -4, 0, 4],
  [-35, -35, -35, -35, -35, -35, -35, -35, -30, -26, -22, -18, -16, -14, -12, -10, -5, -1, 3],
  [-35, -35, -35, -35, -35, -35, -35, -35, -31, -27, -22, -18, -16, -13, -11, -10, -6, -2, 2],
  [-35, -35, -35, -35, -35, -35, -35, -35, -31, -27, -22, -17, -15, -13, -11, -11, -7, -3, 0],
  [-35, -35, -35, -35, -35, -35, -35, -35, -31, -26, -21, -16, -14, -13, -12, -11, -7, -5, -3],
  [-35, -35, -35, -35, -35, -35, -35, -35, -30, -25, -20, -15, -14, -13, -13, -12, -9, -8, -6],
  [-35, -35, -35, -35, -35, -35, -35, -34, -29, -24, -19, -15, -14, -13, -13, -13, -12, -10, -9],
  [-35, -35, -35, -35, -35, -35, -34, -33, -28, -23, -19, -14, -14, -13, -14, -15, -14, -12, -14],
];
const { PI, sin, cos, abs, floor, min, max, hypot, atan2 } = Math, TAU = PI * 2, RAD = PI / 180;
const rand = (k: number) => { const v = sin(k * 47.3 + 3.7) * 27183.183; return v - floor(v); };
const at = (r: number, deg: number): [number, number] => [cos(deg * RAD) * r, sin(deg * RAD) * r];
const polar = (x: number, z: number) => [hypot(x, z), (atan2(z, x) / RAD + 360) % 360] as const;
/** Yaw that looks outwards at a bearing. */
const outward = (deg: number) => PI / 2 - deg * RAD;
const terrain: Height = (x, z) => {
  const n = TERRAIN.length - 1, u = min(n - .001, max(0, (x + Q06A_CENTRE.x + 505) / 5)), v = min(n - .001, max(0, (z + Q06A_CENTRE.z - 255) / 5)), i = floor(u), j = floor(v), a = u - i, b = v - j, g = TERRAIN;
  return ((g[j][i] * (1 - a) + g[j][i + 1] * a) * (1 - b) + (g[j + 1][i] * (1 - a) + g[j + 1][i + 1] * a) * b) / 100;
};
/** The refuge's own court (q06ApproachA) falls 1:12.5 from the rail's base to the block. */
export const q06aGround: Height = (x, z) => max(terrain(x, z), .11 - max(0, hypot(x, z) - 47) / 12.5);

/** Bearings the deck spans, its level (the second seat step, 2 cm over the rail heads) and where it ends inside and outside. The shell's bogies
 *  stay between bearings 216 and 115 (through 0) at the full swing, so nothing ever rolls over the deck. */
export const Q06A_DECK = { from: 141, to: 159, y: 1.61, inner: 34.9, outer: 50.6 } as const;
/** Ramps along the curve of the rail, both ways from the deck: outside down to the court, inside down to the ground floor. */
export const Q06A_RAMPS = { outside: { r0: 47.7, r1: 50.6, turn: 25 }, inside: { r0: 36.95, r1: 38.45, turn: 28.5 } } as const;
const FLOOR = .11, STEPS = 12, TREAD = .3, FOOT = Q06A_DECK.outer + STEPS * TREAD;
/** The square: its middle and radius, and the stone that joins it to steps and ramps. */
export const Q06A_SQUARE = { x: cos(150 * RAD) * 78, z: sin(150 * RAD) * 78, r: 23 } as const;
/** Rounds [x, z, radius] from the middle of the square: two ball courts, tables, board games, rings, a small one. */
export const Q06A_ROUNDS: readonly (readonly [number, number, number])[] = [[-9, 8, 7.6], [9.5, 4.5, 7.2], [2, -11.5, 5], [-12.5, -7.5, 5], [3, 16.3, 4.4], [11.2, 16.4, 2]];
const turnFrom = (deg: number) => deg < Q06A_DECK.from ? Q06A_DECK.from - deg : max(0, deg - Q06A_DECK.to);
const rampY = (kind: 'outside' | 'inside', r: number, deg: number) => { const low = kind === 'inside' ? FLOOR : q06aGround(...at(r, deg)); return low + (Q06A_DECK.y - low) * (1 - min(1, turnFrom(deg) / Q06A_RAMPS[kind].turn)); };
/** What a walker stands on (the steps left out: routes use the ramps). */
export const q06aSurface: Height = (x, z) => {
  const [r, d] = polar(x, z), turn = turnFrom(d), { inside, outside } = Q06A_RAMPS;
  if (!turn && r >= Q06A_DECK.inner && r <= Q06A_DECK.outer) return Q06A_DECK.y;
  if (r >= outside.r0 && r <= outside.r1 && turn <= outside.turn) return rampY('outside', r, d);
  if (r >= inside.r0 && r <= inside.r1 && turn <= inside.turn) return rampY('inside', r, d);
  return r < 39 ? FLOOR : q06aGround(x, z);
};
const sq = (x: number, z: number): [number, number] => [Q06A_SQUARE.x + x, Q06A_SQUARE.z + z];
const along = (r: number, from: number, to: number): [number, number][] => Array.from({ length: 9 }, (_, i) => at(r, from + (to - from) * i / 8));
export const Q06A_ROUTES: Route[] = [
  // Across the square between the courts, up the west ramp, over the rail and down to the rooms.
  { path: [sq(-21, 1), sq(-12, .2), sq(-3, -2.6), sq(5, -3.8), sq(15, -8), ...along(53.6, 168, 185), ...along(49.2, 186, 160), at(48.6, 156), at(43, 155), at(38, 156.5), ...along(37.7, 160, 189), at(36.2, 196)], count: 9 },
  // Down the other ramp from the deck, back along the stone.
  { path: [at(41, 149), at(48.6, 145), ...along(49.2, 140, 114), ...along(54.6, 116, 134), sq(15.6, -2.4)], count: 5 },
];

const stone = layer('#c9c0b1', 1), joint = layer('#aba294', 2), rim = layer('#ddd5c7', 3), line = layer('#f3eee4', 5), pit = layer('#6d7450', 4);
const rounds = ['#b08270', '#8b9fa9', '#98a68a', '#c9ab7c', '#bd9484', '#8b9fa9'], roundPaint = rounds.map(c => layer(c, 4));
const deckStone = Object.assign(paint('#b5ac9e', .85), { side: T.DoubleSide }), stepStone = Object.assign(paint('#aea597', .85), { side: T.DoubleSide });
const block = paint('#ece5d8', .75), timber = paint('#b48a61', .8), timberDark = paint('#80603f', .85), steel = paint('#c9ced0', .4, .5), ember = paint('#e08a4a', .6);

/** A solid on a piece of ring: top at `y(r, bearing)`, sides down to `low`. */
function solid(r0: number, r1: number, a: number, b: number, y: (r: number, deg: number) => number, low: number, m: T.Material) {
  const n = max(1, Math.ceil((b - a) / 1.5)), v: number[] = [], top = (r: number, d: number) => { const [x, z] = at(r, d); return [x, y(r, d), z]; }, foot = (r: number, d: number) => { const [x, z] = at(r, d); return [x, low, z]; };
  const quad = (p: number[], q: number[], s: number[], t: number[]) => v.push(...p, ...q, ...s, ...s, ...q, ...t);
  for (let i = 0; i < n; i++) {
    const c = a + (b - a) * i / n, d = a + (b - a) * (i + 1) / n;
    quad(top(r0, c), top(r0, d), top(r1, c), top(r1, d)); quad(top(r1, c), top(r1, d), foot(r1, c), foot(r1, d)); quad(foot(r0, c), foot(r0, d), top(r0, c), top(r0, d));
  }
  quad(top(r0, a), top(r1, a), foot(r0, a), foot(r1, a)); quad(top(r1, b), top(r0, b), foot(r1, b), foot(r0, b));
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); g.computeVertexNormals();
  const mesh = new T.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}

/** Opens the refuge's guard rail where the deck and ramps pass, and takes the two track locks out from under the deck: no bogie comes here. */
function openRail(model: T.Object3D) {
  const { from, to } = Q06A_DECK, { inside, outside } = Q06A_RAMPS, v = new T.Vector3(), c = new T.Vector3();
  model.updateWorldMatrix(true, true);
  model.traverse(o => {
    const name = o instanceof T.Mesh ? (o.material as T.Material).name : '';
    if (!(o instanceof T.Mesh) || !/^q11a_(guard_rail|parking_lock)$/.test(name)) return;
    for (let p: T.Object3D | null = o; p; p = p.parent) if (p.name === 'MOVING') return;
    const g = (o.geometry as T.BufferGeometry).clone(), index = g.index ? Array.from(g.index.array) : Array.from({ length: g.attributes.position.count }, (_, i) => i), keep: number[] = [];
    for (let i = 0; i < index.length; i += 3) {
      c.set(0, 0, 0); for (let k = 0; k < 3; k++) c.add(v.fromBufferAttribute(g.attributes.position as T.BufferAttribute, index[i + k]).applyMatrix4(o.matrixWorld)); c.divideScalar(3);
      const [r, d] = polar(c.x - Q06A_CENTRE.x, c.z - Q06A_CENTRE.z), more = name === 'q11a_parking_lock' ? 1 : r > 43 ? outside.turn : inside.turn;
      if (c.y < 3 && r > 36 && r < 49 && d > from - more && d < to + more) continue;
      keep.push(index[i], index[i + 1], index[i + 2]);
    }
    g.setIndex(keep); o.geometry = g;
  });
}

export function q06aReadyGround(model: T.Object3D) {
  openRail(model);
  const g = groundKit('q06a-ready-ground', q06aGround), D = Q06A_DECK, { inside, outside } = Q06A_RAMPS, S = Q06A_SQUARE, people: Person[] = [], seats: [number, number, number, number][] = [], trees: Tree[] = [];
  const stand = ([x, z]: P2, yaw: number) => people.push({ x, y: q06aSurface(x, z) + .04, z, yaw, walk: false });

  // The stone: the square and the sweep that joins it to steps and ramps, one material.
  g.lay(sector(S.x, S.z, 0, S.r, 0, TAU), stone, undefined, 3);
  g.lay(sector(0, 0, outside.r1 - .1, 59, 114 * RAD, 186 * RAD), stone, undefined, 3);
  const offSweep: Height = (x, z) => hypot(x, z) - 59, offSquare: Height = (x, z) => hypot(x - S.x, z - S.z) - S.r;
  for (let q = 0; q < 4; q++) g.lay(sector(S.x, S.z, S.r - .3, S.r, q * PI / 2, (q + 1) * PI / 2), rim, offSweep, 2);
  g.lay(sector(0, 0, 58.7, 59, 114 * RAD, 186 * RAD), rim, offSquare, 2);
  const clear: Height = (x, z) => min(...Q06A_ROUNDS.map(([a, b, r]) => hypot(x - S.x - a, z - S.z - b) - r - .1));
  for (let k = -5; k <= 5; k++) for (const turn of [0, 1]) { const u = k * 4, w = Math.sqrt(S.r ** 2 - u * u) - .3, c = cos(150 * RAD), s = sin(150 * RAD), p = (t: number): P2 => turn ? [S.x + c * t - s * u, S.z + s * t + c * u] : [S.x + c * u - s * t, S.z + s * u + c * t]; g.lay(ribbon([p(-w), p(w)], .05), joint, clear, 2); }
  for (let d = 118; d < 186; d += 4) g.lay(ribbon([at(FOOT + .1, d), at(58.6, d)], .05), joint, offSquare, 2);

  // The way over the rail: three pieces of deck with a slot for each rail, flush with the second seat step inside.
  const flat = () => D.y;
  for (const [a, b] of [[D.inner, 40.86], [41.14, 43.86], [44.14, D.outer]] as const) g.kit.add(solid(a, b, D.from, D.to, flat, a < 41 ? FLOOR : 1.3, deckStone));
  g.kit.add(solid(47, D.outer, D.from, D.to, () => D.y - .02, -.4, deckStone));
  for (const [kind, w] of Object.entries(Q06A_RAMPS) as ['outside' | 'inside', typeof outside][]) for (const [a, b] of [[D.from - w.turn, D.from], [D.to, D.to + w.turn]] as const) g.kit.add(solid(w.r0, w.r1, a, b, (r, d) => rampY(kind, r, d) + .035, kind === 'inside' ? 0 : -.5, deckStone));
  // Sitting steps to the square, a stair through their middle in line with the refuge's own.
  const foot = q06aGround(...at(FOOT, 150)), rise = (D.y - foot) / STEPS, aisle = 1.8;
  for (let i = 0; i < STEPS; i++) { const r = D.outer + i * TREAD, h = D.y - (i + 1) * rise; if (i < STEPS - 1) g.kit.add(solid(r, r + TREAD, 150 - aisle, 150 + aisle, () => h, -.5, stepStone)); }
  for (let i = 0; i < 4; i++) {
    const r = D.outer + i * .9, h = D.y - (i * 3 + 2) * rise;
    for (const [a, b] of [[D.from, 150 - aisle], [150 + aisle, D.to]] as const) {
      g.kit.add(solid(r, r + .9, a, b, () => h, -.5, stepStone), solid(r + .42, r + .9, a + .3, b - .3, () => h + .05, h - .02, timber));
      for (let d = a + .9; d < b - .6; d += .95) if (rand(d * 7 + i * 13) > .66) { const [x, z] = at(r + .72, d); seats.push([x, h + .07, z, outward(d)]); }
    }
  }
  // Handrails.
  const handrail = (points: [number, number, number][]) => {
    points.forEach(([x, y, z], i) => {
      const p = new T.Group(); p.position.set(x, y, z); g.kit.add(p); box(p, [.05, 1.05, .05], [0, .52, 0], steel, 0);
      if (!i) return; const [a, b, c] = points[i - 1], l = hypot(x - a, y - b, z - c), bar = new T.Group(); bar.position.set((x + a) / 2, (y + b) / 2, (z + c) / 2); bar.lookAt(x, y, z); g.kit.add(bar);
      for (const h of [1.05, .55]) box(bar, [.05, .05, l], [0, h, 0], steel, 0);
    });
  };
  const line3 = (r: number, a: number, b: number, kind: 'outside' | 'inside'): [number, number, number][] => { const n = Math.ceil(abs(b - a) * RAD * r / 1.8); return Array.from({ length: n + 1 }, (_, i) => { const d = a + (b - a) * i / n, [x, z] = at(r, d); return [x, rampY(kind, r, d), z]; }); };
  for (const s of [-1, 1]) {
    const edge = s < 0 ? D.from : D.to;
    handrail(line3(outside.r1 - .08, edge, edge + s * outside.turn, 'outside')); handrail(line3(outside.r0 + .08, edge, edge + s * outside.turn, 'outside'));
    handrail(line3(inside.r0 + .05, edge, edge + s * inside.turn, 'inside')); handrail(line3(inside.r1 - .05, edge, edge + s * inside.turn, 'inside'));
    handrail([38.5, 40.4, 42.5, 45, 47.6].map(r => { const [x, z] = at(r, edge - s * .15); return [x, D.y, z]; }));
  }

  // The rounds: courts and games on ordinary days, each the meeting place of one neighbourhood, marked by a mast with its colour.
  const ring = (x: number, z: number, r: number, w = .09) => { for (const h of [0, PI]) g.lay(sector(S.x + x, S.z + z, r - w, r, h, h + PI, .4), line, undefined, 2); };
  const stroke = (a: P2, b: P2, w = .09) => g.lay(ribbon([sq(...a), sq(...b)], w), line, undefined, 2);
  Q06A_ROUNDS.forEach(([x, z, r], k) => {
    g.lay(sector(S.x + x, S.z + z, 0, r, 0, TAU, .6), roundPaint[k], undefined, 2); ring(x, z, r - .25);
    if (k < 2) { const turn = k ? .5 : 1.2, c = cos(turn), s = sin(turn), w = r - .3; stroke([x - s * w, z + c * w], [x + s * w, z - c * w]); ring(x, z, 1.5); for (const e of [-1, 1]) { const [hx, hz] = sq(x + c * e * (r - 1.1), z + s * e * (r - 1.1)), h = g.at(hx, hz, atan2(-c * e, -s * e)); ring(x + c * e * (r - 2.2), z + s * e * (r - 2.2), 1.5); box(h, [.12, 3.1, .12], [0, 1.55, -.5], steel, 0); box(h, [1.3, .9, .06], [0, 3, -.3], block, .02); const hoop = new T.Mesh(new T.TorusGeometry(.26, .03, 6, 16).rotateX(PI / 2), ember); hoop.position.set(0, 2.75, 0); h.add(hoop); } }
    if (k === 4) for (const q of [1, 2, 3]) ring(x, z, q);
    if (k === 5) ring(x, z, .9);
    if (k < 5) { const out = atan2(z, x) + .9, [mx, mz] = sq(x + cos(out) * (r + .5), z + sin(out) * (r + .5)), m = g.at(mx, mz); box(m, [.1, 4.4, .1], [0, 2.2, 0], steel, 0); const cap = new T.Mesh(new T.CylinderGeometry(.55, .55, .12, 20), mastPaint[k]); cap.position.y = 4.4; m.add(cap); }
  });
  // Tables on the sage round, boards on the sand one.
  const table = (x: number, z: number, yaw: number, w: number, taken: number) => {
    const [a, b] = sq(x, z), t = g.at(a, b, yaw); box(t, [w, .08, .8], [0, .74, 0], timber, .02); for (const s of [-1, 1]) { box(t, [.1, .7, .6], [s * (w / 2 - .25), .36, 0], timberDark, 0); box(t, [w, .07, .34], [0, .44, s * .8], timber, .01); for (const e of [-1, 1]) box(t, [.08, .42, .3], [e * (w / 2 - .2), .21, s * .8], timberDark, 0); }
    for (let i = 0; i < 4; i++) if (i < taken) { const s = i % 2 ? 1 : -1, u = (i < 2 ? -1 : 1) * w * .24; seats.push([a + cos(yaw) * u + sin(yaw) * s * .8, q06aGround(a, b) + .52, b - sin(yaw) * u + cos(yaw) * s * .8, yaw + (s > 0 ? PI : 0)]); }
    return t;
  };
  for (const [x, z, yaw, n] of [[.2, -13, .4, 4], [3.9, -10.2, 1.9, 3]] as const) table(x, z, yaw, 2.2, n);
  for (const [x, z, yaw, n] of [[-14.2, -9, 1.1, 2], [-11, -6.2, 2.4, 2], [-13.6, -4.9, .2, 1]] as const) box(table(x, z, yaw, 1, n), [.5, .03, .5], [0, .8, 0], block, 0);

  // Bench blocks round the edge, open at the ways in. Two stand open: a stove and a water point, in use for a picnic.
  for (let k = 0; k < 40; k++) {
    const d = k * 9 + 4.5; if ([330, 180, 92, 250].some(o => abs((d - o + 540) % 360 - 180) < (o === 330 ? 34 : 8)) || k % 5 === 4) continue;
    const a = d * RAD, x = cos(a) * (S.r - 1.1), z = sin(a) * (S.r - 1.1), [wx, wz] = sq(x, z), b = g.at(wx, wz, outward(d)), open = k === 12 || k === 22;
    box(b, [2.5, .44, .75], [0, .2, 0], block, .05);
    if (open) { box(b, [2.4, .06, .7], [0, .8, .42], timber, .02).rotation.x = -PI / 2; box(b, [.9, .04, .5], [-.6, .44, 0], steel, 0); if (k === 12) { box(b, [.36, .26, .36], [-.6, .58, 0], ember, .04); box(b, [.5, .05, .4], [.5, .45, 0], timberDark, 0); } else { box(b, [.06, .5, .06], [-.6, .66, .2], steel, 0); box(b, [.06, .06, .3], [-.6, .9, .06], steel, 0); } stand(sq(cos(a) * (S.r - 2.3), sin(a) * (S.r - 2.3)), outward(d)); stand(sq(cos(a + .06) * (S.r - 2.5), sin(a + .06) * (S.r - 2.5)), outward(d) + .5); continue; }
    box(b, [2.3, .06, .62], [0, .45, 0], timber, .02);
    for (const u of [-.7, .1, .8]) if (rand(k * 5 + u) > .66) seats.push([wx + cos(outward(d)) * u, q06aGround(wx, wz) + .53, wz - sin(outward(d)) * u, outward(d) + PI]);
  }
  squareForecourt(g, trees);
  for (const d of [42, 132, 222]) { const a = d * RAD, [x, z] = sq(cos(a) * (S.r - 2), sin(a) * (S.r - 2)); g.lay(sector(x, z, 0, 1, 0, TAU, .5), pit); trees.push({ x, y: q06aGround(x, z), z, h: 6 + rand(d), crown: 2.1, form: 'round' }); }
  // Players round the two balls, children on the rings, people on the deck.
  PLAYERS.forEach((team, k) => team.forEach(([x, z]) => { const [cx, cz] = Q06A_ROUNDS[k]; stand(sq(cx + x, cz + z), atan2(-x, -z)); }));
  for (const [x, z, q] of [[2, 15.2, .4], [4.6, 17.4, 4], [3.2, 18.6, 3], [11, 15.8, 1]] as const) stand(sq(x, z), q);
  for (const [r, d, q] of [[48.9, 151, 0], [49.3, 152.4, .5], [46, 143.4, 2], [39.6, 146, 3]] as const) stand(at(r, d), outward(d) + q);

  g.finish(); plantTrees(g.root, trees); placePeople(g.root, people, 0); seatPeople(g.root, seats, 'q06a-seated');
  addRotationMotion(g.root, routeWalkers(g.root, Q06A_ROUTES, (x, z) => q06aSurface(x, z) + .04, 'q06a-walkers'));
  const balls = PLAYERS.map((_, k) => { const b = new T.Mesh(new T.SphereGeometry(.17, 12, 8), k ? block : ember); b.name = `q06a-ball-${k}`; b.castShadow = true; g.root.add(b); return b; });
  const pass = (now: number) => balls.forEach((b, k) => { const team = PLAYERS[k], t = now / 1.5 + k * .4, i = floor(t), u = t - i, p = team[(i * 2) % 5], q = team[(i * 2 + 2) % 5], [cx, cz] = Q06A_ROUNDS[k], [x, z] = sq(cx + (p[0] + (q[0] - p[0]) * u) * .9, cz + (p[1] + (q[1] - p[1]) * u) * .9); b.position.set(x, q06aGround(x, z) + 1.2 + 4 * u * (1 - u) * 1.3, z); });
  pass(0); addRotationMotion(g.root, pass);
  g.root.position.set(Q06A_CENTRE.x, 0, Q06A_CENTRE.z); g.root.updateMatrix();
  return g.under(model);
}
const mastPaint = rounds.map(c => paint(c, .7));

/** Road audit C (rex 2026-12-09, target road-fix-b/gen/pin6-1.jpg): the square lay straight on the streets and lawns round it. It now has a
 *  forecourt of its own (stone out to FORECOURT with a white kerb, benches on its ring) and a paved band out to APRON, with raised lawn
 *  beds, trees and fountains as the target draws them. World metres (traced from the target rectified onto the ground). */
const FORECOURT = 29.5, APRON = 46;
/** The lawn round the big trees north-west of the square stays (centre, radius kept). */
const GROVE = { x: -492, z: 263, r: 16 } as const;
const W = (x: number, z: number): P2 => [x - Q06A_CENTRE.x, z - Q06A_CENTRE.z];
const PARK_BEDS: readonly P2[][] = [
  // South-east wedge, south bed with a fountain, the bed north of the square and the one to its west.
  [[-447.1, 317.5], [-433.5, 326.5], [-443.5, 341.2], [-455, 337.5], [-451.6, 330.6], [-449, 324]],
  [[-486.9, 340.2], [-477, 341.4], [-466.5, 340.8], [-456.5, 338], [-460, 346.9], [-471.2, 355], [-478.7, 355]],
  [[-477.5, 257.5], [-465, 260.6], [-468.1, 279.5], [-477.5, 281.6]],
  [[-511.2, 285], [-496.2, 285], [-496.2, 290], [-505, 298.1], [-511.2, 292.5]],
].map(r => r.map(([x, z]) => W(x, z)));
const PARK_TREES: readonly P2[] = [[-446, 319.4], [-441.9, 324.4], [-436.9, 328.1], [-450, 330], [-442.5, 331.2], [-451.9, 336.2], [-447.5, 333.7],
  [-484.4, 342.5], [-465, 347.5], [-461.9, 344.4], [-476.2, 353.7], [-458.7, 341.2], [-468.7, 260.6], [-471.2, 273.1], [-506.2, 287], [-501.5, 288.5]].map(([x, z]) => W(x, z));
const PARK_FOUNTAINS: readonly [number, number, number][] = [[-473.1, 347.5, 2.4]];

function squareForecourt(g: ReturnType<typeof groundKit>, trees: Tree[]) {
  const S = Q06A_SQUARE, [gx, gz] = W(GROVE.x, GROVE.z), offRefuge: Height = (x, z) => min(hypot(x, z) - 59, hypot(x - gx, z - gz) - GROVE.r);
  g.lay(sector(S.x, S.z, 0, APRON, 0, TAU), stone, offRefuge, 3);
  g.lay(sector(S.x, S.z, FORECOURT - .35, FORECOURT, 4 * RAD, 296 * RAD), rim, offRefuge, 2);
  g.lay(sector(S.x, S.z, APRON - .35, APRON, 0, TAU), rim, offRefuge, 2);
  const benches = g.at(S.x, S.z); benchRing(benches, FORECOURT - 2.2, 14, false, PI / 14);
  benches.children.forEach(b => { const d = (atan2(b.position.z, b.position.x) / RAD + 360) % 360; if (d > 300 || d < 12) b.visible = false; });
  for (const ring of PARK_BEDS) { const c = ring.reduce((a, [x, z]) => [a[0] + x / ring.length, a[1] + z / ring.length], [0, 0]), bed = g.at(c[0], c[1], 0, 0);
    raisedBeds(bed, [ring.map(([x, z]) => [x - c[0], z - c[1]] as const)]); }
  for (const [x, z] of PARK_TREES) trees.push({ x, y: q06aGround(x, z) + BED_HEIGHT, z, h: 6 + rand(x * 3 + z), crown: 2.2, form: 'round' });
  for (const [x, z, r] of PARK_FOUNTAINS) fountain(g.at(...W(x, z), 0, 0), r, false);
}
/** Five players on each ball court, from its middle. */
const PLAYERS: readonly (readonly P2[])[] = [[[4.6, 1], [.6, 4.4], [-4.4, 2.2], [-2.8, -3.6], [2.6, -3.8]], [[4, 2.2], [-1, 4.6], [-4.4, -.6], [-.8, -4.4], [3.4, -2.6]]];
