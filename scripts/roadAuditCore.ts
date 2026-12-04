// Road-audit geometry checks (road-audit task, 2026-12-04): pure analysis over world-space triangles that scripts/roadAudit.ts reads
// from the live DEV scene. Finds only; nothing here changes the city. Units are metres, +X east, −Z north, Y up (src/layout.ts).
import { inPodTowerFrontage, LOTS, Q01_QUAY, changeSites, DRAWER_HOUSING, streets, STREET_KIT, BOULEVARD } from '../src/layout.ts';

/** One mesh as extracted: `tris` is flat world xyz, nine numbers per triangle. */
export type Mesh = { name: string; material: string; offset: number; kind: 'surface' | 'marking' | 'ground'; tris: number[] };
export type Finding = { check: string; x: number; z: number; objects: string; value: string };

/** Tolerances (metres unless noted); geometry-findings.md prints them in its header. */
export const TOL = {
  /** Two surfaces closer than this (plan) count as meeting; overlaps shallower than this are ignored. */
  join: .05,
  /** Gaps up to this wide are reported as joins that should meet; wider ones are separate surfaces. */
  joinSearch: 1.5,
  /** Height step at a join or overlap. */
  step: .05,
  /** Surface above the terrain under it by more than this: floating. */
  float: .3,
  /** Terrain above the surface by more than this: sunk (the ground hides the road). */
  sunk: .02,
  /** Overlapping surfaces whose heights differ by less than this can z-fight. */
  zfight: .02,
  /** A marking that continues across a break may shift sideways by at most this. */
  markLateral: .05,
  /** A marking end looks this far ahead (and for a partner end this close) before it counts as stopping. */
  markPair: 3,
  /** Smallest overlap with a lot footprint worth a line, m². */
  footprintArea: 1,
} as const;

const KEY = 1000; // vertex weld: 1 mm
const vkey = (x: number, y: number, z: number) => `${Math.round(x * KEY)},${Math.round(y * KEY)},${Math.round(z * KEY)}`;

export type Island = { id: number; mesh: Mesh; tris: number[]; minX: number; maxX: number; minZ: number; maxZ: number; edges: number[][]; dupes: number };

/** Connected pieces of each mesh (triangles sharing a welded vertex), with their plan bounds and boundary edges [x1,y1,z1,x2,y2,z2]. */
export function islands(meshes: Mesh[]): { list: Island[]; tri: Float64Array; owner: Int32Array } {
  const total = meshes.reduce((n, m) => n + m.tris.length / 9, 0), tri = new Float64Array(total * 9), owner = new Int32Array(total);
  const list: Island[] = [];
  let base = 0;
  for (const mesh of meshes) {
    const n = mesh.tris.length / 9, parent = Int32Array.from({ length: n }, (_, i) => i), firstAt = new Map<string, number>();
    const find = (i: number): number => { while (parent[i] !== i) i = parent[i] = parent[parent[i]]; return i; };
    for (let t = 0; t < n; t++) for (let v = 0; v < 3; v++) {
      const o = t * 9 + v * 3, k = vkey(mesh.tris[o], mesh.tris[o + 1], mesh.tris[o + 2]), f = firstAt.get(k);
      if (f === undefined) firstAt.set(k, t); else parent[find(t)] = find(f);
    }
    const groups = new Map<number, number[]>();
    for (let t = 0; t < n; t++) { const r = find(t); if (!groups.has(r)) groups.set(r, []); groups.get(r)!.push(t); }
    for (const ts of groups.values()) {
      const island: Island = { id: list.length, mesh, tris: [], minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, edges: [], dupes: 0 };
      const edgeCount = new Map<string, number[] | null>(), seen = new Set<string>();
      for (const t of ts) {
        const g = base + t, o = t * 9, p = mesh.tris.slice(o, o + 9);
        tri.set(p, g * 9); owner[g] = island.id; island.tris.push(g);
        const keys = [0, 1, 2].map(v => vkey(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]));
        const sorted = [...keys].sort().join('|');
        if (seen.has(sorted)) island.dupes++; else seen.add(sorted);
        for (let v = 0; v < 3; v++) {
          island.minX = Math.min(island.minX, p[v * 3]); island.maxX = Math.max(island.maxX, p[v * 3]);
          island.minZ = Math.min(island.minZ, p[v * 3 + 2]); island.maxZ = Math.max(island.maxZ, p[v * 3 + 2]);
          const w = (v + 1) % 3, ek = keys[v] < keys[w] ? `${keys[v]}/${keys[w]}` : `${keys[w]}/${keys[v]}`;
          edgeCount.set(ek, edgeCount.has(ek) ? null : [p[v * 3], p[v * 3 + 1], p[v * 3 + 2], p[w * 3], p[w * 3 + 1], p[w * 3 + 2]]);
        }
      }
      for (const e of edgeCount.values()) if (e && Math.hypot(e[3] - e[0], e[5] - e[2]) > 1e-4) island.edges.push(e);
      list.push(island);
    }
    base += n;
  }
  return { list, tri, owner };
}

/** Uniform plan grid of ids by bounds. */
export class Grid {
  cells = new Map<string, number[]>();
  cell: number;
  constructor(cell: number) { this.cell = cell; }
  add(id: number, minX: number, maxX: number, minZ: number, maxZ: number) {
    for (let i = Math.floor(minX / this.cell); i <= Math.floor(maxX / this.cell); i++)
      for (let j = Math.floor(minZ / this.cell); j <= Math.floor(maxZ / this.cell); j++) {
        const k = `${i},${j}`; let c = this.cells.get(k); if (!c) this.cells.set(k, c = []); c.push(id);
      }
  }
  at(x: number, z: number) { return this.cells.get(`${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`) ?? []; }
  near(x: number, z: number, r: number) {
    const out = new Set<number>();
    for (let i = Math.floor((x - r) / this.cell); i <= Math.floor((x + r) / this.cell); i++)
      for (let j = Math.floor((z - r) / this.cell); j <= Math.floor((z + r) / this.cell); j++) for (const id of this.cells.get(`${i},${j}`) ?? []) out.add(id);
    return out;
  }
}

/** Height of triangle `g` at (x, z), or null when the point lies outside it in plan. */
export function triHeight(tri: Float64Array, g: number, x: number, z: number) {
  const o = g * 9, ax = tri[o], az = tri[o + 2], bx = tri[o + 3], bz = tri[o + 5], cx = tri[o + 6], cz = tri[o + 8];
  const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
  if (Math.abs(d) < 1e-12) return null;
  const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v, e = -1e-7;
  return u >= e && v >= e && w >= e ? u * tri[o + 1] + v * tri[o + 4] + w * tri[o + 7] : null;
}

/** Plan distance from (px, pz) to segment a–b, with the segment parameter. */
function segPoint(px: number, pz: number, ax: number, az: number, bx: number, bz: number) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz, t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return { d: Math.hypot(px - ax - t * dx, pz - az - t * dz), t };
}

export type Scene = ReturnType<typeof index>;
/** Islands plus lookup grids: triangles (4 m cells) and boundary edges (2 m cells). */
export function index(meshes: Mesh[]) {
  const { list, tri, owner } = islands(meshes), triGrid = new Grid(4), edgeGrid = new Grid(2), edges: { island: number; e: number[] }[] = [];
  for (const isl of list) {
    for (const g of isl.tris) {
      const o = g * 9;
      triGrid.add(g, Math.min(tri[o], tri[o + 3], tri[o + 6]), Math.max(tri[o], tri[o + 3], tri[o + 6]), Math.min(tri[o + 2], tri[o + 5], tri[o + 8]), Math.max(tri[o + 2], tri[o + 5], tri[o + 8]));
    }
    for (const e of isl.edges) { edges.push({ island: isl.id, e }); edgeGrid.add(edges.length - 1, Math.min(e[0], e[3]), Math.max(e[0], e[3]), Math.min(e[2], e[5]), Math.max(e[2], e[5])); }
  }
  /** Heights of every island under (x, z) whose kind passes `kinds`, as [island id, y]. */
  const hits = (x: number, z: number, keep: (i: Island) => boolean) => {
    const out: [number, number][] = [];
    for (const g of triGrid.at(x, z)) { const isl = list[owner[g]]; if (!keep(isl)) continue; const y = triHeight(tri, g, x, z); if (y !== null) out.push([isl.id, y]); }
    return out;
  };
  const heightOn = (id: number, x: number, z: number) => { for (const g of triGrid.at(x, z)) if (owner[g] === id) { const y = triHeight(tri, g, x, z); if (y !== null) return y; } return null; };
  /** Nearest boundary point of island `id` to (x, z) within `r`: distance and its height. */
  const toBoundary = (id: number, x: number, z: number, r: number) => {
    let best = { d: Infinity, y: 0, x: 0, z: 0 };
    for (const k of edgeGrid.near(x, z, r)) {
      const { island, e } = edges[k]; if (island !== id) continue;
      const { d, t } = segPoint(x, z, e[0], e[2], e[3], e[5]);
      if (d < best.d) best = { d, y: e[1] + (e[4] - e[1]) * t, x: e[0] + (e[3] - e[0]) * t, z: e[2] + (e[5] - e[2]) * t };
    }
    return best;
  };
  return { list, tri, owner, triGrid, edgeGrid, edges, hits, heightOn, toBoundary };
}

const f2 = (n: number) => n.toFixed(2);
const label = (i: Island) => `${i.mesh.name}#${i.id}[${i.mesh.material}${i.mesh.offset ? ` off ${i.mesh.offset}` : ''}]`;
/** Points every `step` m along island `i`'s boundary. */
function* alongBoundary(i: Island, step: number) {
  for (const e of i.edges) {
    const n = Math.max(1, Math.ceil(Math.hypot(e[3] - e[0], e[5] - e[2]) / step));
    for (let k = 0; k <= n; k++) { const t = k / n; yield [e[0] + (e[3] - e[0]) * t, e[1] + (e[4] - e[1]) * t, e[2] + (e[5] - e[2]) * t]; }
  }
}
/** Sample points on a `step` m lattice inside island `i` (plan), with its height. */
function* inside(s: Scene, i: Island, step: number) {
  for (let x = Math.ceil(i.minX / step) * step; x <= i.maxX; x += step)
    for (let z = Math.ceil(i.minZ / step) * step; z <= i.maxZ; z += step) { const y = s.heightOn(i.id, x, z); if (y !== null) yield [x, y, z]; }
}
const overlapsBox = (a: Island, b: Island, pad: number) => a.minX - pad <= b.maxX && b.minX - pad <= a.maxX && a.minZ - pad <= b.maxZ && b.minZ - pad <= a.maxZ;

/** Joins between road surfaces: gaps (`join-gap`), overlaps (`join-overlap`), height steps where they meet (`join-step`) and
 *  coplanar overlaps that can z-fight (`zfight` at the same polygon offset, `coplanar-layered` at different offsets). */
export function joinChecks(s: Scene): Finding[] {
  const out: Finding[] = [], surf = s.list.filter(i => i.mesh.kind === 'surface');
  for (let ai = 0; ai < surf.length; ai++) for (let bi = ai + 1; bi < surf.length; bi++) {
    const a = surf[ai], b = surf[bi];
    if (!overlapsBox(a, b, TOL.joinSearch)) continue;
    // Penetration: the deepest point of either boundary inside the other surface.
    let depth = 0, at = [0, 0], dyMin = Infinity, dyMax = -Infinity;
    for (const [p, q] of [[a, b], [b, a]] as const) for (const [x, y, z] of alongBoundary(p, .5)) {
      const yq = s.heightOn(q.id, x, z); if (yq === null) continue;
      const d = s.toBoundary(q.id, x, z, 30).d;
      const dy = Math.abs(y - yq);
      if (d > TOL.join) { dyMin = Math.min(dyMin, dy); dyMax = Math.max(dyMax, dy); }
      if (d > depth) { depth = d; at = [x, z]; }
    }
    const objects = `${label(a)} + ${label(b)}`;
    if (depth > TOL.join) {
      // Shared area on a 1 m lattice (thin overlaps read 0 m²; the depth still measures them).
      let area = 0, zf = 0, zx = 0, zz = 0;
      const small = (a.maxX - a.minX) * (a.maxZ - a.minZ) <= (b.maxX - b.minX) * (b.maxZ - b.minZ) ? a : b, other = small === a ? b : a;
      for (const [x, y, z] of inside(s, small, 1)) { const yo = s.heightOn(other.id, x, z); if (yo === null) continue; area++; if (Math.abs(y - yo) < TOL.zfight) { if (!zf) { zx = x; zz = z; } zf++; } }
      out.push({ check: 'join-overlap', x: at[0], z: at[1], objects, value: `depth ${f2(depth)} m, area ≈${area} m², ΔY ${f2(dyMin === Infinity ? 0 : dyMin)}–${f2(dyMax === -Infinity ? 0 : dyMax)} m` });
      if (zf) out.push({ check: a.mesh.offset === b.mesh.offset ? 'zfight' : 'coplanar-layered', x: zx, z: zz, objects, value: `≈${zf} m² within ${TOL.zfight} m, offsets ${a.mesh.offset}/${b.mesh.offset}` });
      continue;
    }
    // Closest boundary points.
    let best = { d: Infinity, x: 0, z: 0, dy: 0 };
    for (const [x, y, z] of alongBoundary(a, .25)) {
      if (x < b.minX - TOL.joinSearch || x > b.maxX + TOL.joinSearch || z < b.minZ - TOL.joinSearch || z > b.maxZ + TOL.joinSearch) continue;
      const q = s.toBoundary(b.id, x, z, TOL.joinSearch);
      if (q.d < best.d) best = { d: q.d, x: (x + q.x) / 2, z: (z + q.z) / 2, dy: y - q.y };
    }
    if (best.d > TOL.join && best.d <= TOL.joinSearch) out.push({ check: 'join-gap', x: best.x, z: best.z, objects, value: `gap ${f2(best.d)} m, ΔY ${f2(best.dy)} m` });
    else if (best.d <= TOL.join && Math.abs(best.dy) > TOL.step) out.push({ check: 'join-step', x: best.x, z: best.z, objects, value: `ΔY ${f2(best.dy)} m at the join` });
  }
  return out;
}

/** Clusters of flagged samples (within `link` m) → one finding each at the sample with the largest |value|. */
function cluster(points: { x: number; z: number; v: number }[], link: number) {
  const groups: (typeof points)[] = [];
  for (const p of points) {
    const hit = groups.filter(g => g.some(q => Math.hypot(q.x - p.x, q.z - p.z) <= link));
    if (!hit.length) groups.push([p]);
    else { hit[0].push(p); for (const g of hit.slice(1)) { hit[0].push(...g); groups.splice(groups.indexOf(g), 1); } }
  }
  return groups.map(g => ({ worst: g.reduce((m, p) => Math.abs(p.v) > Math.abs(m.v) ? p : m), n: g.length }));
}

/** Surfaces above (`float`) or below (`sunk`) the terrain under them, sampled every `step` m; without terrain the ground plane y 0. */
export function groundChecks(s: Scene, step = 4): Finding[] {
  const out: Finding[] = [];
  for (const i of s.list) {
    if (i.mesh.kind !== 'surface') continue;
    const up: { x: number; z: number; v: number }[] = [], down: typeof up = [];
    let plane = 0;
    for (const [x, y, z] of inside(s, i, step)) {
      const ground = s.hits(x, z, g => g.mesh.kind === 'ground');
      const gy = ground.length ? Math.max(...ground.map(h => h[1])) : 0;
      if (!ground.length) plane++;
      const dy = y - gy;
      if (dy > TOL.float) up.push({ x, z, v: dy }); else if (dy < -TOL.sunk) down.push({ x, z, v: dy });
    }
    for (const [check, pts] of [['float', up], ['sunk', down]] as const)
      for (const { worst, n } of cluster(pts, step * 1.6)) out.push({ check, x: worst.x, z: worst.z, objects: label(i), value: `${check === 'float' ? '+' : ''}${f2(worst.v)} m vs ${s.hits(worst.x, worst.z, g => g.mesh.kind === 'ground').length ? 'terrain' : 'ground plane y 0'} (${n} samples × ${step} m)` });
    void plane;
  }
  return out;
}

/** Lot footprints from docs/QUESTION_ROTATION_PLAN.md §2 (positions and sizes as src/layout.ts carries them). */
export const FOOTPRINTS: { id: string; inside: (x: number, z: number) => boolean }[] = [
  { id: 'Q01 east-bay-station (Q01_QUAY)', inside: (x, z) => x > Q01_QUAY.x - 65 && x < Q01_QUAY.x + Q01_QUAY.depth && Math.abs(z - Q01_QUAY.z) < Q01_QUAY.width / 2 },
  { id: 'Q02-A q02-west-sea', inside: square(LOTS['q02-west-sea']) },
  { id: 'Q02-B q02-bay-flower', inside: circle(LOTS['q02-bay-flower']) },
  { id: 'Q02-C q02-farm-south', inside: square(LOTS['q02-farm-south']) },
  // 49 × 31 m: the R2 envelope X −128.6…−79.4, Z 67.3…92.8 plus the 6 m forecourt on its −Z front (layout.ts LOTS comment).
  { id: 'Q03 drawer-housing', inside: (x, z) => x >= DRAWER_HOUSING.x - 24.6 && x <= DRAWER_HOUSING.x + 24.6 && z >= 61.3 && z <= 92.8 },
  { id: 'Q04 west-homes', inside: circle(LOTS['west-homes']) },
  { id: 'Q05 ne-park', inside: square(LOTS['ne-park']) },
  { id: 'Q06-A q06-land-refuge', inside: circle(LOTS['q06-land-refuge']) },
  { id: 'Q06-B q06-floating-civic', inside: circle(LOTS['q06-floating-civic']) },
  { id: 'Q06-C storm-island', inside: circle(LOTS['storm-island']) },
  { id: 'Q07 pod-tower (62 × 55 m + walk)', inside: (x, z) => inPodTowerFrontage(x, z) },
  { id: 'Q08 south-cycle', inside: circle(LOTS['south-cycle']) },
  { id: 'Q09 SW (changeSites.sw 48 × 40 m)', inside: (x, z) => Math.abs(x - changeSites.sw.x) <= changeSites.sw.w * changeSites.sw.scale / 2 && Math.abs(z - changeSites.sw.z) <= changeSites.sw.d * changeSites.sw.scale / 2 },
];
function square(l: { x: number; z: number; size: number }) { return (x: number, z: number) => Math.abs(x - l.x) <= l.size / 2 && Math.abs(z - l.z) <= l.size / 2; }
function circle(l: { x: number; z: number; size: number }) { return (x: number, z: number) => Math.hypot(x - l.x, z - l.z) <= l.size / 2; }

/** Road surface inside a lot footprint, sampled on a 1 m lattice. */
export function footprintChecks(s: Scene, footprints = FOOTPRINTS): Finding[] {
  const out: Finding[] = [];
  for (const i of s.list) {
    if (i.mesh.kind !== 'surface') continue;
    const per = new Map<string, number[]>();
    for (const [x, , z] of inside(s, i, 1)) for (const f of footprints) if (f.inside(x, z)) { const a = per.get(f.id) ?? [0, 0, 0]; a[0]++; a[1] += x; a[2] += z; per.set(f.id, a); }
    for (const [id, [n, sx, sz]] of per) if (n >= TOL.footprintArea) out.push({ check: 'footprint', x: sx / n, z: sz / n, objects: `${label(i)} ∩ ${id}`, value: `≈${n} m² inside the lot` });
  }
  return out;
}

/** Ends of marking strips: boundary edges under 1.5 m whose neighbours both turn by 60° or more; `dir` points out of the strip. */
export function markingEnds(s: Scene) {
  const ends: { island: number; x: number; z: number; y: number; dx: number; dz: number }[] = [];
  for (const i of s.list) {
    // Strips only: lamp rings and other small marks on the line meshes are under 3 m across.
    if (i.mesh.kind !== 'marking' || Math.max(i.maxX - i.minX, i.maxZ - i.minZ) < 3) continue;
    const k = (x: number, z: number) => `${Math.round(x * KEY)},${Math.round(z * KEY)}`, at = new Map<string, number[][]>();
    for (const e of i.edges) for (const [x, z] of [[e[0], e[2]], [e[3], e[5]]]) { const key = k(x, z); if (!at.has(key)) at.set(key, []); at.get(key)!.push(e); }
    for (const e of i.edges) {
      const len = Math.hypot(e[3] - e[0], e[5] - e[2]); if (len > 1.5) continue;
      const ux = (e[3] - e[0]) / len, uz = (e[5] - e[2]) / len;
      // Both neighbours turn away by 60° or more and are longer than the cap (the strip's sides).
      const turn = (x: number, z: number) => { const ns = (at.get(k(x, z)) ?? []).filter(n => n !== e); return ns.length > 0 && ns.every(n => {
        const l = Math.hypot(n[3] - n[0], n[5] - n[2]); return l > len && Math.abs(((n[3] - n[0]) * ux + (n[5] - n[2]) * uz) / l) < .5;
      }); };
      if (!turn(e[0], e[2]) || !turn(e[3], e[5])) continue;
      const mx = (e[0] + e[3]) / 2, mz = (e[2] + e[5]) / 2;
      // Outward: away from the far ends of the two side edges.
      let cx = 0, cz = 0, n = 0;
      for (const [x, z] of [[e[0], e[2]], [e[3], e[5]]]) for (const f of at.get(k(x, z))!) if (f !== e) {
        const far = k(f[0], f[2]) === k(x, z) ? [f[3], f[5]] : [f[0], f[2]]; cx += far[0]; cz += far[1]; n++;
      }
      let dx = -uz, dz = ux; if ((mx - cx / n) * dx + (mz - cz / n) * dz < 0) { dx = -dx; dz = -dz; }
      ends.push({ island: i.id, x: mx, z: mz, y: (e[1] + e[4]) / 2, dx, dz });
    }
  }
  return ends;
}

/** Distance `d` along a layout centreline (metres) nearest to (x, z), and how far off it the point lies. */
export function along(line: readonly (readonly number[])[], x: number, z: number) {
  let best = { d: 0, off: Infinity }, run = 0;
  for (let k = 0; k + 1 < line.length; k++) {
    const [ax, , az] = line[k], [bx, , bz] = line[k + 1], { d, t } = segPoint(x, z, ax, az, bx, bz), l = Math.hypot(bx - ax, bz - az);
    if (d < best.off) best = { d: run + t * l, off: d };
    run += l;
  }
  return best;
}
/** The declared planter gaps and crossings a marking end at (x, z) sits in, if any (STREET_KIT on streets[0], BOULEVARD on streets[1]). */
export function declaredBreak(x: number, z: number) {
  const tags: string[] = [];
  const a = along(streets[0], x, z), b = along(streets[1], x, z), within = (d: number, [f, t]: readonly number[]) => d >= f - 2 && d <= t + 2;
  if (a.off < 25) {
    for (const g of [...STREET_KIT.gaps.inside, ...STREET_KIT.gaps.outside]) if (within(a.d, g)) tags.push(`STREET_KIT gap ${g[0]}–${g[1]}`);
    for (const c of STREET_KIT.crossings) if (Math.abs(a.d - c) <= 8) tags.push(`STREET_KIT crossing ${c}`);
  }
  if (b.off < 30) {
    for (const g of [...BOULEVARD.gaps.median, ...BOULEVARD.gaps.terraces]) if (within(b.d, g)) tags.push(`BOULEVARD gap ${g[0]}–${g[1]}`);
    for (const c of BOULEVARD.crossings) if (Math.abs(b.d - c) <= 8) tags.push(`BOULEVARD crossing ${c}`);
  }
  return tags;
}

/** Marking ends: a partner end facing back within `markPair` m that is shifted sideways is a `marking-jump`; an end with road surface
 *  still under it `markPair` m ahead and no partner is a `marking-stop` (value: how far the surface runs on, up to 60 m). */
export function markingChecks(s: Scene): Finding[] {
  const out: Finding[] = [], ends = markingEnds(s), grid = new Grid(4);
  ends.forEach((e, k) => grid.add(k, e.x, e.x, e.z, e.z));
  const surfaceAt = (x: number, z: number) => s.hits(x, z, i => i.mesh.kind === 'surface').length > 0;
  ends.forEach((e, k) => {
    let partner: { lateral: number; gap: number; other: number } | null = null;
    for (const j of grid.near(e.x, e.z, TOL.markPair)) {
      if (j === k) continue;
      const o = ends[j], vx = o.x - e.x, vz = o.z - e.z, ahead = vx * e.dx + vz * e.dz;
      if (ahead < -.01 || ahead > TOL.markPair || e.dx * o.dx + e.dz * o.dz > -.7) continue;
      const lateral = Math.abs(vx * -e.dz + vz * e.dx);
      if (lateral < 1 && (!partner || lateral < partner.lateral)) partner = { lateral, gap: ahead, other: j };
    }
    const name = label(s.list[e.island]), tags = declaredBreak(e.x, e.z), note = tags.length ? `; at ${tags.join(', ')}` : '';
    if (partner) {
      if (partner.lateral > TOL.markLateral && partner.other > k) out.push({ check: 'marking-jump', x: e.x, z: e.z, objects: `${name} → ${label(s.list[ends[partner.other].island])}`, value: `lateral ${f2(partner.lateral)} m over a ${f2(partner.gap)} m break${note}` });
      return;
    }
    if (!surfaceAt(e.x + e.dx * TOL.markPair, e.z + e.dz * TOL.markPair)) return;
    let run = TOL.markPair; while (run < 60 && surfaceAt(e.x + e.dx * (run + 1), e.z + e.dz * (run + 1))) run++;
    out.push({ check: 'marking-stop', x: e.x, z: e.z, objects: name, value: `road runs on ${run >= 60 ? '≥60' : run} m past the end${note}` });
  });
  return out;
}

/** Triangles repeated inside one island (same three welded vertices). */
export function duplicateChecks(s: Scene): Finding[] {
  return s.list.filter(i => i.dupes && i.mesh.kind !== 'ground').map(i => ({ check: 'duplicate-tris', x: (i.minX + i.maxX) / 2, z: (i.minZ + i.maxZ) / 2, objects: label(i), value: `${i.dupes} repeated triangles` }));
}

export function audit(meshes: Mesh[]) {
  const s = index(meshes);
  return { scene: s, findings: [...joinChecks(s), ...groundChecks(s), ...footprintChecks(s), ...markingChecks(s), ...duplicateChecks(s)] };
}

/** geometry-findings.md: tolerances as key = value lines, then one table row per finding. */
export function findingsMarkdown(findings: Finding[], source: Record<string, string>) {
  const esc = (t: string) => t.replace(/\|/g, '\\|');
  return [
    '# Road audit: geometry findings', '',
    ...Object.entries(source).map(([k, v]) => `- ${k}: ${v}`),
    ...Object.entries(TOL).map(([k, v]) => `- tolerance ${k}: ${v}${k === 'footprintArea' ? ' m²' : ' m'}`), '',
    '| check | x | z | objects | measured |', '|---|---|---|---|---|',
    ...findings.map(f => `| ${f.check} | ${f.x.toFixed(1)} | ${f.z.toFixed(1)} | ${esc(f.objects)} | ${esc(f.value)} |`), '',
  ].join('\n');
}
