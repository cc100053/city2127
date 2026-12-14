// Q09-A calendar hall's year court (surroundings-27, 2026-12-08; target and prompt: artifacts/surroundings-27). The hall stood on bare grey
// paving 0.43 m below the avenue's footway, with no way in. The court now rises to the avenue along its whole front, meets the seaside
// promenade at the same easy slope and keeps the lawns, the shed and the garden wall as its edges.
// The one future idea is time: the ground is the year. 365 day stones ring the hall, 1 January at the avenue; the days gone by glow, today's
// stone is bright, and twelve month sectors run out from the ring. The seasons stand where their months fall: cherries in April, the
// picnic lawn in August, the harvest stalls and red maples in September and October. A stall is a piece of the paving itself: on its day the
// slab rises on four posts and becomes the roof, afterwards it is ground again.
// World metres (three.js x, z), then set into the hall's frame, so the court hangs under the hall and shows and fades with it.
import * as T from 'three';
import { bake, box, paint, trim } from './cityRig.ts';
import { depthIn, drapedPolygon, offsetPath, ribbon, sector, type Height, type P2 } from './drapedGround.ts';
import { placeObject, placePeople, plantTrees, type Person, type Tree } from './lotSurroundings.ts';
import { pedestrians } from './mobility.ts';
import { addRotationMotion } from './rotationMotion.ts';
import { routeWalkers, type Route } from './routeWalkers.ts';
import { cityLawn } from './siteSurrounds.ts';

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
export const FOOTWAY = .23, SLOPE = 1 / 14;
const PROMENADE = -.19, RIM = 41.5;
/** Metres from the promenade's landward edge. */
export const promenade = (x: number, z: number) => (x - 3) * .592 + (z + 323.3) * .806;
/** The stall carts' drive (streetKit's automation-hub-spur): its own surface, 3.8 m wide down LANE, z -302..-282. */
const LANE: P2[] = [[71.7, -302], [71.3, -296], [71.2, -290], [72.1, -286], [74.2, -281]];
export const laneAt = (z: number) => { const i = max(1, LANE.findIndex(p => p[1] > z)), [a, b] = z >= -281 ? [LANE[3], LANE[4]] : [LANE[i - 1], LANE[i]]; return a[0] + (b[0] - a[0]) * min(1, max(0, (z - a[1]) / (b[1] - a[1]))); };
const DRIVE: P2[] = [[-302, -.17], [-300, -.18], [-298, -.135], [-296, -.055], [-294, .015], [-292, .08], [-290, .13], [-288, .17], [-285, .22]];
export const drive = (z: number) => { const i = max(1, min(DRIVE.length - 1, DRIVE.findIndex(p => p[0] > z) < 0 ? DRIVE.length - 1 : DRIVE.findIndex(p => p[0] > z))), [a, b] = [DRIVE[i - 1], DRIVE[i]]; return a[1] + (b[1] - a[1]) * min(1, max(0, (z - a[0]) / (b[0] - a[0]))); };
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
/** Stall places on the ring r 34.5: six up for the harvest fair, one that rises and sinks, one flush in the paving. */
const deg = PI / 180;
export const Q09A_STALLS = [-52, -44, -36, -28, -20, -12].map(a => a * deg), Q09A_RISING = 138 * deg, Q09A_FLUSH = [130 * deg], STALL_R = 34.6, STALL = [3.6, 2.6] as const;
/** The ways to the hall's four stair feet, x, z and width: they open out towards the avenue and the promenade and run past the court's edge,
 *  which cuts them off flush. */
const WAYS: (readonly [number, number, number])[][] = [
  [[65, -279, 6.4], [65, -284, 5.4], [64.6, -289, 4.8], [64, -294.5, 4]], [[22, -294.5, 4], [21.4, -288.6, 4.8], [22.2, -279.5, 5], [29.6, -269.5, 5.2], [34, -260.4, 6.4]],
  [[22, -305.5, 4], [21, -311, 4.8], [19.8, -318.6, 5.2], [17.4, -326, 5.6], [14.4, -332, 6.4], [12.8, -335, 6.8]], [[64, -305.5, 3], [65, -310.4, 3], [66, -317, 3], [70.4, -320.4, 3]],
];
/** Outline of a way, its bends eased: one side out, the other back. */
const wayOutline = (way: readonly (readonly [number, number, number])[]) => {
  const line = new T.CatmullRomCurve3(way.map(([x, z, w]) => new T.Vector3(x, w, z)), false, 'centripetal').getPoints(24), path = line.map((p): P2 => [p.x, p.z]);
  const side = (s: number, inset = 0) => line.map((p, i) => offsetPath(path, s * (p.y / 2 - inset))[i]);
  return { outline: [...side(1), ...side(-1).reverse()], edges: [side(1, .1), side(-1, .1)] };
};
/** Banner posts beside the two avenue streets, the year's colours in order. */
export const Q09A_BANNERS: P2[] = [[37, -265.4], [29.4, -263.6], [33.4, -270.6], [25.6, -268.4], [26.6, -279.4], [17.8, -277.6], [61.6, -282.2], [61.6, -286.6]];
export const Q09A_ROUTES: Route[] = [
  { path: [[65, -281], [66.5, -287], [69.5, -296], [70, -306], [67.4, -316.5], [60, -324]], count: 8 }, // avenue -> round the east tower -> the stalls
  { path: [[15.9, -333], [17.6, -326], [20.6, -319.5], [30, -324.4], [43, -327.2], [56, -325.2]], count: 8 }, // promenade -> along the summer days
  { path: [[33, -262.5], [30.5, -268.5], [22, -279], [19, -288], [18.8, -292]], count: 6 }, // avenue -> the west stair
];
const layer = (color: string, k: number, roughness = .8) => Object.assign(paint(color, roughness), { polygonOffset: true, polygonOffsetFactor: -2 * k, polygonOffsetUnits: -2 * k, depthWrite: false });
const court = paint('#b1aca1', .85), band = layer('#77726a', 3), way = layer('#c0b29f', 2), course = layer('#a99c8a', 3), wayEdge = layer('#c8bcaa', 4), bed = layer('#bdb8ad', 4), stripe = layer('#8a857b', 3), soil = layer('#6b6a4c', 5), gap = layer('#5d5950', 5);
/** Month sectors, January first: a breath of the season in the stone. */
const months = ['#a3a9ad', '#bcc0c4', '#b5a19d', '#cdb2b0', '#a9ae98', '#bcc7b0', '#9dac98', '#bac6ab', '#b3a78b', '#cdb698', '#b59c86', '#c0bbb6'].map(c => layer(c, 1));
const glow = (color: string, e: number) => Object.assign(new T.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: e, roughness: .5 }), { polygonOffset: true, polygonOffsetFactor: -12, polygonOffsetUnits: -12, depthWrite: false });
const past = glow('#e6b45c', .35), today = glow('#ffd98a', 1.3), ahead = layer('#5f5b53', 6, .6), pulse = glow('#fff0c4', 1.1);
const coping = paint('#d3ccbd', .85), timber = paint('#94765a', .85), post = paint('#e9e6dd', .5), slabSide = paint('#8f8a80', .85), under = new T.MeshStandardMaterial({ color: '#fff1d2', emissive: '#ffdf9e', emissiveIntensity: .45, roughness: .6 });
const goods = ['#c8553d', '#d98e32', '#8d9a4b', '#7a4a5e', '#e3c169'].map(c => paint(c, .8)), rugs = ['#b86b5a', '#6d8794', '#c9a45c'].map(c => paint(c, .95));
const flags = ['#7fa3c4', '#e39bb0', '#8fb36a', '#4f9d8c', '#e0b04a', '#d27a3c', '#b5533c', '#8a7fb0'].map(c => paint(c, .9));
const rand = (k: number) => { const v = sin(k * 57.3 + 3.7) * 24634.634; return v - Math.floor(v); };

/** The picnic lawn (just inside its white kerb) and its terraces: the turf rises 0.9 m behind the court's edge and steps down to the sea on the
 *  year's own rings. It eases to the lawn's level within 3 m of the kerb. */
const LAWN: P2[] = [[24.5, -329.4], [28.6, -328.3], [48, -330.8], [64.8, -329.5], [70.4, -327.4], [70.6, -341.8], [62, -343.4], [56, -348.4], [45, -349], [38, -344], [31, -343.4], [26.6, -339], [23, -337.6], [22, -333]];
const TERRACES = [33.4, 37, 40.6] as const, TURF = -.33;
const lawnDepth = (x: number, z: number) => depthIn(LAWN, x, z);
/** Height of terrace `k` (0 the top one, 3 the lawn itself) over the lawn. */
const turf = (k: number, x: number, z: number) => min(.9 - .3 * k, lawnDepth(x, z) / 3);
export const q09aLawn = (x: number, z: number) => { const r = hypot(x - CX, z - CZ), k = TERRACES.findIndex(t => r < t); return TURF + max(0, turf(k < 0 ? 3 : k, x, z)); };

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
  const lay = (poly: readonly P2[], m: T.Material, lift = .05, step = 2, keep?: Height) => { const mesh = new T.Mesh(drapedPolygon(poly, y, lift, step, keep), m); mesh.receiveShadow = true; kit.add(mesh); };
  const edge: Height = (x, z) => depthIn(Q09A_OUTLINE, x, z), inside = (x: number, z: number) => edge(x, z) > 0;
  /** The open court `margin` m inside its edge, clear of the stall carts' drive. */
  const open = (margin: number): Height => (x, z) => min(edge(x, z) - margin, max(Math.abs(x - laneAt(z)) - 2.2, -302.4 - z));
  lay(Q09A_OUTLINE, court, .03);
  // The year: month sectors between the day ring and the rim, a bar on the first of each month, rings a week's walk apart, all cut to the
  // court's edge with a stone margin. The months run on inside the day ring as one dial, open only at the hall's two ends.
  const END = Math.asin(13.4 / 19), dial: Height = (x, z) => Math.abs(z - CZ) - sin(END) * hypot(x - CX, z - CZ), lines = open(.02), rim = open(.4);
  // Plain stone in the last metre between the sea way and the west lawn, where the months would leave a splinter.
  const field: Height = (x, z) => min(rim(x, z), max(x - 18.7 - (z + 311) * .18, -318.6 - z, z + 304));
  for (let m = 0; m < 12; m++) {
    const [a0, a1] = [MONTHS[m], MONTHS[m + 1]];
    // February's corner beyond the avenue way takes March's stone: cut off by the way, it read as a pasted slab (review 2026-12-08).
    if (m === 1) for (const s of [1, -1]) lay(sector(CX, CZ, 27.1, 41.1, a0, a1), months[s > 0 ? 1 : 2], .04, 1, (x, z) => min(field(x, z), s * ((x - 29.6) * .9 - (z + 269.5) * .436)));
    else lay(sector(CX, CZ, 27.1, 41.1, a0, a1), months[m], .04, 1, field);
    lay(ribbon([at(a0, 27.1), at(a0, 41.1)], .5), band, .05, 1, field);
    for (const r of [30.5, 34, 37.5, 41.2]) lay(sector(CX, CZ, r - .22, r + .22, a0, a1), band, .05, 1, r > 41 ? lines : field);
    lay(sector(CX, CZ, 19.2, 25.65, a0, a1), months[m], .04, 1, dial); lay(ribbon([at(a0, 19.2), at(a0, 25.65)], .44), band, .05, 1, dial);
    for (const r of [19.2, 22.4]) lay(sector(CX, CZ, r - .16, r + .16, a0, a1), band, .05, 1, dial);
  }
  for (const a of [END, PI - END, PI + END, -END]) lay(ribbon([at(a, 19.04), at(a, 25.65)], .32), band, .05);
  // The ways to the stairs and round the stalls (rex 2026-12-08: a plain brown strip looked laid on top): the court's own stone a shade
  // warmer, in courses on the year's rings. The rings and month bars run on through them, and a fine pale line marks each side.
  const courses = (poly: readonly P2[]) => {
    const keep: Height = (x, z) => min(depthIn(poly, x, z), lines(x, z)), from = Math.atan2(poly[0][1] - CZ, poly[0][0] - CX);
    const turns = poly.map(([x, z]) => Math.atan2(sin(Math.atan2(z - CZ, x - CX) - from), cos(Math.atan2(z - CZ, x - CX) - from))), reach = poly.map(([x, z]) => hypot(x - CX, z - CZ));
    lay(poly, way, .045, 1, lines);
    for (let r = 20; r < max(...reach); r += .875) if (r > min(...reach) - 1) lay(sector(CX, CZ, r - .04, r + .04, from + min(...turns), from + max(...turns)), course, .05, 1, keep);
  };
  courses(sector(CX, CZ, 27.2, 30.2, -55 * deg, -1 * deg));
  WAYS.forEach((w, k) => {
    const { outline, edges } = wayOutline(w); courses(outline);
    if (k < 3) for (const e of edges) lay(ribbon(e, .16), wayEdge, .06, 1, lines);
  });
  Q09A_BANNERS.forEach(([x, z], k) => {
    const g = new T.Group(); g.position.set(x, y(x, z) + .03, z); g.rotation.y = .59; kit.add(g);
    box(g, [.12, 5.6, .12], [0, 2.8, 0], trim, 0); box(g, [.9, .07, .07], [.45, 5.4, 0], trim, 0); box(g, [.74, 3, .03], [.5, 3.85, 0], flags[k % flags.length], 0);
  });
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
  const A0 = -PI / 2 - 45 * deg, A1 = -PI / 2 + 50 * deg;
  [28, ...TERRACES].slice(0, 3).forEach((r, k) => {
    const g = new T.Mesh(drapedPolygon(sector(CX, CZ, r, TERRACES[k], A0, A1), (x, z) => TURF + max(-.12, turf(k, x, z)), 0, 1), cityLawn); g.receiveShadow = true; root.add(g);
  });
  TERRACES.forEach((r, k) => {
    const n = Math.round((A1 - A0) * r / 1.2), len = (A1 - A0) * r / n;
    for (let i = 0; i < n; i++) {
      const a = A0 + (A1 - A0) * (i + .5) / n, [x, z] = at(a, r), up = turf(k, x, z);
      if (up < .12) continue;
      const g = new T.Group(), top = up + .08; g.position.set(x, TURF, z); g.rotation.y = -a - PI / 2; kit.add(g);
      box(g, [len + .04, top + .1, .5], [0, top / 2 - .05, 0], coping, 0);
      if (up - max(0, turf(k + 1, x, z)) > .24 && rand(i * 3 + r * 7) < .3) seated.push([x, TURF + top, z, PI / 2 - a]);
    }
  });
  [[33.5, -335.4], [47, -344.6], [56.5, -335.6]].forEach(([x, z], i) => {
    const g = new T.Group(); g.position.set(x, q09aLawn(x, z) + .03, z); g.rotation.y = i * 1.1; kit.add(g); box(g, [2.2, .03, 1.7], [0, 0, 0], rugs[i % 3], 0); box(g, [.42, .24, .3], [.7, .13, .5], timber, .02);
    for (const u of [-1.5, 1.6]) people.push({ x: x + u, y: q09aLawn(x + u, z + .2 * u), z: z + .2 * u, yaw: -u, walk: false });
  });
  // The seasons' trees at their months.
  const trees: Tree[] = [
    ...([[13.6, -291.8], [12.4, -286.4], [10, -281], [12.6, -295]] as const).map(([x, z], i): Tree => ({ x, y: -.35, z, h: 6 + i % 2 * .7, crown: 2.3, form: 'round', tint: [.955, .52, .8] })),
    ...[-47, -37.5, -28, -18.5].map((a, i): Tree => { const [x, z] = at(a * deg, 39.2); lay(sector(x, z, 0, .9, 0, PI * 2, .5), soil, .06, 1); return { x, y: y(x, z), z, h: 6.4 + i % 2 * .8, crown: 2.1, form: 'round', tint: i % 2 ? [.03, .68, .42] : [.075, .74, .47] }; }),
  ];
  for (const a of [112, 134, 152, 200, -62, -8]) { const [x, z] = at(a * deg, 40.2); if (inside(x, z)) kit.add(placeObject('slim-lamp', x, y(x, z) + .04, z, 0, 0, { label: '' })); }
  // Finding your own day: people on and beside the stones.
  for (const [d, r, turn] of [[208, 27.6, PI], [212, 27.9, PI + .5], [95, 27.7, PI], [99, 24.9, 0], [170, 27.5, PI - .4], [266, 27.8, PI], [269, 28.1, PI + .6], [20, 28.2, PI], [342, 27.6, PI]]) { const a = dayAngle(d), [x, z] = at(a, r); people.push({ x, y: y(x, z) + .05, z, yaw: PI / 2 - a + turn, walk: false }); }
  const layers = [court, ...months, way, course, band, wayEdge, bed, stripe, soil, gap, ahead, past, today] as T.Material[];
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
