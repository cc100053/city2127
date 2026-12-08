// Q09-A calendar hall's year court (surroundings-27, 2026-12-08; target and prompt: artifacts/surroundings-27). The hall stood on bare grey
// paving 0.43 m below the avenue's footway, with no way in. The court now rises to the avenue along its whole front, meets the seaside
// promenade at the same easy slope and keeps the lawns, the shed and the garden wall as its edges.
// The one future idea is time: the ground is the year. 365 day stones ring the hall, 1 January at the avenue; the days gone by glow, today's
// stone is bright, and twelve month sectors run out from the ring. The seasons stand where their months fall: cherries in April, the
// picnic lawn in August, the harvest stalls and red maples in September and October. A stall is a piece of the paving itself: on its day the
// slab rises on four posts and becomes the roof, afterwards it is ground again.
// World metres (three.js x, z), then set into the hall's frame, so the court hangs under the hall and shows and fades with it.
import * as T from 'three';
import { bake, box, paint } from './cityRig.ts';
import { drapedPolygon, ribbon, sector, type P2 } from './drapedGround.ts';
import { placeObject, placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { pedestrians } from './mobility.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, type Route } from './routeWalkers.ts';

const { PI, cos, sin, hypot, min, max } = Math;
export const Q09A_CENTRE: P2 = [43, -300];
const [CX, CZ] = Q09A_CENTRE, at = (a: number, r: number): P2 => [CX + cos(a) * r, CZ + sin(a) * r];
// Terrain (cm below 0), x 6..90 by z -330..-254 every 4 m, sampled once from the terrain mesh at the pivot site; flat at -0.35 m north of it.
const TERRAIN: readonly (readonly number[])[] = [
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 34, 34, 34, 34, 30],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 34, 34, 34, 33, 30, 27],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 34, 33, 33, 32, 29, 26, 23],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 34, 33, 33, 32, 29, 26, 23, 20],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 34, 33, 32, 31, 28, 25, 22, 19, 16],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 33, 32, 32, 31, 29, 24, 21, 18, 15, 15],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 32, 32, 31, 30, 27, 25, 20, 17, 14, 15, 14],
  [35, 35, 35, 35, 35, 35, 35, 35, 35, 34, 32, 31, 31, 30, 26, 23, 21, 16, 15, 14, 14, 14],
  [35, 35, 35, 35, 35, 35, 35, 35, 34, 32, 31, 30, 29, 26, 22, 19, 17, 16, 15, 15, 14, 14],
  [35, 34, 34, 34, 34, 34, 34, 33, 32, 31, 30, 29, 25, 22, 18, 17, 17, 17, 15, 15, 14, 14],
  [34, 32, 32, 32, 32, 32, 32, 31, 30, 29, 28, 25, 21, 18, 18, 17, 17, 17, 15, 15, 15, 14],
  [32, 30, 30, 30, 30, 30, 30, 29, 28, 27, 24, 21, 20, 18, 18, 17, 17, 17, 17, 15, 15, 15],
  [30, 28, 28, 28, 28, 28, 28, 27, 26, 23, 20, 21, 19, 20, 18, 18, 17, 17, 17, 15, 15, 15],
  [28, 26, 26, 26, 26, 26, 26, 25, 22, 21, 20, 20, 19, 19, 18, 18, 18, 17, 17, 17, 15, 15],
  [26, 25, 25, 25, 25, 25, 24, 21, 21, 21, 21, 20, 20, 19, 19, 18, 18, 17, 17, 17, 15, 15],
  [24, 25, 25, 25, 25, 24, 22, 21, 21, 21, 21, 20, 20, 20, 19, 19, 18, 18, 17, 17, 17, 15],
  [24, 26, 26, 26, 25, 24, 22, 22, 21, 21, 21, 21, 20, 20, 19, 19, 18, 18, 18, 17, 17, 17],
];
function terrain(x: number, z: number) {
  const u = min(20.999, max(0, (x - 6) / 4)), v = min(TERRAIN.length - 1.001, max(0, (z + 330) / 4)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, g = TERRAIN;
  return -((g[j][i] * (1 - a) + g[j][i + 1] * a) * (1 - b) + (g[j + 1][i] * (1 - a) + g[j + 1][i + 1] * a) * b) / 100;
}
/** Metres from the avenue's footway (its edge runs through (44.3, -268.5)), positive on the court. */
export const avenue = (x: number, z: number) => -((x - 44.3) * .555 + (z + 268.5) * .832);
const FOOTWAY = .23, PROMENADE = -.19, SLOPE = 1 / 14, RIM = 41.5;
/** Metres from the promenade's landward edge. */
const promenade = (x: number, z: number) => (x - 3) * .592 + (z + 323.3) * .806;
/** The stall carts' drive (streetKit's automation-hub-spur): its own surface, 3.8 m wide down LANE, z -302..-282. */
const LANE: P2[] = [[71.7, -302], [71.3, -296], [71.2, -290], [72.1, -286], [74.2, -281]];
const laneAt = (z: number) => { const i = max(1, LANE.findIndex(p => p[1] > z)), [a, b] = z >= -281 ? [LANE[3], LANE[4]] : [LANE[i - 1], LANE[i]]; return a[0] + (b[0] - a[0]) * min(1, max(0, (z - a[1]) / (b[1] - a[1]))); };
const DRIVE: P2[] = [[-302, -.17], [-300, -.18], [-298, -.135], [-296, -.055], [-294, .015], [-292, .08], [-290, .13], [-288, .17], [-285, .22]];
const drive = (z: number) => { const i = max(1, min(DRIVE.length - 1, DRIVE.findIndex(p => p[0] > z) < 0 ? DRIVE.length - 1 : DRIVE.findIndex(p => p[0] > z))), [a, b] = [DRIVE[i - 1], DRIVE[i]]; return a[1] + (b[1] - a[1]) * min(1, max(0, (z - a[0]) / (b[0] - a[0]))); };
export function q09aGround(x: number, z: number) {
  const base = terrain(x, z), r = hypot(x - CX, z - CZ), taper = min(1, max(0, (RIM - r) / 2));
  const street = FOOTWAY - max(0, avenue(x, z)) * SLOPE, shore = PROMENADE - max(0, promenade(x, z)) * SLOPE;
  const dz = max(0, -302 - z), side = max(0, Math.abs(x - laneAt(z)) - 1.9), lane = drive(z) - .04 - hypot(dz, side) / 8;
  return max(base, base + (street - base) * taper, shore, lane);
}
/** The court's outline: avenue edge, lawns and promenade as they stand; the rest is the year's outer rim. */
const EAST = .118, WEST = 1.849, arc = (a0: number, a1: number, r = RIM) => Array.from({ length: 25 }, (_, i) => at(a0 + (a1 - a0) * i / 24, r));
export const Q09A_OUTLINE: P2[] = [
  ...arc(WEST, 2.46), [13.6, -281.6], [16.8, -288], [17.9, -294], [18.1, -302], [17.9, -310], [16.9, -319], [14.9, -325], [11.8, -329.6],
  [21.2, -336.5], [20.2, -334.6], [21.4, -331.2], [24, -328.1], [28.5, -327.2], [48, -329.7], [65, -328.4], [71.9, -325.5], [72.2, -329.6], ...arc(-.79, EAST),
];
/** 1 January at the avenue, the year running round by the west, the sea and the east. */
export const DAYS = 365, YEAR = .983, RING = 26.25, TODAY = 216; // 5 August
export const dayAngle = (day: number) => YEAR + (day + .5) / DAYS * PI * 2;
const MONTHS = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334, 365].map(d => YEAR + d / DAYS * PI * 2);
/** Stall places on the ring r 34.5: six up for the harvest fair, one that rises and sinks, two flush in the paving. */
const deg = PI / 180;
export const Q09A_STALLS = [-52, -44, -36, -28, -20, -12].map(a => a * deg), Q09A_RISING = 138 * deg, Q09A_FLUSH = [122, 130].map(a => a * deg), STALL_R = 34.6, STALL = [3.6, 2.6] as const;
/** The hall's four stair feet, and the ways to them. */
const WAYS: P2[][] = [[[65, -282.6], [65, -288.6]], [[20.8, -288.6], [21.6, -279.5], [30.5, -268.5], [33.6, -262.6]], [[20.8, -310.4], [19.6, -319], [17.4, -326], [15.9, -332.6]], [[65, -310.4], [66, -317], [70.4, -320.4]]];
export const Q09A_ROUTES: Route[] = [
  { path: [[65, -281], [66.5, -287], [69.5, -296], [70, -306], [67.4, -316.5], [60, -324]], count: 8 }, // avenue -> round the east tower -> the stalls
  { path: [[15.9, -333], [17.6, -326], [20.6, -319.5], [30, -324.4], [43, -327.2], [56, -325.2]], count: 8 }, // promenade -> along the summer days
  { path: [[33, -262.5], [30.5, -268.5], [22, -279], [19, -288], [18.8, -292]], count: 6 }, // avenue -> the west stair
];
const layer = (color: string, k: number, roughness = .8) => Object.assign(paint(color, roughness), { polygonOffset: true, polygonOffsetFactor: -2 * k, polygonOffsetUnits: -2 * k, depthWrite: false });
const court = paint('#b1aca1', .85), band = layer('#8d887e', 2), way = layer('#b5a893', 3), bed = layer('#bdb8ad', 4), stripe = layer('#8a857b', 3), soil = layer('#6b6a4c', 5), gap = layer('#5d5950', 5);
/** Month sectors, January first: a breath of the season in the stone. */
const months = ['#abacac', '#aaacae', '#b2aaa6', '#b6aaa7', '#adaea2', '#a7ada1', '#a6ada1', '#a8ad9f', '#b1ab9c', '#b4a898', '#b4a697', '#adaba8'].map(c => layer(c, 1));
const glow = (color: string, e: number) => Object.assign(new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: e, roughness: .5 }), { polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12, depthWrite: false });
const past = glow('#e6b45c', .35), today = glow('#ffd98a', 1.3), ahead = layer('#77736a', 6, .6), pulse = glow('#fff0c4', 1.1);
const timber = paint('#94765a', .85), post = paint('#e9e6dd', .5), slabSide = paint('#8f8a80', .85), under = new T.MeshStandardMaterial({ color: '#fff1d2', emissive: '#ffdf9e', emissiveIntensity: .45, roughness: .6 });
const goods = ['#c8553d', '#d98e32', '#8d9a4b', '#7a4a5e', '#e3c169'].map(c => paint(c, .8)), rugs = ['#b86b5a', '#6d8794', '#c9a45c'].map(c => paint(c, .95));
const rand = (k: number) => { const v = sin(k * 57.3 + 3.7) * 24634.634; return v - Math.floor(v); };

/** A stall: the paving slab it was, 2.5 m up on four posts, over a counter of the month's harvest. Local +z faces the hall. */
function stall(g: T.Object3D, k: number) {
  const [w, d] = STALL;
  box(g, [w, .12, d], [0, 2.56, 0], slabSide, 0); box(g, [w - .02, .02, d - .02], [0, 2.63, 0], court, 0); box(g, [w - .5, .03, d - .5], [0, 2.48, 0], under, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) box(g, [.09, 2.5, .09], [x * (w / 2 - .2), 1.25, z * (d / 2 - .2)], post, 0);
  box(g, [w - .6, .08, .8], [0, .92, .75], timber, .02); box(g, [w - .8, .86, .08], [0, .45, 1], timber, 0); box(g, [w - .6, .06, .4], [0, 1.2, -.95], timber, 0); box(g, [w - .6, 1.2, .05], [0, .6, -1.1], timber, 0);
  for (let i = 0; i < 4; i++) {
    const x = -1.05 + i * .7, m = goods[(i + k) % goods.length];
    box(g, [.58, .12, .6], [x, 1.02, .75], timber, 0);
    for (let j = 0; j < 6; j++) { const f = new T.Mesh(new T.IcosahedronGeometry(.1, 1), m); f.position.set(x - .18 + j % 3 * .18, 1.13, .62 + (j > 2 ? .24 : 0)); g.add(f); }
  }
}

/** The court for the placed `hall`, in the hall's own frame. */
export function q09aCourt(hall: T.Object3D) {
  const root = new T.Group(), kit = new T.Group(), y = q09aGround;
  root.name = 'q09a-court'; root.userData.laidOnGround = true;
  const lay = (poly: readonly P2[], m: T.Material, lift = .05, step = 2) => { const mesh = new T.Mesh(drapedPolygon(poly, y, lift, step), m); mesh.receiveShadow = true; kit.add(mesh); };
  const inside = (x: number, z: number) => { let hit = false; for (let i = 0, j = Q09A_OUTLINE.length - 1; i < Q09A_OUTLINE.length; j = i++) { const [ax, az] = Q09A_OUTLINE[i], [bx, bz] = Q09A_OUTLINE[j]; if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit; } return hit; };
  const onDrive = (x: number, z: number) => Math.abs(x - laneAt(z)) < 2.2 && z > -302.4;
  /** Ring pieces r0..r1 wherever the court is open. */
  const ring = (r0: number, r1: number, a0: number, a1: number, m: T.Material, lift: number) => {
    let from = NaN;
    for (let i = 0, n = Math.ceil((a1 - a0) * r1 / .4); i <= n; i++) {
      const a = a0 + (a1 - a0) * i / n, open = i < n && [r0, r1].every(r => { const p = at(a, r); return inside(...p) && !onDrive(...p); });
      if (open && Number.isNaN(from)) from = a;
      if (!open && !Number.isNaN(from)) { if ((a - from) * r1 > .5) lay(sector(CX, CZ, r0, r1, from, a), m, lift); from = NaN; }
    }
  };
  lay(Q09A_OUTLINE, court, .03);
  // The year: month sectors between the day ring and the rim, a bar on the first of each month, rings a week's walk apart.
  for (let m = 0; m < 12; m++) {
    for (let r = 27.1; r < 41; r += 3.5) ring(r, min(41.1, r + 3.5), MONTHS[m], MONTHS[m + 1], months[m], .04);
    for (let r = 27.1; r < 41; r += 1) { const [p, q] = [at(MONTHS[m], r), at(MONTHS[m], r + 1)]; if (inside(...p) && inside(...q) && inside(...at(MONTHS[m], 29.6)) && !onDrive(...p) && !onDrive(...q)) lay(ribbon([p, q], .28), band, .05); }
  }
  for (const r of [30.5, 34, 37.5, 41.2]) ring(r - .12, r + .12, YEAR, YEAR + PI * 2, band, .05);
  for (const w of WAYS) lay(ribbon(w, 3), way, .055, 1.5);
  // The day ring lies unbroken, over the lawn's edge on the west side too.
  for (let m = 0; m < 12; m++) lay(sector(CX, CZ, 25.65, 26.85, MONTHS[m], MONTHS[m + 1]), bed, .06);
  for (let d = 0; d < DAYS; d++) { const a = dayAngle(d), h = .15 / RING, long = MONTHS.some(q => Math.abs(q - a) < .6 / DAYS * PI * 2) ? .5 : .36; if (d !== TODAY) lay(sector(CX, CZ, RING - long, RING + long, a - h, a + h), d < TODAY ? past : ahead, .07, 4); }
  { const [x, z] = at(dayAngle(TODAY), RING); lay(sector(x, z, 0, .62, 0, PI * 2, .2), today, .075, 2); }
  // The crossing on the avenue, in line with the east stair: dark stripes, as the avenue itself is pale ceramic.
  for (let t = 8.6; t < 17; t += 1.05) { const p = (s: number, u: number): P2 => [65 + .555 * s + .832 * u, -282.6 + .832 * s - .555 * u]; kit.add(new T.Mesh(drapedPolygon([p(t, -2), p(t + .55, -2), p(t + .55, 2), p(t, 2)], () => FOOTWAY + .04, 0, 5), stripe)); }
  // Stalls: up, rising, and flush (a fine joint and four post caps show where the next ones sleep).
  const place = (g: T.Object3D, a: number) => { const [x, z] = at(a, STALL_R); g.position.set(x, y(x, z) + .05, z); g.rotation.y = -a - PI / 2; return g; };
  const people: Person[] = [], slot = (a: number) => {
    const [x, z] = at(a, STALL_R), c = (u: number, v: number): P2 => [x - sin(a) * u + cos(a) * v, z + cos(a) * u + sin(a) * v], [w, d] = [STALL[0] / 2, STALL[1] / 2];
    for (const [p, q] of [[c(-w, -d), c(w, -d)], [c(w, -d), c(w, d)], [c(w, d), c(-w, d)], [c(-w, d), c(-w, -d)]]) lay(ribbon([p, q], .07), gap, .06);
    for (const u of [-1, 1]) for (const v of [-1, 1]) { const [px, pz] = c(u * (w - .2), v * (d - .2)); lay(sector(px, pz, 0, .1, 0, PI * 2, .1), gap, .06, 1); }
  };
  Q09A_STALLS.forEach((a, k) => {
    const g = place(new T.Group(), a); kit.add(g); stall(g, k); slot(a);
    const stand = (r: number, off: number, yaw: number) => { const [x, z] = at(a + off / r, r); people.push({ x, y: y(x, z) + .05, z, yaw, walk: false }); };
    const out = PI / 2 - a; // yaw facing away from the hall
    stand(STALL_R + .2, (rand(k) - .5) * 1.2, out + PI); stand(32.4, -.7 + rand(k + 9) * .5, out); if (k % 3 !== 1) stand(32.2, .6 + rand(k + 4) * .5, out + .4);
  });
  [...Q09A_FLUSH, Q09A_RISING].forEach(slot);
  // The picnic lawn: timber seats on the year's own rings, looking out to the sea.
  const seated: [number, number, number, number][] = [];
  for (const [r, a0, a1] of [[32.6, -23, 22], [36.6, -31, 36], [40.6, -26, 32]] as const) for (const [b0, b1] of [[a0, -10], [-6, 8], [12, a1]]) {
    const p0 = b0 * deg - PI / 2, p1 = b1 * deg - PI / 2, n = Math.round((p1 - p0) * r / 1.5);
    for (let i = 0; i < n; i++) {
      const a = p0 + (p1 - p0) * (i + .5) / n, [x, z] = at(a, r), g = new T.Group(), len = (p1 - p0) * r / n; g.position.set(x, -.35, z); g.rotation.y = -a - PI / 2; kit.add(g);
      box(g, [len + .02, .4, .34], [0, .18, 0], slabSide, 0); box(g, [len - .02, .07, .5], [0, .41, 0], timber, .01);
      if (rand(i * 3 + r * 7 + b0) < .42) seated.push([x, .1, z, PI / 2 - a]);
    }
  }
  [[33.5, -333.2], [45.5, -338.6], [58.5, -331.2]].forEach(([x, z], i) => {
    const g = new T.Group(); g.position.set(x, -.31, z); g.rotation.y = i * 1.1; kit.add(g); box(g, [2.2, .03, 1.7], [0, 0, 0], rugs[i % 3], 0); box(g, [.42, .24, .3], [.7, .13, .5], timber, .02);
    for (const u of [-1.5, 1.6]) people.push({ x: x + u, y: -.35, z: z + .2 * u, yaw: -u, walk: false });
  });
  // The seasons' trees at their months.
  const trees: Tree[] = [
    ...([[13.6, -291.8], [12.4, -286.4], [10, -281], [12.6, -295]] as const).map(([x, z], i): Tree => ({ x, y: -.35, z, h: 6 + i % 2 * .7, crown: 2.3, form: 'round', tint: [.955, .52, .8] })),
    ...[-47, -37.5, -28, -18.5].map((a, i): Tree => { const [x, z] = at(a * deg, 39.2); lay(sector(x, z, 0, .9, 0, PI * 2, .5), soil, .06, 1); return { x, y: y(x, z), z, h: 6.4 + i % 2 * .8, crown: 2.1, form: 'round', tint: i % 2 ? [.03, .68, .42] : [.075, .74, .47] }; }),
  ];
  for (const a of [112, 134, 152, 200, -62, -8]) { const [x, z] = at(a * deg, 40.2); if (inside(x, z)) kit.add(placeObject('slim-lamp', x, y(x, z) + .04, z, 0, 0, { label: '' })); }
  // Finding your own day: people on and beside the stones.
  for (const [d, r, turn] of [[208, 27.6, PI], [212, 27.9, PI + .5], [95, 27.7, PI], [99, 24.9, 0], [170, 27.5, PI - .4], [266, 27.8, PI], [269, 28.1, PI + .6], [20, 28.2, PI], [342, 27.6, PI]]) { const a = dayAngle(d), [x, z] = at(a, r); people.push({ x, y: y(x, z) + .05, z, yaw: PI / 2 - a + turn, walk: false }); }
  const layers = [court, ...months, band, way, bed, stripe, soil, gap, ahead, past, today] as T.Material[];
  for (const mesh of bake(kit)) { const k = layers.indexOf(mesh.material as T.Material); if (k >= 0 && mesh.material !== court) { mesh.castShadow = false; mesh.renderOrder = k / 100; } root.add(mesh); }
  plantTrees(root, trees); placePeople(root, people);
  const sitters = pedestrians(root, seated.length, 'q09a-seated-people'), pose = new T.Object3D();
  seated.forEach(([x, sy, z, yaw], i) => { pose.position.set(x, sy - .58 * 1.05, z); pose.rotation.set(0, yaw, 0); pose.scale.setScalar(1.05); sitters.set(i, pose); sitters.gait(i, 0, 0, 1); sitters.social(i, sin(i * 1.9) * .6, 0); });
  sitters.flush();
  addRotationMotion(root, routeWalkers(root, Q09A_ROUTES, (x, z) => y(x, z) + .05, 'q09a-walkers'));
  yearMotion(root, place);
  hall.updateWorldMatrix(true, false);
  root.applyMatrix4(hall.matrixWorld.clone().invert());
  return root;
}

/** The year at work on the city clock: a light runs from 1 January to today every 14 s, and one stall rises for its day and lies down again (48 s). */
function yearMotion(root: T.Object3D, place: (g: T.Object3D, a: number) => T.Object3D) {
  const TAIL = 14, light = new T.InstancedMesh(new T.BoxGeometry(.3, .02, .8), pulse, TAIL), d = new T.Object3D();
  light.name = 'q09a-year-light'; light.frustumCulled = false; root.add(light);
  const riser = place(new T.Group(), Q09A_RISING), body = new T.Group(); stall(body, 3); riser.name = 'q09a-rising-stall'; riser.add(...bake(body)); root.add(riser);
  const floor = riser.position.y, smooth = T.MathUtils.smootherstep;
  const motion = (now: number) => {
    const head = T.MathUtils.euclideanModulo(now, 14) / 11 * TODAY;
    for (let i = 0; i < TAIL; i++) {
      const day = Math.floor(head) - i, on = day >= 0 && day < TODAY, a = dayAngle(day), [x, z] = at(a, RING);
      d.position.set(x, q09aGround(x, z) + .075, z); d.rotation.set(0, -a - PI / 2, 0); d.scale.setScalar(on ? 1 - i / TAIL * .5 : 0); d.updateMatrix(); light.setMatrixAt(i, d.matrix);
    }
    light.instanceMatrix.needsUpdate = true;
    const t = T.MathUtils.euclideanModulo(now + 10, 48), up = smooth(t, 2, 9) * (1 - smooth(t, 36, 43));
    riser.position.y = floor - 2.635 * (1 - up);
  };
  motion(20); addRotationMotion(root, motion);
}
