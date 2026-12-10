// Designed park blocks on the backdrop grid (road audit 2, rex 2026-12-10): the plan shapes, ponds and the per-block builder shared by
// the east bay park (src/eastBayPark.ts, group F) and the inland parks (src/inlandParks.ts, group G). A block is laid in its own
// group on the backdrop grid: a paving slab between the kept streets, lawns raised in white kerbs (src/parkKit.ts), ponds with kerbed
// rims, terraces, flower carpets, boardwalks, benches, kit objects and instanced trees; skyway piers standing in it get a planted
// collar and trees keep off them.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './cityRig.ts';
import { seaward, URBAN_FILL } from './layout.ts';
import { placeObject, plantTrees, type Tree } from './lotSurroundings.ts';
import { inMega } from './megaFootprints.ts';
import { benchRing, BED_HEIGHT, fountain, parkMesh, parkRim, parkWater, raisedBeds, slab } from './parkKit.ts';
import { routes } from './mobility.ts';
import { skywayPiers } from './skyways.ts';
import { fillWorld } from './urbanFill.ts';

const [UX, UZ] = URBAN_FILL.axis, [BU, BV] = URBAN_FILL.backdrop.pitch, STREET = URBAN_FILL.backdrop.street;
/** Half sizes of a backdrop block between its streets (u along URBAN_FILL.axis, v across it). */
export const HA = (BU - STREET) / 2, HB = (BV - STREET) / 2;
/** Border walk inside each block, metres in from its kerb. */
export const EDGE = 3;
const paving = paint('#ece4d3', .85), wood = paint('#b08359', .75);
const FLOWERS = ['#e7a9bf', '#ecd27a', '#b9a6dc', '#e99a7f', '#f4f1ea'].map(c => paint(c, .9));
/** Skyway pier feet (world x, z). */
const PIERS = skywayPiers();
/** The guideway viaduct (plan samples about 2 m apart): trees keep 7 m off it, so no crown pushes through the deck. */
const GUIDE = (() => { const c = routes().guideway; return c.getSpacedPoints(Math.ceil(c.getLength() / 2)); })();
const underGuide = (x: number, z: number) => GUIDE.some(p => Math.hypot(p.x - x, p.z - z) < 7);
/** Whether world (x, z) lies within `margin` m of one of the blocks `cells` (backdrop groves and the surveyed canopy keep off). */
export const inCells = (cells: readonly (readonly [number, number])[], x: number, z: number, margin = 0) => {
  const [OX, OZ] = URBAN_FILL.origin, a = (x - OX) * UX + (z - OZ) * UZ, b = -(x - OX) * UZ + (z - OZ) * UX;
  return cells.some(([i, j]) => Math.abs(a - (i + .5) * BU) < HA + margin && Math.abs(b - (j + .5) * BV) < HB + margin);
};

// ---- plan shapes, block-local (u along URBAN_FILL.axis, v across it; +v inland, away from the shore) ----------------------------
export type P = [number, number];
export const rand = (k: number) => { const v = Math.sin(k * 12.9898 + 78.233) * 43758.5453; return v - Math.floor(v); };
/** Sutherland–Hodgman clip of a ring to the box u0…u1, v0…v1. */
export function clipBox(ring: readonly P[], u0: number, u1: number, v0: number, v1: number): P[] {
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
/** Sutherland–Hodgman clip of a ring to a convex ring (either winding). */
export function clipConvex(ring: readonly P[], clip: readonly P[]): P[] {
  const area = clip.reduce((t, [u0, v0], n) => { const [u1, v1] = clip[(n + 1) % clip.length]; return t + u0 * v1 - u1 * v0; }, 0), sgn = Math.sign(area) || 1;
  let out: P[] = ring.map(p => [p[0], p[1]]);
  clip.forEach(([a0, b0], n) => {
    const [a1, b1] = clip[(n + 1) % clip.length], k = (p: P) => sgn * ((a1 - a0) * (p[1] - b0) - (b1 - b0) * (p[0] - a0)), src = out; out = [];
    src.forEach((p, m) => { const q = src[(m + 1) % src.length], kp = k(p), kq = k(q);
      if (kp >= 0) out.push(p);
      if ((kp >= 0) !== (kq >= 0)) { const t = kp / (kp - kq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
  });
  return out.length > 2 ? out : [];
}
/** Clip to the block inside its border walk (or to |u| <= hu, |v| <= hv). */
export const clipRect = (ring: readonly P[], hu = HA - EDGE, hv = HB - EDGE) => clipBox(ring, -hu, hu, -hv, hv);
/** Annular sector round (cu, cv) between radii r0, r1 and angles t0, t1 (radians in the u, v plane). */
export function sector(cu: number, cv: number, r0: number, r1: number, t0: number, t1: number): P[] {
  const n = Math.max(4, Math.ceil((t1 - t0) * r1 / 2)), ring: P[] = [];
  for (let k = 0; k <= n; k++) { const t = t0 + (t1 - t0) * k / n; ring.push([cu + Math.cos(t) * r1, cv + Math.sin(t) * r1]); }
  for (let k = n; k >= 0; k--) { const t = t0 + (t1 - t0) * k / n; ring.push([cu + Math.cos(t) * r0, cv + Math.sin(t) * r0]); }
  return ring;
}
/** An organic lawn: an ellipse whose radius swells and dips with two low harmonics. */
export function blob(cu: number, cv: number, ru: number, rv: number, seed: number, wobble = .14): P[] {
  const ring: P[] = [], p1 = rand(seed) * 6.28, p2 = rand(seed + 1) * 6.28;
  for (let k = 0; k < 36; k++) { const t = k / 36 * Math.PI * 2, s = 1 + wobble * Math.sin(2 * t + p1) + wobble * .6 * Math.sin(3 * t + p2);
    ring.push([cu + Math.cos(t) * ru * s, cv + Math.sin(t) * rv * s]); }
  return ring;
}
/** Smooth centreline through `pts` (Catmull-Rom), `n` samples. */
export function spline(pts: readonly P[], n: number): P[] {
  const curve = new T.CatmullRomCurve3(pts.map(([u, v]) => new T.Vector3(u, 0, v)));
  return curve.getSpacedPoints(n).map(p => [p.x, p.z]);
}
/** The band either side of a centreline: `w(t)` half width at t in 0…1. Returns [left edge, right edge] polylines. */
export function offsets(line: readonly P[], w: (t: number) => number): [P[], P[]] {
  const l: P[] = [], r: P[] = [];
  line.forEach((p, k) => { const a = line[Math.max(0, k - 1)], b = line[Math.min(line.length - 1, k + 1)], du = b[0] - a[0], dv = b[1] - a[1], len = Math.hypot(du, dv) || 1;
    const nu = -dv / len, nv = du / len, h = w(k / (line.length - 1)); l.push([p[0] + nu * h, p[1] + nv * h]); r.push([p[0] - nu * h, p[1] - nv * h]); });
  return [l, r];
}
/** A pond outline round a centreline, round-ended. */
export function pond(line: readonly P[], w: (t: number) => number): P[] { const [l, r] = offsets(line, w); return [...l, ...r.reverse()]; }

export type Block = { beds: P[][]; terraces?: P[][]; ponds?: P[][]; fountains?: [number, number, number, boolean][]; trees: [number, number, number?][]; flowers?: P[][];
  benches?: [number, number, number, number][]; objects?: [string, number, number, number][]; /** Footbridge: centre u, v, deck width, length and yaw (0: the length runs along v). */ bridge?: [number, number, number, number, number];
  /** Stepped lawns: rings raised to the given height (m) each, outermost first. */ steps?: [P[], number][];
  /** Boardwalks: polylines (u, v) laid as 2.2 m timber decks 0.45 m up on the ground or over water. */ boardwalks?: P[][];
  /** Clipped hedges: polylines planted with low clipped shrubs about 1.1 m apart. */ hedges?: P[][];
  /** Water laid into the lawn beds (its rings sit on top of `beds`). */ wetland?: P[][];
  /** Share of trees in blossom (pink), 0.08 unless given. */ blossom?: number;
  /** Clip every shape and the block's paving to this ring (a block a street or the district cuts). */ clip?: P[];
  /** Coloured play surfaces (ring, colour) on the paving, and play frames (u, v, yaw) standing on them. */ pads?: [P[], string][]; play?: [number, number, number][] };

/** Trees scattered through a bed, about `gap` m apart, kept `rim` m inside its outline. */
/** Whether (u, v) lies inside `ring` (even-odd). */
export function inside(ring: readonly P[], u: number, v: number) {
  let c = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ui, vi] = ring[i], [uj, vj] = ring[j]; if ((vi > v) !== (vj > v) && u < (uj - ui) * (v - vi) / (vj - vi) + ui) c = !c; }
  return c;
}
export function grove(ring: readonly P[], gap: number, seed: number, rim = 2): [number, number][] {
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

export const D = Math.PI / 180;
/** Lawns filling a block between gently curving walks (`gap` m wide): `us` and `vs` are the walks' mean positions inside the block
 * (u = const and v = const lines), each bowed by a low sine; the block's border walk bounds the outer beds. */
export function curvyBeds(us: readonly number[], vs: readonly number[], seed: number, gap = 2.2, box: [number, number, number, number] = [-(HA - EDGE), HA - EDGE, -(HB - EDGE), HB - EDGE]): P[][] {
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
export function rounded(ring: P[], passes: number): P[] {
  let r = ring;
  for (let n = 0; n < passes; n++) r = r.flatMap((p, k) => { const q = r[(k + 1) % r.length]; return [[p[0] * .75 + q[0] * .25, p[1] * .75 + q[1] * .25], [p[0] * .25 + q[0] * .75, p[1] * .25 + q[1] * .75]] as P[]; });
  return r;
}
/** A pond block: the water along `line`, lawns north and south of it, the north lawn cut by a walk at u = `cut`. */
export function pondBlock(i: number, line: P[], w: (t: number) => number, cut: number, seed: number, bridge = false): Block {
  const H = HA - EDGE, V = HB - EDGE, end = (t: number) => Math.sqrt(Math.max(0, Math.min(1, Math.min(t, 1 - t) / .1))), wt = (t: number) => w(t) * end(t) + .01;
  const water = clipBox(pond(line, wt), -HA + 1.2, HA - 1.2, -V, V), [north, south] = offsets(line, t => wt(t) + 2.2);
  const top = clipRect([[HA, HB], [-HA, HB], ...north] as P[]), bottom = clipRect([...south, [HA, -HB], [-HA, -HB]] as P[]);
  const beds = [clipBox(top, -H, cut - 1.1, -V, V), clipBox(top, cut + 1.1, H, -V, V), clipBox(bottom, -H, -cut * .6 - 1.1, -V, V), clipBox(bottom, -cut * .6 + 1.1, H, -V, V)].filter(r => r.length > 2).map(r => rounded(r, 1));
  const k = Math.round(line.length * .45), mid = line[k], seat = offsets(line, t => wt(t) + 1.3)[0][Math.min(line.length - 1, k + 6)];
  return { beds, ponds: [water], trees: beds.flatMap((b, n) => grove(b, 4.4, seed + n, 1.8)), benches: [[seat[0], seat[1], 0, 0]],
    bridge: bridge ? [mid[0], mid[1], 2.6, w(.45) * 2 + 4, 0] : undefined };
}
/** Ponds: a white kerb rim 0.35 m high round water set 0.25 m up. */
export function ponds(g: T.Object3D, rings: readonly P[][]) {
  for (const r of rings) if (r.length > 2) parkMesh(g, slab(new T.Shape(r.map(([u, v]) => new T.Vector2(u, v))), .25), parkWater, 0).castShadow = false;
  raisedRims(g, rings, .35);
}
function raisedRims(g: T.Object3D, rings: readonly P[][], h: number) {
  const parts: T.BufferGeometry[] = [];
  for (const r of rings) r.forEach(([u0, v0], n) => { const [u1, v1] = r[(n + 1) % r.length], len = Math.hypot(u1 - u0, v1 - v0); if (len < .05) return;
    const k = new T.BoxGeometry(len + .4, h, .4); k.rotateY(-Math.atan2(v1 - v0, u1 - u0)); k.translate((u0 + u1) / 2, h / 2, (v0 + v1) / 2); parts.push(k.toNonIndexed()); });
  if (parts.length) parkMesh(g, mergeGeometries(parts), parkRim, 0);
}

/** Lays each block of `cells` that `plan` designs; a block whose centre `aside` holds goes into `vacant` (e.g. a lot's fill group that
 * fades), the rest into `root`. */
const PLAY = ['#e2574c', '#f2b632', '#3f8fd2', '#58b368'].map(c => paint(c, .6)), PLAY_POST = paint('#f4f1ea', .6);
/** A children's play frame (about 4 × 3 m, 3.4 m high): a deck on four posts under a pitched roof, a slide off one side, a ladder
 *  on the other, colours picked by `k`. */
export function playFrame(k: number) {
  const g = new T.Group(), c = (n: number) => PLAY[(((Math.floor(k) + n) % PLAY.length) + PLAY.length) % PLAY.length];
  for (const x of [-1, 1]) for (const z of [-1, 1]) parkMesh(g, new T.BoxGeometry(.16, 3, .16), PLAY_POST, 1.5).position.set(x, 1.5, z);
  parkMesh(g, new T.BoxGeometry(2.3, .18, 2.3), c(0), 1.5).position.y = 1.5;
  const roof = parkMesh(g, new T.ConeGeometry(1.75, 1, 4), c(1), 3.4); roof.position.y = 3.4; roof.rotation.y = Math.PI / 4;
  const slide = parkMesh(g, new T.BoxGeometry(.8, .1, 3.4), c(2), .8); slide.position.set(0, .8, 2.6); slide.rotation.x = .5;
  for (const y of [.4, .8, 1.2]) parkMesh(g, new T.BoxGeometry(.9, .08, .08), c(3), y).position.set(0, y, -1.3);
  return g;
}

export function layParkBlocks(name: string, cells: readonly (readonly [number, number])[], plan: (i: number, j: number) => Block | null, environment: T.Object3D, aside?: (x: number, z: number) => boolean) {
  const root = new T.Group(), vacant = new T.Group(), ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
  root.name = name; vacant.name = `${name}-aside`; environment.updateMatrixWorld(true);
  const groundAt = (x: number, z: number) => { ray.set(new T.Vector3(x, 60, z), down); const hit = ray.intersectObject(environment, true).find(h => ((h.object as T.Mesh).material as T.Material)?.name === 'landscape'); return hit ? hit.point.y : 0; };
  for (const [i, j] of cells) {
    const block = plan(i, j); if (!block) continue;
    const ca = (i + .5) * BU, cb = (j + .5) * BV, { x, z } = fillWorld(ca, cb), y = groundAt(x, z);
    const parent = aside?.(x, z) ? vacant : root;
    const g = new T.Group(); g.name = `${name}-${i},${j}`; g.position.set(x, y + .03, z); g.rotation.y = Math.atan2(-UZ, UX); parent.add(g);
    const world = (u: number, v: number) => fillWorld(ca + u, cb + v), clear = (u: number, v: number, m: number) => { const w = world(u, v); return !inMega(w.x, w.z, m); };
    const cut = (ring: P[]) => block.clip ? clipConvex(ring, block.clip) : ring, within = (u: number, v: number) => !block.clip || clipConvex(blob(u, v, .3, .3, 0, 0), block.clip).length > 0;
    parkMesh(g, slab(new T.Shape(cut([[-HA, -HB], [HA, -HB], [HA, HB], [-HA, HB]]).map(([u, v]) => new T.Vector2(u, v))), .02), paving, -.01).castShadow = false;
    // Skyway piers that stand in this block: each gets a kerbed planted collar (water and lawn alike), and trees keep 3.5 m off.
    const piers = PIERS.map(([px, pz]) => { const dx = px - URBAN_FILL.origin[0], dz = pz - URBAN_FILL.origin[1]; return [dx * UX + dz * UZ - ca, -dx * UZ + dz * UX - cb] as P; })
      .filter(([u, v]) => Math.abs(u) < HA + 1 && Math.abs(v) < HB + 1);
    const keep = (ring: P[]) => ring.length > 2 && ring.every(([u, v]) => clear(u, v, 1.5) && !seaward(world(u, v).x, world(u, v).z));
    const lay = (rings: P[][], h?: number) => { const kept = rings.map(cut).filter(keep); if (kept.length) raisedBeds(g, kept, h); };
    lay(block.beds);
    if (block.terraces) lay(block.terraces, BED_HEIGHT + .5);
    for (const [ring, h] of block.steps ?? []) lay([ring], h);
    if (block.ponds?.length) ponds(g, block.ponds.map(cut).filter(keep));
    // Wetland: water laid into a raised lawn, just under its turf, in a kerbed rim; reed islands stand in it.
    if (block.wetland) { const w = new T.Group(); w.position.y = BED_HEIGHT - .2; g.add(w); ponds(w, block.wetland.map(cut).filter(keep)); }
    // Boardwalks: 2.2 m timber decks 0.45 m up on short posts, over water and lawn alike.
    for (const line of block.boardwalks ?? []) {
      const parts: T.BufferGeometry[] = [];
      line.forEach(([u0, v0], n) => { if (n === line.length - 1 || !within(u0, v0) || !within(...line[n + 1])) return; const [u1, v1] = line[n + 1], len = Math.hypot(u1 - u0, v1 - v0);
        const d = new T.BoxGeometry(len + 1, .16, 2.2); d.rotateY(-Math.atan2(v1 - v0, u1 - u0)); d.translate((u0 + u1) / 2, .45, (v0 + v1) / 2); parts.push(d.toNonIndexed());
        for (const s of [-1, 1]) { const q = new T.BoxGeometry(.2, .45, .2), a = Math.atan2(v1 - v0, u1 - u0); q.translate(u0 - Math.sin(a) * s * .9, .22, v0 + Math.cos(a) * s * .9); parts.push(q.toNonIndexed()); } });
      if (parts.length) parkMesh(g, mergeGeometries(parts), wood, 0);
    }
    if (piers.length) raisedBeds(g, piers.map(([u, v]) => blob(u, v, 2.8, 2.8, 0, 0)));
    for (const [u, v, r, tiers] of (block.fountains ?? []).filter(([u, v]) => within(u, v))) { const f = new T.Group(); f.position.set(u, 0, v); g.add(f); fountain(f, r, tiers); }
    for (const [u, v, r, n] of (block.benches ?? []).filter(([u, v]) => within(u, v))) { const b = new T.Group(); b.position.set(u, 0, v); g.add(b); if (n) benchRing(b, r, n, false, i * .7 + j); else b.add(placeObject('bench', 0, 0, 0, 0, i * 7 + j, { label: '' } as never)); }
    for (const [name, u, v, yaw] of (block.objects ?? []).filter(([, u, v]) => within(u, v))) g.add(placeObject(name, u, 0, v, yaw, i * 5 + j, { label: '' } as never));
    (block.pads ?? []).map(([ring, colour]) => [cut(ring), colour] as const).filter(([r]) => r.length > 2).forEach(([ring, colour]) =>
      { parkMesh(g, slab(new T.Shape(ring.map(([u, v]) => new T.Vector2(u, v))), .12), paint(colour, .9), .06).castShadow = false; });
    for (const [u, v, yaw] of (block.play ?? []).filter(([u, v]) => within(u, v))) { const f = playFrame(i * 3 + j + u); f.position.set(u, .18, v); f.rotation.y = yaw; f.scale.setScalar(1.5); g.add(f); }
    if (block.bridge) {
      // A footbridge across the pond: a 0.3 m deck at 0.55 m and two rails.
      const [u, v, w, len, yaw] = block.bridge, b = new T.Group(); b.position.set(u, 0, v); b.rotation.y = yaw; g.add(b);
      parkMesh(b, new T.BoxGeometry(w, .3, len), parkRim, .55); for (const s of [-1, 1]) parkMesh(b, new T.BoxGeometry(.12, .9, len), parkRim, 1.1).position.x = s * (w / 2 - .06);
    }
    const trees: Tree[] = block.trees.filter(([u, v]) => clear(u, v, 3) && within(u, v) && !underGuide(world(u, v).x, world(u, v).z) && piers.every(([pu, pv]) => Math.hypot(u - pu, v - pv) > 3.5) && !seaward(world(u, v).x, world(u, v).z)).map(([u, v, lift = 0], n) => {
      const k = i * 101 + j * 37 + n, hi = rand(k);
      return { x: u, y: BED_HEIGHT + lift, z: v, h: 7.5 + hi * 4, crown: 2.7 + rand(k + 3) * 1.4, form: rand(k + 5) < .12 ? 'columnar' : 'round', tint: rand(k + 7) < (block.blossom ?? .08) ? [.95, .45, .82] : [.25 + rand(k + 9) * .07, .34 + rand(k + 11) * .1, .3 + rand(k + 13) * .07] };
    });
    // Hedges: clipped shrubs 1.3 m high along each line, standing on the paving.
    for (const line of block.hedges ?? []) line.forEach(([u0, v0], n) => { if (n === line.length - 1) return; const [u1, v1] = line[n + 1], m = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 1.1));
      for (let q = 0; q < m; q++) { const u = u0 + (u1 - u0) * q / m, v = v0 + (v1 - v0) * q / m; if (within(u, v) && clear(u, v, 1)) trees.push({ x: u, y: 0, z: v, h: 1.3, crown: .78, form: 'clipped', tint: [.3, .42, .3] }); } });
    plantTrees(g, trees);
    // Flower beds: a planted carpet over the turf, one colour a bed, so the parterre reads from the hero's range.
    (block.flowers ?? []).map(cut).filter(r => r.length > 2).forEach((ring, n) => { const cu = ring.reduce((t, p) => t + p[0], 0) / ring.length, cv = ring.reduce((t, p) => t + p[1], 0) / ring.length;
      const inset = ring.map(([u, v]) => { const du = u - cu, dv = v - cv, d = Math.hypot(du, dv) || 1, k = Math.max(0, d - .7) / d; return new T.Vector2(cu + du * k, cv + dv * k); });
      parkMesh(g, slab(new T.Shape(inset), .12), FLOWERS[(((n + i + j) % FLOWERS.length) + FLOWERS.length) % FLOWERS.length], BED_HEIGHT - .04).castShadow = false; });
  }
  return { root, vacant };
}
