// What each Q03 house lays before its door (surroundings-27 Phase B, 2026-12-09; targets and prompts: artifacts/surroundings-27). The lane, the
// drive and the houses do not move. Each house has one idea of its own:
//   A drawer housing - a car when called: one shared forecourt, set with small studs; they light up where the next car will stop.
//   B engawa housing - the engawa goes on: its boards cross the lane at deck height and end in timber sitting platforms under a tree.
//   C garden eave    - garden paths cross the lane and wander into the block; their edges give back the day's light after dark.
// Plan metres of the house (src/q03Ground.ts); built in the model's own frame, where z = -y and yaw 0 looks away from the house.
import * as T from 'three';
import { box, paint, trim } from './cityRig.ts';
import { depthIn, resample, ribbon, sector, type P2 } from './drapedGround.ts';
import { curve, glowLayer, groundKit, layer, pathDistance } from './groundKit.ts';
import { placeObject, placePeople, plantFlowers, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { PAVING } from './groundMask.ts';
import { Q03B_TABLES, Q03C_TABLES, Q03_FRONT, Q03_TABLE_HALF, TABLE_RAMP, q03Surface } from './q03Ground.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, seatPeople, type Route } from './routeWalkers.ts';
import { bench } from './siteSurrounds.ts';

const { PI, sin, cos, abs, hypot, floor } = Math;
const rand = (k: number) => { const v = sin(k * 41.17 + 7.3) * 19423.71; return v - floor(v); };
/** Plan (x, y) to the model's frame. */
const flip = (path: readonly P2[]): P2[] => path.map(([x, y]) => [x, -y]);
const timber = paint('#a9825d', .8), timberDark = paint('#7b5c40', .85), stone = paint('#ebe4d6', .8), soil = paint('#5d6b45', 1), green = paint('#7f9f5c', .95), green2 = paint('#93ad66', .95), tt = paint('#4f8a86', .7);

/** A finish that covers the lane: it writes depth, so the lane's own lines and kerbs do not show through it. */
const cover = (color: string, k: number) => Object.assign(layer(color, k, .85), { depthWrite: true });
/** A house's court: a ground kit in plan metres with its people, plants and walkers. */
function court(name: string, tables: readonly number[]) {
  const y = (x: number, z: number) => q03Surface(x, -z, tables), g = groundKit(name, y), people: Person[] = [], seats: [number, number, number, number][] = [], trees: Tree[] = [], dots: [number, number, number, number][] = [];
  const top = (x: number, py: number) => y(x, -py) + .04;
  return {
    root: g.root, top,
    lay(poly: readonly P2[], m: T.Material, step = 2, keep?: (x: number, py: number) => number) { g.lay(flip(poly), m, keep && ((x, z) => keep(x, -z)), step); },
    at: (x: number, py: number, yaw = 0, lift = .04) => g.at(x, -py, yaw, lift),
    stand(x: number, py: number, yaw: number) { people.push({ x, y: top(x, py), z: -py, yaw, walk: false }); },
    sit(x: number, py: number, yaw: number, h = .47) { seats.push([x, top(x, py) + h, -py, yaw]); },
    tree(x: number, py: number, h: number, crown: number, lift = 0) { trees.push({ x, y: top(x, py) + lift, z: -py, h, crown, form: 'round' }); },
    flower(x: number, py: number, lift: number, k: number) { dots.push([x, top(x, py) + lift, -py, floor(k)]); },
    prop(kind: string, x: number, py: number, yaw: number, k = 0) { g.kit.add(placeObject(kind, x, top(x, py), -py, yaw, k, { label: '' })); },
    finish(routes: readonly Route[]) {
      g.finish();
      plantTrees(g.root, trees); plantFlowers(g.root, dots); placePeople(g.root, people, 0); seatPeople(g.root, seats, `${name}-seated`);
      addRotationMotion(g.root, routeWalkers(g.root, routes.map(r => ({ ...r, path: r.path.map(([x, py]): [number, number] => [x, -py]) })), (x, z) => y(x, z) + .04, `${name}-walkers`));
      return g.root;
    },
  };
}
type Court = ReturnType<typeof court>;

/** The court's stone, a shade off the block's own (PAVING.slab): 2.4 by 1.2 m slabs in bond, cut to the outline, and a flush edge course along
 *  its free edges, where it meets the block's slabs (rex 2026-12-09: whole slabs ending in teeth looked cut off). The outline starts and
 *  ends on the lane; the course runs between. `open` keeps the joints off what lies on it. */
const EDGE = .4, edgeStone = layer(PAVING.kerb, 3, .75);
function field(c: Court, outline: readonly P2[], stones: T.Material, joint: T.Material, open: (x: number, y: number) => boolean = () => true) {
  const xs = outline.map(p => p[0]), y0 = Math.min(...outline.map(p => p[1])), y1 = Math.max(...outline.map(p => p[1])), x0 = floor(Math.min(...xs) / 2.4) * 2.4, x1 = Math.max(...xs) + 2.4;
  const inside = (x: number, y: number) => depthIn(outline as P2[], x, y) - EDGE / 2;
  const line = (a: P2, b: P2) => { if (open((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) c.lay(ribbon([a, b], .035), joint, 4, inside); };
  c.lay(outline, stones, 2.4);
  for (let y = y1, k = 0; y - 1.2 > y0 - 1.2; y -= 1.2, k++) for (let x = x0 + (k % 2) * 1.2 - 2.4; x <= x1; x += 2.4) {
    if (depthIn(outline as P2[], x + 1.2, y - .6) < -1.4) continue;
    line([x, y], [x, y - 1.2]); line([x, y - 1.2], [x + 2.4, y - 1.2]);
  }
  c.lay(ribbon(outline, EDGE), edgeStone, 2);
}

/** The outer corner of a court at (x, y), rounded by 9 m; the court lies towards +x and the house. */
const corner = (x: number, y: number): P2[] => Array.from({ length: 9 }, (_, i): P2 => { const a = i / 8 * PI / 2; return [x + 9 - 9 * cos(a), y + 9 - 9 * sin(a)]; });
/** The edge every court shares with the drive, up to the lane. */
const DRIVE_SIDE: P2[] = [[17.2, -38], [24.6, -29.6], [27.8, -25.4], [30, -20.4], [30.6, -15.8]];
/** A long planted bed with a timber seat along the side that looks at the house. */
function bed(c: Court, x: number, y: number, length: number, yaw: number, k: number) {
  const b = c.at(x, y, yaw, 0), p = (a: number, d: number): P2 => [x + cos(yaw) * a + sin(yaw) * d, y + sin(yaw) * a - cos(yaw) * d];
  box(b, [length, .5, 2], [0, .25, 0], stone, .04); box(b, [length - .4, .06, 1.5], [0, .5, .1], soil, 0); box(b, [length - .3, .08, .5], [0, .5, -.95], timber, .02);
  for (let i = 0; i < length / .75 - 1; i++) { const a = -length / 2 + .7 + i * .75, d = .2 + (rand(k + i) - .5) * .6, m = new T.Mesh(new T.IcosahedronGeometry(.42 + rand(k + i * 3) * .16, 1), i % 3 ? green : green2); m.scale.y = .8; m.position.set(a, .68, d); m.castShadow = true; b.add(m); const [fx, fy] = p(a + .3, d); c.flower(fx, fy, .9, k + i); }
  for (let a = -length / 2 + 2; a < length / 2 - 1; a += 4.4) { const [tx, ty] = p(a, .15); c.tree(tx, ty, 4.6 + rand(k + a) * .8, 1.6, .45); }
  for (let a = -length / 2 + 1; a < length / 2 - .6; a += 1.5) if (rand(k * 3 + a) > .62) { const [sx, sy] = p(a, -.95); c.sit(sx, sy, yaw + PI, .52); }
}

// ---- A: the shared forecourt ---------------------------------------------------------------------------------------------------------
export const Q03A_COURT: P2[] = [[-30, -15.8], ...corner(-30, -38), ...DRIVE_SIDE];
/** Where a called car stops: under each lift, out on the forecourt [x, y]; half sizes of the lit bay. */
export const Q03A_STOPS: P2[] = [[-14.05, -22.3], [9.03, -22.3]];
export const Q03A_BAY = [2.3, 2.6] as const;
export const Q03A_TABLES: P2[] = [[-4.6, -31.2], [14.4, -30.6]];
export const Q03A_ROUTES: Route[] = [
  { path: [[-3, -9.2], [-3, -15.6], [-4.4, -21], [-8.6, -27.4], [-19, -32], [-32, -33]], count: 7 }, // from the door over the lane, out to the east
  { path: [[-32, -27.6], [-11, -27.8], [-9.4, -33.8], [-5, -34.3], [10, -34.2], [17, -34]], count: 7 }, // across the court behind the cars
];
const aField = layer('#b5b1a8', 1), aJoint = layer('#9c9890', 2), stud = layer('#f7f4ea', 4, .4), bayLine = layer('#f6efdf', 4), bayGlow = glowLayer('#ffbe5c', 5, .8), studGlow = glowLayer('#fff3d2', 7, 1.2), walk = cover('#ece6d8', 4), walkJoint = layer('#cfc6b4', 5);
const bayAt = ([x, y]: P2): P2[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * Q03A_BAY[0], y + b * Q03A_BAY[1]]);
/** The lit time of stop `k` in the drawers' 48 s loop (src/rotationMotion.ts): from the drawer's way down until its car is back inside. */
export const q03aLit = (now: number, k: number) => { const t = ((now + k * 24) % 48 + 48) % 48; return t > 7 && t < 33; };

export function q03aForecourt() {
  const c = court('q03a-forecourt', []);
  field(c, Q03A_COURT, aField, aJoint);
  // The way to the door runs over the lane as a flush stone walk.
  c.lay([[-5, -15.8], [-1, -15.8], [-1, -9], [-5, -9]], walk, 3); for (let y = -15; y < -9.2; y += 1.2) c.lay(ribbon([[-5, y], [-1, y]], .06), walkJoint, 9);
  // Studs all over the court; the bay a called car comes to lights up.
  for (let x = -28.4; x < 28; x += 1.6) for (let y = -17.4; y > -35; y -= 1.6) if (depthIn(Q03A_COURT, x, y) > 1) c.lay(sector(x, y, 0, .1, 0, PI * 2, .08), stud, 9);
  for (const s of Q03A_STOPS) { const q = bayAt(s); c.lay(ribbon([...q, q[0]], .12), bayLine, 9); }
  for (const [x, len] of [[-16.4, 9], [-2.4, 11], [10.6, 8]]) bed(c, x, -36.6, len, 0, x + 50);
  bed(c, -28.4, -22, 8, -PI / 2, 9);
  Q03A_TABLES.forEach(([x, y], i) => {
    const t = c.at(x, y); box(t, [2.74, .06, 1.52], [0, .76, 0], tt, 0); box(t, [.03, .16, 1.7], [0, .87, 0], trim, 0); for (const a of [-.9, .9]) box(t, [.12, .74, 1.1], [a, .37, 0], stone, .02);
    c.stand(x - 2.2, y + .2, PI / 2); c.stand(x + 2.2, y - .2, -PI / 2); if (i) c.stand(x + .3, y + 1.8, 0);
  });
  // People at the stops: one household waits at each, with their bags.
  Q03A_STOPS.forEach(([x, y], i) => { const s = i ? 1 : -1; c.stand(x + s * 3.1, y + .7, -s * PI / 2); c.stand(x + s * 3.5, y - .4, -s * PI / 2 + .3); box(c.at(x + s * 3.1, y - 1.1), [.5, .55, .32], [0, .28, 0], i ? tt : timberDark, .05); });
  for (const [x, y, q] of [[-21, -18.6, PI], [-21.2, -29, 0], [20.6, -22, PI], [19.4, -27.6, PI]]) { bench(c.at(x, y, q)); if (rand(x) > .4) c.sit(x + .4, y, q); }
  for (const [x, y, q] of [[-22.6, -24.6, 1], [-21.8, -24, -2], [17, -18.6, .5], [17.8, -18, -2.4]]) c.stand(x, y, q);
  const root = c.finish(Q03A_ROUTES);
  const lights = Q03A_STOPS.map((s, i) => {
    const g = groundKit(`q03a-stop-${i}`, (x, z) => q03Surface(x, -z, []));
    g.lay(flip(bayAt(s)), bayGlow);
    for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) g.lay(sector(s[0] + a * .62, -s[1] + b * .7, 0, .11, 0, PI * 2, .08), studGlow, undefined, 9);
    root.add(g.finish()); return g.root;
  });
  addRotationMotion(root, now => lights.forEach((l, i) => { l.visible = q03aLit(now, i); }));
  return root;
}

/** A raised crossing over the lane from the house's deck to the block: a flat walk with a ramp for the cars on both sides. Beyond the lane the
 *  walk's sides fall to the court in the court's own stone (a pale wedge laid there read as pasted on). */
function table(c: Court, x: number, from: number, to: number, top: T.Material, ramp: T.Material) {
  const h = Q03_TABLE_HALF, r = h + TABLE_RAMP, O = Q03_FRONT.out;
  for (const [a, b] of [[from, O], [O, to]]) c.lay([[x - h, a], [x + h, a], [x + h, b], [x - h, b]], top, 1.3);
  for (const s of [-1, 1]) c.lay([[x + s * h, from - .5], [x + s * r, from - .5], [x + s * r, O], [x + s * h, O]], ramp, .7);
}

// ---- B: the engawa goes on -----------------------------------------------------------------------------------------------------------
export const Q03B_COURT: P2[] = [[-35, -15.8], ...corner(-35, -29), ...DRIVE_SIDE.slice(1)];
/** Sitting platforms at the end of each boarded way: centre x, outer half width, near and far edge. The first lies at the lane's car-free end. */
export const Q03B_DECKS = [-28.75, ...Q03B_TABLES] as const, Q03B_DECK = { half: 4, near: -18.2, far: -25.6 } as const;
export const Q03B_ROUTES: Route[] = [
  { path: [[-28.75, -7.6], [-28.75, -17], [-25.6, -19.4], [-19, -20.2], [-14, -27.2], [-1, -27.4], [13, -27.4], [22, -25]], count: 10 }, // over the car-free crossing and along behind the platforms
  { path: [[-34, -27.4], [-22, -26.8], [-15, -19.4], [-13.6, -17.2]], count: 4 },
];
const bField = layer('#b6afa2', 1), bJoint = layer('#9d968a', 2), board = cover('#c9a47c', 4), deckBoard = layer('#c9a47c', 4, .85), boardLine = layer('#a67c56', 5, .9), boardRamp = cover('#dccaa9', 4), pit = layer('#5f6b44', 6);

export function q03bEngawa() {
  const c = court('q03b-engawa-walks', Q03B_TABLES), D = Q03B_DECK;
  field(c, Q03B_COURT, bField, bJoint, (x, y) => Q03B_DECKS.every(d => abs(x - d) > D.half || y > D.near + .2 || y < D.far));
  Q03B_DECKS.forEach((x, i) => {
    const h = Q03_TABLE_HALF, from = i ? -8.62 : -8.9;
    if (i) table(c, x, from, D.near, board, boardRamp); else c.lay([[x - h, from], [x + h, from], [x + h, D.near], [x - h, D.near]], board, 1.3);
    c.lay([[x - D.half, D.near], [x + D.half, D.near], [x + D.half, D.far], [x - D.half, D.far]], deckBoard);
    // Boards run along the house as they do on the engawa.
    for (let y = from - .3; y > D.far; y -= .3) { const w = y > D.near ? h : D.half; c.lay(ribbon([[x - w, y], [x + w, y]], .03), boardLine, 4); }
    // Seats round three sides, as the engawa's own edge: sit anywhere, look back at the house.
    const seat = (sx: number, sy: number, w: number, d: number) => { const b = c.at(sx, sy); box(b, [w, .1, d], [0, .42, 0], timber, .02); box(b, [w - .2, .38, d - .2], [0, .19, 0], timberDark, .01); };
    seat(x, D.far + .35, D.half * 2, .7);
    // The middle platform's side by the street view stays open.
    const sides = i === 1 ? [-1] : [-1, 1];
    for (const s of sides) seat(x + s * (D.half - .35), (D.near + D.far) / 2 - .6, .7, 4.4);
    const tx = x - 1.5, ty = D.far + 2.3;
    c.lay(sector(tx, ty, 0, .95, 0, PI * 2, .3), pit, 9); c.tree(tx, ty, 5.6, 1.9);
    for (let k = 0; k < 10; k++) { const a = k / 10 * PI * 2; c.flower(tx + cos(a) * .7, ty + sin(a) * .7, .12, k + i); }
    for (let k = 0; k < 5; k++) if (rand(i * 13 + k) > .4) c.sit(x - 2.8 + k * 1.4, D.far + .4, PI, .48);
    for (const s of sides) if (rand(i * 5 + s) > .3) c.sit(x + s * (D.half - .4), D.near - 2.6, -s * PI / 2, .48);
    // A low tea table.
    const t = c.at(x + 1.5, D.far + 2.2); box(t, [1.4, .07, .8], [0, .36, 0], timberDark, .02); for (const a of [-.5, .5]) box(t, [.08, .34, .6], [a, .17, 0], timber, 0); for (const a of [-.3, .25]) box(t, [.14, .1, .14], [a, .44, a * .5], stone, .04);
  });
  // Between the platforms: edged beds at the outer line, lamps.
  for (const [x, len] of [[-18, 9], [18.2, 8]]) bed(c, x, -27.6, len, 0, x + 70);
  for (const x of [-22.6, -13, 14.6]) c.prop('slim-lamp', x, -24.6, 0);
  for (const [x, y, q] of [[-19.4, -17.6, PI], [13.8, -17.6, PI], [20, -17.8, PI]]) { bench(c.at(x, y, q)); c.sit(x + .4, y, q); }
  for (const [x, y, q] of [[-12.6, -23, .7], [-12, -22.3, -2.4], [1.2, -25.6, 1.6], [17.4, -21.8, .4], [18, -21, -2.8], [-27.6, -20.4, 2]]) c.stand(x, y, q);
  return c.finish(Q03B_ROUTES);
}

// ---- C: paths that keep the light ----------------------------------------------------------------------------------------------------
export const Q03C_COURT: P2[] = [[-35, -15.8], ...corner(-35, -38), ...DRIVE_SIDE];
export const Q03C_PATHS: P2[][] = [
  curve([[0, -18.2], [0, -19.6], [.2, -21.6], [2.6, -26], [1.4, -31.6], [5.6, -38]]),
  curve([[-17, -18.2], [-17, -19.6], [-17.8, -21.6], [-22, -25], [-25.4, -30.6], [-35, -32.4]]),
  curve([[-19.4, -22.8], [-13.6, -27.4], [-6, -26.4], [2.3, -25]]),
];
/** Seating bays [x, y, the way they open (yaw)]. */
export const Q03C_BAYS: readonly (readonly [number, number, number])[] = [[-9, -21.6, PI], [16.6, -24.4, PI - .5], [-11, -33, PI + .3], [-28.6, -22, PI + .5], [12.4, -33.4, PI - .2]];
export const Q03C_ROUTES: Route[] = [
  { path: [[5.4, -37.6], [1.6, -31.6], [2.4, -26.2], [-6, -26.5], [-13.6, -27.4], [-19.2, -23.2]], count: 8 },
  { path: [[-34.6, -32.4], [-25.4, -30.6], [-22, -25], [-17.8, -21.4], [-17, -18.4]], count: 6 },
];
const cField = layer('#b2aea4', 1), cJoint = layer('#9a968d', 2), crossStone = cover('#e6d6b8', 4), pathStone = layer('#e6d6b8', 4, .85), pathJoint = layer('#c9bda6', 5), keep = glowLayer('#fff1cc', 6, .45), ramp = cover('#d8d0c0', 4);

export function q03cPaths() {
  const c = court('q03c-garden-paths', Q03C_TABLES), W = 3.2;
  const onPath = (x: number, y: number) => Math.min(...Q03C_PATHS.map(p => pathDistance(p, x, y)));
  field(c, Q03C_COURT, cField, cJoint, (x, y) => onPath(x, y) > W / 2 && Q03C_TABLES.every(t => abs(x - t) > Q03_TABLE_HALF + TABLE_RAMP || y < -18.2));
  for (const x of Q03C_TABLES) {
    table(c, x, -9.36, -18.2, crossStone, ramp);
    for (let y = -10; y > -18; y -= .9) c.lay(ribbon([[x - 1.9, y], [x + 1.9, y]], .04), pathJoint, 4);
    for (const s of [-1, 1]) { c.lay(ribbon([[x + s * 1.75, -9.4], [x + s * 1.75, Q03_FRONT.out]], .16), keep, 2); c.lay(ribbon([[x + s * 1.75, Q03_FRONT.out], [x + s * 1.6, -18.3]], .16), keep, 1.3); }
  }
  Q03C_PATHS.forEach((p, i) => {
    c.lay(ribbon(p, W), pathStone);
    const s = resample(p, .95);
    // The linking path's joints stop at the two it joins.
    for (let k = 2; k < s.length - 1; k++) { const [ax, ay] = s[k - 1], [bx, by] = s[k]; if (i === 2 && Math.min(pathDistance(Q03C_PATHS[0], ax, ay), pathDistance(Q03C_PATHS[1], ax, ay)) < W * .8) continue; const l = hypot(bx - ax, by - ay) || 1, n: P2 = [-(by - ay) / l * W / 2, (bx - ax) / l * W / 2]; c.lay(ribbon([[ax + n[0], ay + n[1]], [ax - n[0], ay - n[1]]], .04), pathJoint, 4); }
  });
  // The edge lines stop where another path runs through them.
  Q03C_PATHS.forEach((p, i) => {
    for (const s of [-1, 1]) {
      const line = p.map(([x, y], k): P2 => { const [ax, ay] = p[Math.max(0, k - 1)], [bx, by] = p[Math.min(p.length - 1, k + 1)], l = hypot(bx - ax, by - ay) || 1, d = s * (W / 2 - .12 + .1 * sin(k * .9)); return [x - (by - ay) / l * d, y + (bx - ax) / l * d]; });
      c.lay(ribbon(line, .16), keep, 2, (x, y) => Math.min(...Q03C_PATHS.map((q, j) => j === i ? 9 : pathDistance(q, x, y) - W / 2 + .2)));
    }
  });
  // Seating bays: a planted arc with a tree at its back, a timber seat along its inside.
  Q03C_BAYS.forEach(([x, y, yaw], i) => {
    const b = c.at(x, y, yaw, 0), arc = (r0: number, r1: number, h: number, m: T.Material, y0: number, a0 = .15, a1 = PI - .15) => { const s = new T.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); const q = new T.Mesh(new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 20 }).rotateX(-PI / 2), m); q.position.y = y0; q.castShadow = q.receiveShadow = true; b.add(q); };
    arc(2.5, 4.2, .46, stone, 0); arc(2.95, 4, .05, soil, .45); arc(2.15, 2.75, .08, timber, .42); arc(2.3, 2.5, .42, timberDark, 0);
    const p = (a: number, r: number): P2 => [x + cos(yaw) * cos(a) * r - sin(yaw) * sin(a) * r, y + sin(yaw) * cos(a) * r + cos(yaw) * sin(a) * r];
    for (let k = 0; k < 11; k++) { const a = .3 + k * .254, m = new T.Mesh(new T.IcosahedronGeometry(.4 + rand(i * 9 + k) * .14, 1), k % 3 ? green : green2); m.scale.y = .8; m.position.set(cos(a) * 3.5, .62, -sin(a) * 3.5); m.castShadow = true; b.add(m); const [fx, fy] = p(a + .12, 3.3); c.flower(fx, fy, .8, i * 11 + k); }
    for (const a of i % 2 ? [PI / 2] : [1, 2.2]) { const [tx, ty] = p(a, 3.5); c.tree(tx, ty, 4.8 + rand(i + a) * .7, 1.7, .4); }
    for (const a of [.6, 1.2, 1.75, 2.4]) if (rand(i * 7 + a) > .45) { const [sx, sy] = p(a, 2.4); c.sit(sx, sy, yaw + a - PI / 2, .48); }
  });
  for (const [x, y, q] of [[-8.6, -20, 2], [-5.4, -30.4, .6], [-4.8, -29.8, -2.5], [17, -19.4, 1.4], [17.8, -19.2, -1.6], [9.6, -27.6, 2.4]]) c.stand(x, y, q);
  return c.finish(Q03C_ROUTES);
}
