// The 2027 shore, fitted to the line the 2127 shore already follows (R6, rex 2026-12-22): the two eras share `shoreLine` (layout.ts), so land
// neither appears nor vanishes when the wave passes. The GLBs stay as delivered; like paving27.ts and trench27.ts this trims and adds at load.
//   A  north-east lawn: cut back to the line, with a waterfront path in place of the paths that ran out over the sea.
//   C  north-east corner: lawn filled out to the line's round corner.
//   D  east shore: a stone quay about 20 m wide from the lawn's ruled edge (x 690) to the line.
//   F  west shore: boards over the open slit between the boardwalk and its sea wall.
// Metres `d` are inland of the line, which is the sea's edge.
import * as T from 'three';
import { offsetPath, resample, type P2 } from './drapedGround.ts';
import { shoreLine } from './layout.ts';
import { clip, reshape, type Cut, type Polygon } from './paving27.ts';

/** The edge of the 2127 land: its shore line and the 18 m of steps and marsh outside it. South to north to west, sea on the right. */
export const coastLine: readonly P2[] = (() => { const line = offsetPath(resample(shoreLine, 8), -18); return [[line[0][0], 1340], ...line]; })();
/** Old straight edges of the 2027 lawn, and the ends of the works: the Arena's paving (north and south side), the south end, the core/mid seam. */
const NORTH = -535, EAST = 690, WEST = 18.2, ARENA = [-106.9, 164.6], SOUTH = 1337, SEAM = 600;
const mix = T.MathUtils.lerp;

/** The part of a path with z between z0 and z1, cut exactly there. */
function between(path: readonly P2[], z0: number, z1: number): P2[] {
  const out: P2[] = [];
  path.forEach((b, i) => {
    const a = path[i - 1];
    if (a) for (const z of a[1] > b[1] ? [z1, z0] : [z0, z1]) if ((a[1] - z) * (b[1] - z) < 0) out.push([mix(a[0], b[0], (z - a[1]) / (b[1] - a[1])), z]);
    if (b[1] >= z0 && b[1] <= z1) out.push(b);
  });
  return out;
}
/** The sea's edge from the Arena round the corner to the lawn spit beside the DECKS pier, where the existing shore takes over. */
const northEdge: readonly P2[] = resample([...between(coastLine.filter(([x, z]) => x > 34 && z < 0), -900, ARENA[0]),
  [WEST, -360.6], [-10.5, -355.3], [-10.5, -348.6]], 4);
/** z on a path that runs steadily west, by x. */
function level(path: readonly P2[]) {
  const line = [...path].sort((a, b) => a[0] - b[0]);
  return (x: number) => {
    const k = T.MathUtils.clamp(line.findIndex(p => p[0] >= x), 1, line.length - 1), [a, b] = [line[k - 1], line[k]];
    return mix(a[1], b[1], (x - a[0]) / (b[0] - a[0]));
  };
}
/** Coping: 0.6 to 3.6 m inside the sea's edge. The lawn ends under it. */
const COPING = [.6, 3.6], LAWN_END = 3;
const lawnEnd = offsetPath(northEdge, LAWN_END), cutAt = level(lawnEnd.filter(([x]) => x > 17 && x < 520));
/** Where the cut line leaves the old north edge: west of it land goes, east of it land comes. */
export const TURN = (() => { let x = 400; while (cutAt(x) > NORTH) x += .25; return x; })();
/** Whether (x, z) lay on the part of the 2027 lawn that is now sea or its coping. */
export const offshore27 = (x: number, z: number, margin = 0) => x > WEST - .5 && x < TURN && z < cutAt(x) + margin;

/** The waterfront path: from the end of the beach boardwalk along the new shore into the path east of the cut. 3 m of boards. */
export const PATH_WIDTH = 3, PATH_EAST = 450;
export const shorePath: readonly P2[] = (() => {
  const beside = offsetPath(northEdge, 9.5).filter(([x]) => x > 76 && x < 418);
  const controls = [[450, -519.86], [440, -519], [429, -516.4], ...beside.filter((_, i) => i % 5 === 0), [60, -372.6], [46, -361.5], [33, -349.7], [23, -342.3]];
  return new T.CatmullRomCurve3(controls.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal').getSpacedPoints(240).map(p => [p.x, p.z] as P2);
})();
const pathInside = level(offsetPath(shorePath, PATH_WIDTH / 2));
/** Metres from the waterfront path's centre line. */
export const toShorePath = (x: number, z: number) => Math.min(...shorePath.slice(1).map((b, i) => {
  const a = shorePath[i], dx = b[0] - a[0], dz = b[1] - a[1], u = T.MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u);
}));
/** The three walks that ran out over the cut lawn, by the start of their traced line: the share of `shorePath` each now takes, from its west end.
 *  The last one goes on from there along its own old line. */
export const SHORE_WALKS: readonly { start: P2; from: number; to: number; joins?: boolean }[] = [
  { start: [243, -533], from: .36, to: .72 }, { start: [299, -533], from: .74, to: 1, joins: true }, { start: [23, -473], from: 0, to: .34 },
];
/** Trees and benches that stood on the cut lawn, on the coping or in the path. */
export const cleared27 = (x: number, z: number) => offshore27(x, z, 1.4) || z < -330 && toShorePath(x, z) < PATH_WIDTH / 2 + .9;

type Ground = { y: number; uv: P2; color: T.Color };
/** Reads the delivered lawn: height, texture position and tint at any point on it. */
function lawnReader(lawn: T.BufferGeometry) {
  const { position: p, uv, color } = lawn.attributes, index = lawn.index!, cells = new Map<string, number[]>(), S = 40;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map(k => index.getX(i + k)), x = [a, b, c].map(j => p.getX(j)), z = [a, b, c].map(j => p.getZ(j));
    if (Math.abs((x[1] - x[0]) * (z[2] - z[0]) - (z[1] - z[0]) * (x[2] - x[0])) < 1e-3) continue;
    for (let u = Math.floor(Math.min(...x) / S); u <= Math.floor(Math.max(...x) / S); u++) for (let v = Math.floor(Math.min(...z) / S); v <= Math.floor(Math.max(...z) / S); v++) {
      const key = `${u},${v}`; if (!cells.has(key)) cells.set(key, []); cells.get(key)!.push(i);
    }
  }
  return (x: number, z: number): Ground | undefined => {
    let best: Ground | undefined;
    for (const i of cells.get(`${Math.floor(x / S)},${Math.floor(z / S)}`) ?? []) {
      const [a, b, c] = [0, 1, 2].map(k => index.getX(i + k)), ax = p.getX(a), az = p.getZ(a);
      const bx = p.getX(b) - ax, bz = p.getZ(b) - az, cx = p.getX(c) - ax, cz = p.getZ(c) - az, det = bx * cz - bz * cx;
      const v = ((x - ax) * cz - (z - az) * cx) / det, w = (bx * (z - az) - bz * (x - ax)) / det, u = 1 - v - w;
      if (Math.min(u, v, w) < -1e-4) continue;
      const at = (m: T.BufferAttribute | T.InterleavedBufferAttribute, k: number) => u * m.getComponent(a, k) + v * m.getComponent(b, k) + w * m.getComponent(c, k), y = at(p, 1);
      if (!best || y > best.y) best = { y, uv: [at(uv, 0), at(uv, 1)], color: new T.Color(at(color, 0), at(color, 1), at(color, 2)) };
    }
    return best;
  };
}

/** A run of the delivered lawn (about 11,000 m² north of Aqua City) came with its vertex tint left at full brightness, which showed as a jagged
 *  yellow-green band. Give those corners the tint of the ordinary lawn around them. */
export function evenLawn(lawn: T.BufferGeometry) {
  const { position: p, color } = lawn.attributes, bare: number[] = [], sound: number[] = [];
  for (let i = 0; i < p.count; i++) (color.getX(i) > .98 && color.getY(i) > .98 && color.getZ(i) < .85 ? bare : sound).push(i);
  if (!bare.length) return;
  const box = new T.Box2(), v = new T.Vector2();
  for (const i of bare) box.expandByPoint(v.set(p.getX(i), p.getZ(i)));
  box.expandByScalar(60);
  const near = sound.filter(i => box.containsPoint(v.set(p.getX(i), p.getZ(i))));
  for (const i of bare) {
    const sum = [0, 0, 0]; let total = 0;
    for (const j of near) {
      const d2 = (p.getX(i) - p.getX(j)) ** 2 + (p.getZ(i) - p.getZ(j)) ** 2, w = 1 / (d2 + .01) ** 2;
      total += w; for (let k = 0; k < 3; k++) sum[k] += w * color.getComponent(j, k);
    }
    for (let k = 0; k < 3; k++) color.setComponent(i, k, sum[k] / total);
  }
}

type Corner = { x: number; y: number; z: number; u: number; v: number };
class Surface {
  private at: number[] = []; private uv: number[] = []; private tint: number[] = [];
  /** Faces are turned to the sky; walls keep the order given. */
  face(corners: readonly Corner[], colour: (c: Corner) => T.Color) {
    const [a, b, c] = corners, flip = (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x) > 0;
    for (const p of flip ? [a, c, b] : [a, b, c]) { const t = colour(p); this.at.push(p.x, p.y, p.z); this.uv.push(p.u, p.v); this.tint.push(t.r, t.g, t.b); }
  }
  quad(a: Corner, b: Corner, c: Corner, d: Corner, colour: (c: Corner) => T.Color) { this.face([a, b, c], colour); this.face([a, c, d], colour); }
  mesh(name: string, material: T.Material) {
    const g = new T.BufferGeometry(), n = this.at.length / 3;
    g.setAttribute('position', new T.Float32BufferAttribute(this.at, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3));
    g.setIndex(Array.from({ length: n }, (_, i) => i)); g.computeVertexNormals();
    const mesh = new T.Mesh(g, material); mesh.name = name; mesh.receiveShadow = true;
    return mesh;
  }
}
const STONE = new T.Color(.566, .545, .484), BOARDS = new T.Color(.453, .551, .516), LAWN = new T.Color(.26, .347, .29), stone = () => STONE, boards = () => BOARDS;

/** A section swept along the sea's edge: `profile(i)` gives [metres inland, y] from the land to the sea at each point of `path`. */
function sweep(out: Surface, path: readonly P2[], profile: (i: number) => readonly (readonly [number, number])[]) {
  const rows = path.map((_, i) => profile(i)), lines = rows[0].map((_, k) => { const seen = new Map<number, P2[]>(); return path.map((__, i) => { const d = rows[i][k][0]; let l = seen.get(d); if (!l) seen.set(d, l = offsetPath(path, d)); return l[i]; }); });
  let run = 0;
  const row = (i: number) => { let across = 0; return rows[i].map(([d, y], k): Corner => { if (k) across += Math.hypot(d - rows[i][k - 1][0], y - rows[i][k - 1][1]); return { x: lines[k][i][0], y, z: lines[k][i][1], u: run / 2, v: across / 2 }; }); };
  let last = row(0);
  for (let i = 1; i < path.length; i++) {
    run += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
    const next = row(i);
    for (let k = 1; k < next.length; k++) out.quad(last[k - 1], last[k], next[k], next[k - 1], stone);
    last = next;
  }
  // Close both ends down to the sea bed.
  for (const end of [row(0), last]) for (let k = 1; k < end.length; k++) out.quad(end[k - 1], end[k], { ...end[k], y: -1.6 }, { ...end[k - 1], y: -1.6 }, stone);
}
/** Level of the coping over ground at `y`, evened out along the shore. The low lawn (−0.35) gets the west shore's sea wall height, 0.12. */
const copingOver = (y: readonly number[]) => y.map((_, i) => { const near = y.slice(Math.max(0, i - 4), i + 5).map(v => Math.max(.12, v + .15)); return Math.max(y[i] + .08, near.reduce((a, b) => a + b) / near.length); });
const FOOT = [-1.4, -1.6] as const;

/** Edges with a face on one side only, where both ends lie in `within`. */
function looseEdges(g: T.BufferGeometry, within: (x: number, z: number) => boolean) {
  const { position: p, uv } = g.attributes, index = g.index!, once = new Map<string, [Corner, Corner]>();
  const corner = (i: number): Corner => ({ x: p.getX(i), y: p.getY(i), z: p.getZ(i), u: uv.getX(i), v: uv.getY(i) }), name = (c: Corner) => `${c.x.toFixed(2)},${c.z.toFixed(2)}`;
  for (let i = 0; i < index.count; i += 3) for (let k = 0; k < 3; k++) {
    const a = corner(index.getX(i + k)), b = corner(index.getX(i + (k + 1) % 3));
    if (!within(a.x, a.z) || !within(b.x, b.z)) continue;
    const key = [name(a), name(b)].sort().join(' ');
    if (!once.delete(key)) once.set(key, [a, b]);
  }
  return [...once.values()];
}
/** The lawn's few metres beyond its old edge at (695, 795) lay level with the new quay. The spit beside the Arena stays. */
const trimEast = (o: T.Mesh) => reshape(o.geometry, tri => tri.every(v => v.x <= EAST + .01 || v.z < ARENA[1]) ? undefined : [clip(tri, x => EAST - x)[0]].filter(p => p.length >= 3));

/** Trims the lawn, paths, wall and rails of the core north of the new shore. */
function cutNorth(o: T.Mesh) {
  const lawn = o.name === 'Z27_A_ground_3', wall = o.name === 'Z27_A_ground_1', deck = o.name === 'Z27_A_roads_1', paint = o.name === 'Z27_A_roads_2';
  if (!lawn && !wall && !deck && !paint) return;
  const limit = deck ? (x: number) => pathInside(x) : cutAt, end = deck ? PATH_EAST : TURN;
  const xs = (deck ? offsetPath(shorePath, PATH_WIDTH / 2) : lawnEnd).map(p => p[0]).filter(x => x > WEST && x < end).sort((a, b) => a - b);
  reshape(o.geometry, tri => {
    if (tri.every(v => v.x <= WEST + .01 && v.z > -360.5) && !paint) return;
    if (tri.every(v => v.x < WEST - .1 || v.x > EAST + 1) || tri.every(v => v.z > -330)) return;
    // The rail along the old north and west edges goes with them; posts stand up to 1.25 m over the lawn.
    if (paint && tri.every(v => v.z < NORTH + .5 && v.x > WEST - .1 || v.x < WEST + .5 && v.x > WEST - .1 && v.z < -359)) return [];
    // What is left of the old path to (225, -419) would end in the grass a few steps from the new one.
    if (deck && tri.every(v => v.x > 100 && v.x < 235)) return [];
    if (tri.every(v => v.x >= end || v.z >= limit(v.x) + .001)) return;
    if (paint) { const x = (tri[0].x + tri[1].x + tri[2].x) / 3, z = (tri[0].z + tri[1].z + tri[2].z) / 3; return x < end && z < limit(x) ? [] : undefined; }
    // Within one stretch between corners the edge is straight: split there, then cut once.
    const x0 = Math.min(...tri.map(v => v.x)), x1 = Math.max(...tri.map(v => v.x)), keep: Polygon[] = [];
    let rest: Polygon = tri;
    for (const x of [...xs.filter(x => x > x0 && x < x1), end]) {
      const [left, right] = clip(rest, (px => x - px) as Cut);
      if (left.length >= 3) {
        const mid = left.reduce((s, v) => s + v.x, 0) / left.length, a = limit(mid - .01), slope = (limit(mid + .01) - a) / .02;
        const inside = clip(left, (px, pz) => pz - a - slope * (px - mid + .01))[0];
        if (inside.length >= 3) keep.push(inside);
      }
      rest = right;
      if (rest.length < 3) break;
    }
    if (rest.length >= 3) keep.push(rest);
    return keep;
  });
}

/** Water left standing behind the sea wall and the boardwalk at the west shore's corner: [outline, y, boards or lawn]. */
const POOLS: readonly [P2[], number, 'boards' | 'lawn'][] = [
  [[[-593.4, 519.5], [-589, 519.5], [-589, 524], [-593, 523.4]], -.24, 'boards'],
  [[[-553, 579.5], [-549.35, 584], [-544.5, 579.6], [-549, 574]], -.24, 'boards'],
  [[[-575, 535.5], [-566, 535.5], [-566, 543], [-572, 542.5]], -.4, 'lawn'],
  [[[-568, 551], [-519, 551], [-519, 557.5], [-545.5, 577]], -.4, 'lawn'],
  [[[-522.7, 560.2], [-514.4, 569], [-494, 590.8], [-484, 590.8], [-484, 580], [-512, 553], [-521, 553]], -.4, 'lawn'],
];

/** Boardwalk edge and sea-wall edge on the west shore, point for point [x, z, y of the boards], from the deck's own corners. */
const SLIT: readonly [P2, P2, number][] = [
  [[-595.49, 277], [-597.48, 277], -.11], [[-595.37, 285.49], [-597.35, 285.52], -.11], [[-594.31, 359.09], [-596.29, 359.12], -.11],
  [[-592.86, 459.08], [-594.84, 459.11], -.11], [[-592.81, 462.64], [-594.79, 462.67], -.11], [[-591.97, 520.89], [-593.94, 521.43], -.11],
  [[-591.3, 522.89], [-592.75, 523.08], -.19], [[-569.27, 553.3], [-570.76, 553.58], -.19], [[-549.49, 580.6], [-551.15, 580.79], -.19],
];

/** Fits one of the city's GLB scenes (core, or mid south of z 600) to the shared shore. Call after the boardwalk and lawn repairs. */
export function fitShore(root: T.Object3D) {
  const meshes = new Map<string, T.Mesh>();
  root.traverse(o => { if (o instanceof T.Mesh) meshes.set(o.name, o); });
  const core = meshes.has('Z27_A_ground_3'), zone = core ? 'A' : 'B', lawn = meshes.get(`Z27_${zone}_ground_3`), wall = meshes.get(`Z27_${zone}_ground_2`);
  if (!lawn || !wall) return;
  if (core) evenLawn(lawn.geometry);
  trimEast(lawn);
  const read = lawnReader(lawn.geometry), sea = new Surface(), host = lawn.parent!;
  // D: quay floor level with the lawn, a coping and a sloped stone face. The Arena's road crosses the north end 0.3 m up: keep under it.
  const quay = resample(between(coastLine.filter(([x]) => x > 600), core ? ARENA[1] : SEAM, core ? SEAM : SOUTH), 4);
  const edge = quay.map(([, z]) => read(EAST - .05, Math.min(z, SOUTH - .1))?.y ?? -.35), low = (y: number, z: number, top: number) => mix(Math.min(y, top), y, T.MathUtils.smoothstep(z, 205, 235));
  const top = copingOver(edge);
  sweep(sea, quay, i => {
    const [x, z] = quay[i], back = x - EAST, floor = low(edge[i], z, .04) - .02, cope = low(top[i], z, .14);
    return [[back + .3, edge[i] - .03], [back, edge[i] - .03], [back - .02, floor], [COPING[1], floor], [COPING[1], cope], [COPING[0], cope], FOOT];
  });
  if (core) {
    // A and C: the same coping and face along the cut and round the corner.
    const inner = offsetPath(northEdge, LAWN_END), onLawn = (x: number, z: number) => read(Math.min(x, EAST - .02), Math.max(z, NORTH + .02));
    const ground = inner.map(([x, z]) => onLawn(x, z)?.y ?? -.35), cope = copingOver(ground);
    sweep(sea, northEdge, i => [[COPING[1], ground[i] - .4], [COPING[1], cope[i]], [COPING[0], cope[i]], FOOT]);
    // C: lawn from the old edges out to the coping, at the old edge's height, tint and texture position.
    const turf = new Surface(), tint = (c: Corner) => onLawn(c.x, c.z)?.color ?? new T.Color(.26, .35, .29);
    const corner = (x: number, z: number, drop = 0): Corner => {
      const at = onLawn(x, z), ex = Math.min(x, EAST - .02), ez = Math.max(z, NORTH + .02);
      return { x, z, y: (at?.y ?? 0) - drop, u: (at?.uv[0] ?? 0) + (x - ex) / 16, v: (at?.uv[1] ?? 0) + (z - ez) / 16 };
    };
    const outer = inner.filter(([x, z]) => x > TURN && (x > EAST || z < NORTH));
    const foot = ([x, z]: P2): P2 => [Math.min(x, EAST), Math.max(z, NORTH)];
    const rows = outer.map(p => { const q = foot(p), n = 4; return [corner(q[0] - (p[0] > EAST ? .3 : 0), q[1] + (p[1] < NORTH ? .3 : 0), .08), ...Array.from({ length: n + 1 }, (_, k) => corner(mix(q[0], p[0], k / n), mix(q[1], p[1], k / n)))]; });
    for (let i = 1; i < rows.length; i++) for (let k = 1; k < rows[i].length; k++) turf.quad(rows[i - 1][k - 1], rows[i - 1][k], rows[i][k], rows[i][k - 1], tint);
    // The filled lawn stands above the Arena's paving where it meets it: close that step.
    for (let k = 1; k < rows[0].length; k++) { const [a, b] = [rows[0][k - 1], rows[0][k]]; turf.quad(a, b, { ...b, y: -.6 }, { ...a, y: -.6 }, tint); }
    // Beside the Arena the lawn's edge stands up to 1 m over the paving with nothing under it, and the sea showed through: give it a side.
    for (const [p, q] of looseEdges(lawn.geometry, (x, z) => x > EAST - .3 && z > ARENA[0] - 25 && z < ARENA[1] + 25)) turf.quad(p, q, { ...q, y: -.6 }, { ...p, y: -.6 }, tint);
    root.traverse(o => { if (o instanceof T.Mesh) cutNorth(o); });
    const pools = { boards: new Surface(), lawn: turf };
    for (const [outline, y, kind] of POOLS) for (const f of T.ShapeUtils.triangulateShape(outline.map(([x, z]) => new T.Vector2(x, z)), []))
      pools[kind].face(f.map(k => ({ x: outline[k][0], y, z: outline[k][1], u: outline[k][0] / (kind === 'lawn' ? 16 : 6), v: outline[k][1] / (kind === 'lawn' ? 16 : 6) })), kind === 'lawn' ? () => LAWN : boards);
    // The waterfront path, 5 cm over the lawn; it starts level with the beach boardwalk.
    const deck = meshes.get('Z27_A_roads_1');
    if (deck) {
      const path = new Surface(), sides = [PATH_WIDTH / 2, 0, -PATH_WIDTH / 2].map(d => offsetPath(shorePath, d));
      const lift = (i: number) => mix(.05, .16, T.MathUtils.smoothstep(i, 230, 240)), board = (x: number, z: number, i: number, y = 0): Corner => ({ x, z, y: (read(x, z)?.y ?? -.35) + lift(i) + y, u: x / 6, v: z / 6 });
      for (let i = 1; i < shorePath.length; i++) {
        const at = (k: number, j: number, y = 0) => board(sides[k][j][0], sides[k][j][1], j, y);
        for (const k of [1, 2]) path.quad(at(k - 1, i - 1), at(k, i - 1), at(k, i), at(k - 1, i), boards);
        for (const k of [0, 2]) path.quad(at(k, i - 1), at(k, i), at(k, i, -.2), at(k, i - 1, -.2), boards);
      }
      host.add(path.mesh('Z27_A_roads_shore', deck.material as T.Material));
      const slit = pools.boards;
      // Both long edges run a little way under what they meet: the boards' own edge and the sea wall.
      const plank = ([a, b, y]: typeof SLIT[number]) => { const dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), p = (t: number, h: number): Corner => { const x = a[0] + dx / l * t, z = a[1] + dz / l * t; return { x, y: h, z, u: x / 6, v: z / 6 }; }; return [p(-.12, y - .05), p(0, y - .015), p(l + .3, y)]; };
      for (let i = 1; i < SLIT.length; i++) { const a = plank(SLIT[i - 1]), b = plank(SLIT[i]); for (const k of [1, 2]) slit.quad(a[k - 1], a[k], b[k], b[k - 1], boards); }
      host.add(slit.mesh('Z27_A_shore_deck', deck.material as T.Material));
    }
    host.add(turf.mesh('Z27_A_shore_lawn', lawn.material as T.Material));
  }
  host.add(sea.mesh(`Z27_${zone}_shore_stone`, wall.material as T.Material));
}
