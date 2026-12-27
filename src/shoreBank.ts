// The land side of the 2127 shore (rex 2026-12-08: no broken roads, shards or straight cuts where the cameras come close). The surveyed
// ground ends in a 20 m staircase along the north shore, its sea wall and promenade break into spikes at two bends, and in the east the whole
// plate stops at a ruled line. Here the ground is trimmed to one shore line (`shoreLine`) and one sea wall, one parapet and one waterfront
// walk follow it without a gap; src/amphibiousShore.ts sweeps the stepped tidal edge along the same line.
import * as T from 'three';
import { cutUnderPlatform } from './bayFlower.ts';
import { recedeBeyondDistrict } from './bayContext.ts';
import { paint, trim } from './cityRig.ts';
import { offsetPath, resample, type P2 } from './drapedGround.ts';
import { shoreLine } from './layout.ts';

const path = resample(shoreLine, 8), offsets = new Map<number, P2[]>();
/** The shore line `d` m out to sea (negative: inland), point for point with `path`. */
const line = (d: number) => { let l = offsets.get(d); if (!l) offsets.set(d, l = offsetPath(path, -d)); return l; };
/** A cross-section [m seaward, y] swept along the whole shore line; `lift` raises it point by point, `keep` leaves openings,
 * `slab` [m along, m across] lays the uv in slabs along the shore instead of in world metres. */
export function extrudeShore(profile: readonly (readonly [number, number])[], lift?: readonly number[], keep: (x: number, z: number) => boolean = () => true, slab?: readonly [number, number]) {
  const pos: number[] = [], uv: number[] = [], run = [0];
  for (let i = 1; i < path.length; i++) run.push(run[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
  for (let k = 1; k < profile.length; k++) {
    const [[d0, y0], [d1, y1]] = [profile[k - 1], profile[k]], p = line(d0), q = line(d1);
    for (let i = 1; i < path.length; i++) {
      if (!keep((path[i][0] + path[i - 1][0]) / 2, (path[i][1] + path[i - 1][1]) / 2)) continue;
      const h0 = lift?.[i - 1] ?? 0, h1 = lift?.[i] ?? 0;
      const A = [p[i - 1][0], y0 + h0, p[i - 1][1]], B = [p[i][0], y0 + h1, p[i][1]], C = [q[i][0], y1 + h1, q[i][1]], D = [q[i - 1][0], y1 + h0, q[i - 1][1]];
      pos.push(...A, ...C, ...B, ...A, ...D, ...C);
      if (slab) { const [u0, u1, v0, v1] = [run[i - 1] / slab[0], run[i] / slab[0], d0 / slab[1], d1 / slab[1]]; uv.push(u0, v0, u1, v1, u1, v0, u0, v0, u0, v1, u1, v1); }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.setAttribute('uv', new T.Float32BufferAttribute(slab ? uv : pos.length ? Array.from({ length: pos.length / 3 }, (_, i) => [pos[i * 3] / 32, pos[i * 3 + 2] / 32]).flat() : [], 2));
  return g;
}
/** Metres seaward of the shore line (negative inland), by the nearest segment. */
export const shoreDistance = (x: number, z: number) => nearestShore(x, z)[0];
/** The same with the index of the segment the point is squarely beside (−1 off a corner). */
function nearestShore(x: number, z: number): [number, number] {
  let best = Infinity, side = 1, segment = -1;
  for (let i = 1; i < shoreLine.length; i++) {
    const [ax, az] = shoreLine[i - 1], [bx, bz] = shoreLine[i], dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const u = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l2)), d = Math.hypot(x - ax - dx * u, z - az - dz * u);
    // At a corner both segments are equally near: the one the point is squarely beside decides the side.
    if (d < best - 1e-6) { best = d; segment = u > 0 && u < 1 ? i : -1; side = -(x - ax) * dz + (z - az) * dx < 0 ? -1 : 1; }
    else if (d < best + 1e-6 && u < 1e-9) { const [px, pz] = shoreLine[i - 2] ?? [ax - dx, az - dz]; // corner point: the sum of both headings
      const l = Math.sqrt(l2), m = Math.hypot(ax - px, az - pz), hx = dx / l + (ax - px) / m, hz = dz / l + (az - pz) / m; side = -(x - ax) * hz + (z - az) * hx < 0 ? -1 : 1; }
  }
  return [best * side, segment];
}

/** Cuts the surveyed ground to the shore line (hidden under the first stone terrace, 0.6–4.5 m out) and takes out the surveyed sea wall and
 * promenade with their spikes; `shoreBank` lays the new ones. Call after `repairRoads`. */
export function trimShore(environment: T.Object3D) {
  environment.updateMatrixWorld(true);
  const v = new T.Vector3();
  // The bay plate is a slab: its side wall drew a thin dark line across the sea where the open water begins. Only its top stays.
  const water = environment.getObjectByName('WATER_MAIN');
  if (water instanceof T.Mesh && water.geometry.index) {
    const g = water.geometry as T.BufferGeometry, ids = Array.from(g.index!.array), normal = g.attributes.normal, top: number[] = [];
    for (let i = 0; i < ids.length; i += 3) if (normal.getY(ids[i]) > .5) top.push(ids[i], ids[i + 1], ids[i + 2]);
    if (top.length) g.setIndex(top);
  }
  for (const name of ['TERRAIN_LOW_DENSITY', 'COAST_REVETMENT', 'WATERFRONT_PROMENADE']) {
    const mesh = environment.getObjectByName(name);
    if (!(mesh instanceof T.Mesh)) continue;
    const g = mesh.geometry as T.BufferGeometry, names = Object.keys(g.attributes), index = g.index, n = index?.count ?? g.attributes.position.count;
    const count = g.attributes.position.count, extra: Record<string, number[]> = Object.fromEntries(names.map(k => [k, []])), kept: number[] = [], distance: [number, number][] = [], at: P2[] = [];
    let added = 0;
    const read = (k: string, i: number, c: number) => i < count ? g.attributes[k].getComponent(i, c) : extra[k][(i - count) * g.attributes[k].itemSize + c];
    const where = (i: number) => { if (!at[i]) { v.set(read('position', i, 0), read('position', i, 1), read('position', i, 2)).applyMatrix4(mesh.matrixWorld); at[i] = [v.x, v.z]; } return at[i]; };
    const beside = (i: number) => distance[i] ??= nearestShore(...where(i)), off = (i: number) => beside(i)[0];
    const middle = (a: number, b: number, t = .5) => { for (const k of names) for (let c = 0; c < g.attributes[k].itemSize; c++) extra[k].push(read(k, a, c) * (1 - t) + read(k, b, c) * t); return count + added++; };
    const cut = (a: number, b: number, c: number, depth: number) => {
      const d = [off(a), off(b), off(c)];
      if (d.every(x => x < 4.5)) { kept.push(a, b, c); return; }
      if (d.every(x => x > .6)) return;
      if (depth > 12) { if ((d[0] + d[1] + d[2]) / 3 < 2.5) kept.push(a, b, c); return; }
      // Beside one straight stretch: one exact cut, 2.5 m out.
      if (beside(a)[1] > 0 && beside(a)[1] === beside(b)[1] && beside(b)[1] === beside(c)[1]) {
        const ids = [a, b, c], poly: number[] = [];
        for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; if (d[k] <= 2.5) poly.push(ids[k]); if ((d[k] - 2.5) * (d[l] - 2.5) < 0) poly.push(middle(ids[k], ids[l], (2.5 - d[k]) / (d[l] - d[k]))); }
        for (let k = 2; k < poly.length; k++) kept.push(poly[0], poly[k - 1], poly[k]);
        return;
      }
      // Round a bend: halve the longest side until each piece lies on one side.
      const len = (p: number, q: number) => Math.hypot(where(p)[0] - where(q)[0], where(p)[1] - where(q)[1]), ab = len(a, b), bc = len(b, c), ca = len(c, a);
      if (ab >= bc && ab >= ca) { const m = middle(a, b); cut(a, m, c, depth + 1); cut(m, b, c, depth + 1); }
      else if (bc >= ca) { const m = middle(b, c); cut(a, b, m, depth + 1); cut(a, m, c, depth + 1); }
      else { const m = middle(c, a); cut(a, b, m, depth + 1); cut(m, b, c, depth + 1); }
    };
    for (let i = 0; i < n; i += 3) {
      const [a, b, c] = [0, 1, 2].map(k => index ? index.getX(i + k) : i + k);
      if (name === 'TERRAIN_LOW_DENSITY') cut(a, b, c, 0);
      else {
        const d = [off(a), off(b), off(c)];
        // Wall and promenade go wherever the new ones run; the breakwaters in the bay and the far south shore stay.
        if (Math.min(...d) > -17 && Math.min(...d) < 2.5) continue;
        kept.push(a, b, c);
      }
    }
    if (added) for (const k of names) {
      const from = g.attributes[k] as T.BufferAttribute, size = from.itemSize, all = new Float32Array((count + added) * size);
      for (let i = 0; i < count; i++) for (let c = 0; c < size; c++) all[i * size + c] = from.getComponent(i, c);
      all.set(extra[k], count * size); g.setAttribute(k, new T.BufferAttribute(all, size));
    }
    g.setIndex(kept); g.clearGroups();
  }
}

const wall = paint('#d3d5ce', .8), walk = paint('#ffffff', .78), rail = trim.clone();
/** The walk's slabs: 4 m along the shore by 2.1 m across, joints drawn in the stone (no separate strips, which flickered and crossed in the bends). */
const SLAB = [4, 2.1] as const;
{
  const W = 512, H = 256, data = new Uint8Array(W * H * 4), stone = [221, 216, 204], joint = [158, 148, 132];
  for (let i = 0; i < W * H; i++) data.set([...(i % W < 5 || i < W * 5 ? joint : stone), 255], i * 4);
  const map = new T.DataTexture(data, W, H); map.wrapS = map.wrapT = T.RepeatWrapping; map.colorSpace = T.SRGBColorSpace; map.magFilter = T.LinearFilter; map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true; map.anisotropy = 8; map.needsUpdate = true; walk.map = map;
}
for (const m of [wall, walk, rail]) recedeBeyondDistrict(m);
cutUnderPlatform(wall);
export { wall as shoreWall, walk as shoreWalk, rail as shoreRail };
let rises: number[] = [];
/** How far `shoreBank` raised the wall and walk over their usual level at the shore point nearest (x, z). */
export function shoreRise(x: number, z: number) {
  let best = Infinity, at = 0;
  path.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - z); if (d < best) { best = d; at = i; } });
  return rises[at] ?? 0;
}
/** Sea wall (5.2 m wide), parapet and waterfront walk (8 m) along the whole shore line, over the ground as it lies. Call before `trimShore`. */
export function shoreBank(environment: T.Object3D, open: (x: number, z: number) => boolean = () => false) {
  environment.updateMatrixWorld(true);
  const terrain = environment.getObjectByName('TERRAIN_LOW_DENSITY')!, ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0), from = new T.Vector3();
  const ground = (x: number, z: number) => { ray.set(from.set(Math.min(x, 688), 50, z), down); return ray.intersectObject(terrain, false)[0]?.point.y ?? -.35; };
  // The walk lies 0.13 m over the low ground (−0.35), as the surveyed promenade does, and rises smoothly with the ground where that is higher.
  const need = path.map((_, i) => Math.max(0, ...[-2, -9, -14].map(d => ground(...line(d)[i]) + .22)));
  const near = (a: number[], i: number) => a.slice(Math.max(0, i - 3), i + 4);
  const high = need.map((_, i) => Math.max(...near(need, i))), rise = high.map((_, i) => { const w = near(high, i); return w.reduce((a, b) => a + b) / w.length; });
  rises = rise;
  const root = new T.Group(); root.name = 'shore-bank';
  const add = (g: T.BufferGeometry, m: T.Material) => { const mesh = new T.Mesh(g, m); mesh.name = 'shore-bank'; mesh.receiveShadow = true; root.add(mesh); };
  add(extrudeShore([[-18, -.36], [-13.5, -.36], [-13.5, -.19], [-5.2, -.19]], rise, undefined, SLAB), walk);
  add(extrudeShore([[-5.2, -.4], [-5.2, .12], [.42, .12], [.42, -1.2]], rise), wall);
  // (The walk's strip under the ground, 13.5–18 m in, closes the holes the surveyed staircase leaves.) The parapet opens where the Q01 quay lands (surroundings-27).
  add(extrudeShore([[0, .1], [0, .45], [.5, .45], [.5, -.1]], rise, (x, z) => (x < -447 || x > -414 || z > 60) && !open(x, z)), rail);
  return root;
}
