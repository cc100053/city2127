// Road audit 2, group F (rex 2026-12-10, target ~/city2127-evidence/road-audit2/gen/F-2.jpg, the streets-kept version of F-1): the
// backdrop blocks round the vacant Q02-C lot on the east shore, the hero's left half, were pod-park canopies, depot sheds, bare paving
// and flat lawn squares. Each block in EAST_BAY_PARK_CELLS (groundMask.ts) is laid as the target draws it, block by block between the
// kept streets: a fan parterre by the deck's lift plaza, a narrow stream, a round lake with a wooded island and footbridge, a
// sinuous pond with a footbridge, terraced lawns, a round rose garden, organic lawns raised in white kerbs (src/parkKit.ts), dense
// groves, a terraced lawn under the arch and a café pavilion; skyway piers standing in a block get a planted collar. Blocks on the
// vacant lot go into the lot's VACANT_FILL group, so they fade with it when the fusion plant is shown (src/lotRuntime.ts); trees and flowers are instanced inside each group for the same reason.
// Plan and rectified comparison: ~/city2127-evidence/road-audit2/plan/.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './cityRig.ts';
import { EAST_BAY_PARK_CELLS } from './groundMask.ts';
import { LOTS, seaward, URBAN_FILL } from './layout.ts';
import { placeObject, plantTrees, type Tree } from './lotSurroundings.ts';
import { inMega } from './megaFootprints.ts';
import { benchRing, BED_HEIGHT, fountain, parkMesh, parkRim, parkWater, raisedBeds, slab, type Ring } from './parkKit.ts';
import { skywayPiers } from './skyways.ts';
import { fillWorld, VACANT_LOT } from './urbanFill.ts';

const [UX, UZ] = URBAN_FILL.axis, [BU, BV] = URBAN_FILL.backdrop.pitch, STREET = URBAN_FILL.backdrop.street;
const HA = (BU - STREET) / 2, HB = (BV - STREET) / 2;
/** Border walk inside each block, metres in from its kerb. */
const EDGE = 3;
const paving = paint('#ece4d3', .85);
/** Skyway pier feet (world x, z). */
const PIERS = skywayPiers();
const FLOWERS = ['#e7a9bf', '#ecd27a', '#b9a6dc', '#e99a7f', '#f4f1ea'].map(c => paint(c, .9));

/** Whether the backdrop cell (i, j) is one of the east bay park blocks. */
export const eastBayCell = (i: number, j: number) => EAST_BAY_PARK_CELLS.some(([a, b]) => a === i && b === j);
/** True within `margin` m of an east bay park block (backdrop groves and the surveyed canopy keep off). */
export const inEastBayPark = (x: number, z: number, margin = 0) => {
  const [OX, OZ] = URBAN_FILL.origin, a = (x - OX) * UX + (z - OZ) * UZ, b = -(x - OX) * UZ + (z - OZ) * UX;
  return EAST_BAY_PARK_CELLS.some(([i, j]) => Math.abs(a - (i + .5) * BU) < HA + margin && Math.abs(b - (j + .5) * BV) < HB + margin);
};

// ---- plan shapes, block-local (u along URBAN_FILL.axis, v across it; +v inland, away from the shore) ----------------------------
type P = [number, number];
const rand = (k: number) => { const v = Math.sin(k * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
/** Sutherland–Hodgman clip of a ring to the box u0…u1, v0…v1. */
function clipBox(ring: readonly P[], u0: number, u1: number, v0: number, v1: number): P[] {
  let out: P[] = ring.map(p => [p[0], p[1]]);
  for (const k of [(p: P) => u1 - p[0], (p: P) => p[0] - u0, (p: P) => v1 - p[1], (p: P) => p[1] - v0]) {
    const src = out; out = [];
    src.forEach((p, n) => { const q = src[(n + 1) % src.length], kp = k(p), kq = k(q);
      if (kp >= 0) out.push(p);
      if ((kp >= 0) !== (kq >= 0)) { const t = kp / (kp - kq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
    if (out.length < 3) return [];
  }
  return out;
}
/** Clip to the block inside its border walk (or to |u| <= hu, |v| <= hv). */
const clipRect = (ring: readonly P[], hu = HA - EDGE, hv = HB - EDGE) => clipBox(ring, -hu, hu, -hv, hv);
/** Annular sector round (cu, cv) between radii r0, r1 and angles t0, t1 (radians in the u, v plane). */
function sector(cu: number, cv: number, r0: number, r1: number, t0: number, t1: number): P[] {
  const n = Math.max(4, Math.ceil((t1 - t0) * r1 / 2)), ring: P[] = [];
  for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n; ring.push([cu + Math.cos(t) * r1, cv + Math.sin(t) * r1]); }
  for (let k = n; k >= 0; k--) { const t = t0 + (t1 - t0) * k / n; ring.push([cu + Math.cos(t) * r0, cv + Math.sin(t) * r0]); }
  return ring;
}
/** An organic lawn: an ellipse whose radius swells and dips with two low harmonics. */
function blob(cu: number, cv: number, ru: number, rv: number, seed: number, wobble = .14): P[] {
  const ring: P[] = [], p1 = rand(seed) * 6.28, p2 = rand(seed + 1) * 6.28;
  for (let k = 0; k < 36; k++) { const t = k / 36 * Math.PI * 2, s = 1 + wobble * Math.sin(2 * t + p1) + wobble * .6 * Math.sin(3 * t + p2);
    ring.push([cu + Math.cos(t) * ru * s, cv + Math.sin(t) * rv * s]); }
  return ring;
}
/** Smooth centreline through `pts` (Catmull-Rom), `n` samples. */
function spline(pts: readonly P[], n: number): P[] {
  const curve = new T.CatmullRomCurve3(pts.map(([u, v]) => new T.Vector3(u, 0, v)));
  return curve.getSpacedPoints(n).map(p => [p.x, p.z]);
}
/** The band either side of a centreline: `w(t)` half width at t in 0…1. Returns [left edge, right edge] polylines. */
function offsets(line: readonly P[], w: (t: number) => number): [P[], P[]] {
  const l: P[] = [], r: P[] = [];
  line.forEach((p, k) => { const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)], du = b[0] - a[0], dv = b[1] - a[1], len = Math.hypot(du, dv) || 1;
    const nu = -dv / len, nv = du / len, h = w(k / (line.length - 1)); l.push([p[0] + nu * h, p[1] + nv * h]); r.push([p[0] - nu * h, p[1] - nv * h]); });
  return [l, r];
}
/** A pond outline round a centreline, round-ended. */
function pond(line: readonly P[], w: (t: number) => number): P[] { const [l, r] = offsets(line, w); return [...l, ...r.reverse()]; }

type Block = { beds: P[][]; terraces?: P[][]; ponds?: P[][]; fountains?: [number, number, number, boolean][]; trees: [number, number, number?][]; flowers?: P[][];
  benches?: [number, number, number, number][]; objects?: [string, number, number, number][]; /** Footbridge: centre u, v, deck width, length and yaw (0: the length runs along v). */ bridge?: [number, number, number, number, number] };

/** Trees scattered through a bed, about `gap` m apart, kept `rim` m inside its outline. */
function grove(ring: readonly P[], gap: number, seed: number, rim = 2): [number, number][] {
  const out: [number, number][] = [], us = ring.map(p => p[0]), vs = ring.map(p => p[1]);
  const inside = (u: number, v: number) => { let c = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ui, vi] = ring[i], [uj, vj] = ring[j];
    if ((vi > v) !== (vj > v) && u < (uj - ui) * (v - vi) / (vj - vi) + ui) c = !c; } return c; };
  const clear = (u: number, v: number) => [[rim, 0], [-rim, 0], [0, rim], [0, -rim]].every(([du, dv]) => inside(u + du, v + dv));
  for (let u = Math.min(...us); u <= Math.max(...us); u += gap) for (let v = Math.min(...vs); v <= Math.max(...vs); v += gap * .87) {
    const k = seed + u * 7.1 + v * 3.3, pu = u + (rand(k) - .5) * gap * .8 + (Math.round(v / gap) % 2) * gap / 2, pv = v + (rand(k + 1) - .5) * gap * .6;
    if (clear(pu, pv)) out.push([pu, pv]);
  }
  return out;
}

const D = Math.PI / 180;
/** Lawns filling a block between gently curving walks (`gap` m wide): `us` and `vs` are the walks' mean positions inside the block
 * (u = const and v = const lines), each bowed by a low sine; the block's border walk bounds the outer beds. */
function curvyBeds(us: readonly number[], vs: readonly number[], seed: number, gap = 2.2, box: [number, number, number, number] = [-(HA - EDGE), HA - EDGE, -(HB - EDGE), HB - EDGE]): P[][] {
  const [u0, u1, v0, v1] = box, U = [u0, ...us, u1], Vs = [v0, ...vs, v1];
  const fu = (k: number, v: number) => k === 0 || k === U.length - 1 ? U[k] : U[k] + 2.6 * Math.sin(v * .13 + seed + k * 1.7);
  const gv = (m: number, u: number) => m === 0 || m === Vs.length - 1 ? Vs[m] : Vs[m] + 2.2 * Math.sin(u * .11 + seed * 1.3 + m * 2.1);
  const inner = (k: number, last: number) => k === 0 ? 0 : k === last ? 0 : 1, out: P[][] = [];
  for (let k = 0; k < U.length - 1; k++) for (let m = 0; m < Vs.length - 1; m++) {
    const gl = inner(k, U.length - 1) * gap / 2, gr = inner(k + 1, U.length - 1) * gap / 2, gb = inner(m, Vs.length - 1) * gap / 2, gt = inner(m + 1, Vs.length - 1) * gap / 2;
    const ring: P[] = [], n = 10, va = (s: number, uu: number) => gv(m, uu) + gb + (gv(m + 1, uu) - gt - gv(m, uu) - gb) * s;
    for (let q = 0; q <= n; q++) { const v = va(q / n, U[k]); ring.push([fu(k, v) + gl, v]); }
    for (let q = 1; q <= n; q++) { const ua = fu(k, Vs[m + 1]) + gl, ub = fu(k + 1, Vs[m + 1]) - gr, u = ua + (ub - ua) * q / n; ring.push([u, gv(m + 1, u) - gt]); }
    for (let q = n - 1; q >= 0; q--) { const v = va(q / n, U[k + 1]); ring.push([fu(k + 1, v) - gr, v]); }
    for (let q = n - 1; q >= 1; q--) { const ua = fu(k, Vs[m]) + gl, ub = fu(k + 1, Vs[m]) - gr, u = ua + (ub - ua) * q / n; ring.push([u, gv(m, u) + gb]); }
    out.push(rounded(ring, 1.6));
  }
  return out;
}
/** Corners eased: each vertex pulled towards the mean of its neighbours `r` times (a cheap Chaikin-like soften). */
function rounded(ring: P[], passes: number): P[] {
  let r = ring;
  for (let n = 0; n < passes; n++) r = r.flatMap((p, k) => { const q = r[(k + 1) % r.length]; return [[p[0] * .75 + q[0] * .25, p[1] * .75 + q[1] * .25], [p[0] * .25 + q[0] * .75, p[1] * .25 + q[1] * .75]] as P[]; });
  return r;
}
/** A pond block: the water along `line`, lawns north and south of it, the north lawn cut by a walk at u = `cut`. */
function pondBlock(i: number, line: P[], w: (t: number) => number, cut: number, seed: number, bridge = false): Block {
  const H = HA - EDGE, V = HB - EDGE, end = (t: number) => Math.sqrt(Math.max(0, Math.min(1, Math.min(t, 1 - t) / .1))), wt = (t: number) => w(t) * end(t) + .01;
  const water = clipBox(pond(line, wt), -HA + 1.2, HA - 1.2, -V, V), [north, south] = offsets(line, t => wt(t) + 2.2);
  const top = clipRect([[HA, HB], [-HA, HB], ...north] as P[]), bottom = clipRect([...south, [HA, -HB], [-HA, -HB]] as P[]);
  const beds = [clipBox(top, -H, cut - 1.1, -V, V), clipBox(top, cut + 1.1, H, -V, V), clipBox(bottom, -H, -cut * .6 - 1.1, -V, V), clipBox(bottom, -cut * .6 + 1.1, H, -V, V)].filter(r => r.length > 2).map(r => rounded(r, 1));
  const k = Math.round(line.length * .45), mid = line[k], seat = offsets(line, t => wt(t) + 1.3)[0][Math.min(line.length - 1, k + 6)];
  return { beds, ponds: [water], trees: beds.flatMap((b, n) => grove(b, 4.4, seed + n, 1.8)), benches: [[seat[0], seat[1], 0, 0]],
    bridge: bridge ? [mid[0], mid[1], 2.6, w(.45) * 2 + 4, 0] : undefined };
}
/** A round lake with a wooded island and a footbridge to it; four lawns fill the block's corners round the lake's walk. */
function lakeBlock(seed: number): Block {
  const H = HA - EDGE, V = HB - EDGE, ru = 16, rv = 11, lake = blob(0, -1, ru, rv, seed, .1), island = blob(4, 1, 5, 3.6, seed + 2, .15), corners: P[][] = [];
  for (const [su, sv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const c: P[] = [[su * 1.1, sv * V], [su * H, sv * V], [su * H, sv * 1.1]], a0 = .08, a1 = Math.PI / 2 - .08;
    for (let k = 0; k <= 14; k++) { const t = a0 + (a1 - a0) * k / 14; c.push([su * Math.cos(t) * (ru + 3.4), sv * Math.sin(t) * (rv + 3.4) - 1]); }
    const ring = clipRect(rounded(c, 1)); if (ring.length) corners.push(ring);
  }
  return { beds: [...corners, island], ponds: [lake], trees: [...corners.flatMap((c, n) => grove(c, 4.2, seed + 5 + n, 1.6)), ...grove(island, 2.6, seed + 9, 1)], bridge: [-8, 0, 2.4, 13, Math.PI / 2], benches: [[0, rv + 1.2, 0, 0], [3, -rv - 3, 0, 0]] };
}
/** The blocks, keyed `i,j` (backdrop grid). Shapes follow the rectified target block by block. */
function plan(i: number, j: number): Block | null {
  const key = `${i},${j}`, H = HA - EDGE, V = HB - EDGE;
  if (key === '3,-6') {
    // Fan parterre: its apex plaza by the lift plaza's corner (north-west), bands opening to the shore; flowers in the inner bands,
    // lawn in the outer one, a grove on the far corners the fan leaves.
    const apex: P = [-H + 1, V - 1], beds: P[][] = [], flowers: P[][] = [];
    const bands = [[7, 14.5], [16.5, 25], [27, 35.5], [37.5, 47], [49, 62]];
    bands.forEach(([r0, r1], n) => {
      const sectors = [2, 3, 4, 5, 6][n], gap = 1.8 / ((r0 + r1) / 2);
      for (let s = 0; s < sectors; s++) { const t0 = -90 * D + s * (90 * D / sectors) + gap / 2, t1 = -90 * D + (s + 1) * (90 * D / sectors) - gap / 2;
        const ring = clipRect(sector(apex[0], apex[1], r0, r1, t0, t1)); if (ring.length) (n < 3 && (n !== 1 || s % 2 === 0) ? flowers : beds).push(ring); }
    });
    const trees: [number, number][] = [];
    for (let t = -88; t <= -2; t += 6) { const u = apex[0] + Math.cos(t * D) * 43, v = apex[1] + Math.sin(t * D) * 43; if (Math.abs(u) < H - 1.5 && Math.abs(v) < V - 1.5) trees.push([u, v]); }
    beds.filter((_, n) => n >= beds.length - 6).forEach((b, n) => trees.push(...grove(b, 4.6, 31 + n, 1.8)));
    return { beds: [...beds, ...flowers], flowers, trees, fountains: [[apex[0] + 1.5, apex[1] - 1.5, 2.6, false]], benches: [[apex[0] + 1.5, apex[1] - 1.5, 5.2, 4]] };
  }
  // The pond runs across three blocks (the street between the first two keeps its crossing; the third has a footbridge).
  if (key === '3,-5') return pondBlock(i, spline([[-HA + 3, -12], [-14, -3], [-4, -10], [6, 1], [15, -3], [HA - 3, -6]], 70), t => 3.6 + 1.4 * Math.sin(t * Math.PI * 3 + .6), -3, 11);
  if (key === '4,-5') return lakeBlock(21);
  if (key === '5,-5') return pondBlock(i, spline([[-HA + 3, -8], [-11, 0], [1, -10], [12, -3], [HA - 3, -9]], 60), t => 7 + 3 * Math.sin(t * 7), 9, 31, true);
  if (key === '6,-5') {
    // Terraced lawns: a sunken middle walk between two lawns that each step up to a raised terrace of trees.
    const beds = curvyBeds([], [0], 9.1, 4), terraces = beds.map((b, n) => clipRect(blob(n ? 4 : -4, n ? 9 : -9, 15, 5.5, 41 + n, .12)));
    return { beds, terraces, trees: [...beds.flatMap((b, n) => grove(b, 5, 43 + n, 2)).filter(([, v]) => Math.abs(Math.abs(v) - 9) > 6), ...terraces.flatMap((t, n) => grove(t, 4.2, 47 + n, 1.4).map(([u, v]) => [u, v, .5] as [number, number, number]))], benches: [[-8, 0, 0, 0], [8, 0, 0, 0]] };
  }
  if (key === '6,-4') { const beds = curvyBeds([-10, 4], [-4], 9.7, 2); return { beds, trees: beds.flatMap((b, n) => grove(b, 4.2, 94 + n, 1.8)) }; }
  if (key === '7,-4') { const beds = curvyBeds([0], [-6, 6], 10.9, 2.4); return { beds, trees: beds.flatMap((b, n) => grove(b, 4.6, 104 + n, 1.8)), fountains: [[0, 0, 2.4, false]] }; }
  if (key === '7,-5') { const beds = curvyBeds([-5, 9], [3], 11.8); return { beds, trees: beds.flatMap((b, n) => grove(b, 4, 114 + n, 1.6)) }; }
  if (key === '2,-6') {
    // By the lift plaza: two lawns either side of a diagonal walk to the shore, a grove on each.
    const beds = curvyBeds([2], [], 12.4, 3);
    return { beds, trees: beds.flatMap((b, n) => grove(b, 4.6, 124 + n, 1.8)) };
  }
  if (key === '4,-6') {
    // A dense grove: four lawns between two crossing walks, crowded with trees.
    const beds = curvyBeds([-3], [1], 4.1);
    return { beds, trees: beds.flatMap((b, n) => grove(b, 3.9, 44 + n, 1.5)) };
  }
  if (key === '5,-6') {
    // A terraced lawn under the arch: four lawns, each with a raised inner terrace, trees on both.
    const beds = curvyBeds([2], [-2], 5.3), terraces = beds.map((b, n) => { const cu = b.reduce((s, p) => s + p[0], 0) / b.length, cv = b.reduce((s, p) => s + p[1], 0) / b.length;
      return clipRect(blob(cu, cv, 6.5, 5, 53 + n, .1)); });
    return { beds, terraces, trees: [...beds.flatMap((b, n) => grove(b, 5, 54 + n, 2)).filter(([u, v]) => terraces.every(t => !t.length || Math.hypot(u - t[0][0], v - t[0][1]) > 2)), ...terraces.flatMap((t, n) => grove(t, 4.5, 60 + n, 1.4).map(([u, v]) => [u, v, .5] as [number, number, number]))] };
  }
  if (key === '3,-4') {
    // Organic lawns between curving walks, groves on each.
    const beds = curvyBeds([-6, 9], [2], 6.2);
    return { beds, trees: beds.flatMap((b, n) => grove(b, 4.4, 64 + n, 1.8)) };
  }
  if (key === '4,-4') {
    // Round rose garden: a fountain, a ring of four flower beds, lawns with groves filling the block's corners round it.
    const ring: P[][] = [], corners: P[][] = [];
    for (let s = 0; s < 4; s++) ring.push(sector(0, 0, 6, 12.5, s * 90 * D + 6 * D, (s + 1) * 90 * D - 6 * D));
    for (const [su, sv] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const r = 14.5, p = 1.1, a0 = Math.atan2(p, Math.sqrt(r * r - p * p)), a1 = Math.PI / 2 - a0, c: P[] = [[su * p, sv * V], [su * H, sv * V], [su * H, sv * p]];
      for (let k = 0; k <= 12; k++) { const t = a0 + (a1 - a0) * k / 12; c.push([su * Math.cos(t) * r, sv * Math.sin(t) * r]); }
      corners.push(rounded(c, 1));
    }
    return { beds: [...ring, ...corners], flowers: ring, trees: corners.flatMap((c, n) => grove(c, 4.2, 73 + n, 1.6)), fountains: [[0, 0, 3.2, true]], benches: [[0, 0, 13.6, 8]] };
  }
  if (key === '5,-4') {
    // A café pavilion on a small square in the middle, lawns and groves round it.
    const beds = curvyBeds([-6, 8], [-3, 7], 8.4).filter((_, n) => n !== 4);
    return { beds, trees: beds.flatMap((b, n) => grove(b, 4.4, 84 + n, 1.8)), objects: [['cafe', 1, 2, 0]] };
  }
  return null;
}

/** Ponds: a white kerb rim 0.35 m high round water set 0.25 m up. */
function ponds(g: T.Object3D, rings: readonly P[][]) {
  for (const r of rings) if (r.length > 2) parkMesh(g, slab(new T.Shape(r.map(([u, v]) => new T.Vector2(u, v))), .25), parkWater, 0).castShadow = false;
  raisedRims(g, rings, .35);
}
function raisedRims(g: T.Object3D, rings: readonly P[][], h: number) {
  const parts: T.BufferGeometry[] = [];
  for (const r of rings) r.forEach(([u0, v0], n) => { const [u1, v1] = r[(n + 1) % r.length], len = Math.hypot(u1 - u0, v1 - v0); if (len < .05) return;
    const k = new T.BoxGeometry(len + .4, h, .4); k.rotateY(-Math.atan2(v1 - v0, u1 - u0)); k.translate((u0 + u1) / 2, h / 2, (v0 + v1) / 2); parts.push(k.toNonIndexed()); });
  if (parts.length) parkMesh(g, mergeGeometries(parts), parkRim, 0);
}

/** The east bay park: `vacant` holds the blocks on the Q02-C lot (added to its VACANT_FILL group), `root` the rest. */
export function eastBayPark(environment: T.Object3D) {
  const root = new T.Group(), vacant = new T.Group(), ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), lot = LOTS[VACANT_LOT];
  root.name = 'east-bay-park'; vacant.name = 'east-bay-park-vacant'; environment.updateMatrixWorld(true);
  const groundAt = (x: number, z: number) => { ray.set(new T.Vector3(x, 60, z), down); const hit = ray.intersectObject(environment, true).find(h => ((h.object as T.Mesh).material as T.Material)?.name === 'landscape'); return hit ? hit.point.y : 0; };
  for (const [i, j] of EAST_BAY_PARK_CELLS) {
    const block = plan(i, j); if (!block) continue;
    const ca = (i + .5) * BU, cb = (j + .5) * BV, { x, z } = fillWorld(ca, cb), y = groundAt(x, z);
    const onLot = Math.abs(x - lot.x) <= lot.size / 2 - 4 && Math.abs(z - lot.z) <= lot.size / 2 - 4, parent = onLot ? vacant : root;
    const g = new T.Group(); g.name = `east-bay-park-${i},${j}`; g.position.set(x, y + .03, z); g.rotation.y = Math.atan2(-UZ, UX); parent.add(g);
    const world = (u: number, v: number) => fillWorld(ca + u, cb + v), clear = (u: number, v: number, m: number) => { const w = world(u, v); return !inMega(w.x, w.z, m); };
    parkMesh(g, slab(new T.Shape([[-HA, -HB], [HA, -HB], [HA, HB], [-HA, HB]].map(([u, v]) => new T.Vector2(u, v))), .02), paving, -.01).castShadow = false;
    // Skyway piers that stand in this block: each gets a kerbed planted collar (water and lawn alike), and trees keep 3.5 m off.
    const piers = PIERS.map(([px, pz]) => { const dx = px - URBAN_FILL.origin[0], dz = pz - URBAN_FILL.origin[1]; return [dx * UX + dz * UZ - ca, -dx * UZ + dz * UX - cb] as P; })
      .filter(([u, v]) => Math.abs(u) < HA + 1 && Math.abs(v) < HB + 1);
    const keep = (ring: P[]) => ring.length > 2 && ring.every(([u, v]) => clear(u, v, 1.5) && !seaward(world(u, v).x, world(u, v).z));
    raisedBeds(g, block.beds.filter(keep));
    if (block.terraces) raisedBeds(g, block.terraces.filter(keep), BED_HEIGHT + .5);
    if (block.ponds) ponds(g, block.ponds.filter(keep));
    if (piers.length) raisedBeds(g, piers.map(([u, v]) => blob(u, v, 2.8, 2.8, 0, 0)));
    for (const [u, v, r, tiers] of block.fountains ?? []) { const f = new T.Group(); f.position.set(u, 0, v); g.add(f); fountain(f, r, tiers); }
    for (const [u, v, r, n] of block.benches ?? []) { const b = new T.Group(); b.position.set(u, 0, v); g.add(b); if (n) benchRing(b, r, n, false, i * .7 + j); else b.add(placeObject('bench', 0, 0, 0, 0, i * 7 + j, { label: '' } as never)); }
    for (const [name, u, v, yaw] of block.objects ?? []) g.add(placeObject(name, u, 0, v, yaw, i * 5 + j, { label: '' } as never));
    if (block.bridge) {
      // A footbridge across the pond: a 0.3 m deck at 0.55 m and two rails.
      const [u, v, w, len, yaw] = block.bridge, b = new T.Group(); b.position.set(u, 0, v); b.rotation.y = yaw; g.add(b);
      parkMesh(b, new T.BoxGeometry(w, .3, len), parkRim, .55); for (const s of [-1, 1]) parkMesh(b, new T.BoxGeometry(.12, .9, len), parkRim, 1.1).position.x = s * (w / 2 - .06);
    }
    const trees: Tree[] = block.trees.filter(([u, v]) => clear(u, v, 3) && piers.every(([pu, pv]) => Math.hypot(u - pu, v - pv) > 3.5) && !seaward(world(u, v).x, world(u, v).z)).map(([u, v, lift = 0], n) => {
      const k = i * 101 + j * 37 + n, hi = rand(k);
      return { x: u, y: BED_HEIGHT + lift, z: v, h: 7.5 + hi * 4, crown: 2.7 + rand(k + 3) * 1.4, form: rand(k + 5) < .12 ? 'columnar' : 'round', tint: rand(k + 7) < .08 ? [.95, .45, .82] : [.25 + rand(k + 9) * .07, .34 + rand(k + 11) * .1, .3 + rand(k + 13) * .07] };
    });
    plantTrees(g, trees);
    // Flower beds: a planted carpet over the turf, one colour a bed, so the parterre reads from the hero's range.
    (block.flowers ?? []).forEach((ring, n) => { const cu = ring.reduce((t, p) => t + p[0], 0) / ring.length, cv = ring.reduce((t, p) => t + p[1], 0) / ring.length;
      const inset = ring.map(([u, v]) => { const du = u - cu, dv = v - cv, d = Math.hypot(du, dv) || 1, k = Math.max(0, d - .7) / d; return new T.Vector2(cu + du * k, cv + dv * k); });
      parkMesh(g, slab(new T.Shape(inset), .12), FLOWERS[(n + i + j) % FLOWERS.length], BED_HEIGHT - .04).castShadow = false; });
  }
  return { root, vacant };
}
