// Ground finishes cut to any outline and laid on any height field (surroundings-27): a polygon is clipped to a grid and each corner set
// on `height`, so paving can follow a shore, a ring street or a slope in one piece without steps, gaps or raycasts at load.
import * as T from 'three';

export type P2 = readonly [number, number];
export type Height = (x: number, z: number) => number;

/** `poly` (any simple outline, x–z) clipped to the cell [x0, x1] × [z0, z1] (Sutherland–Hodgman). */
function clipToCell(poly: readonly P2[], x0: number, x1: number, z0: number, z1: number) {
  let out: P2[] = [...poly];
  for (const [k, limit, sign] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]] as const) {
    const from = out; out = [];
    for (let i = 0; i < from.length; i++) {
      const a = from[i], b = from[(i + 1) % from.length], da = sign * (a[k] - limit), db = sign * (b[k] - limit);
      if (da >= 0) out.push(a);
      if (da * db < 0) { const u = da / (da - db); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
    }
    if (!out.length) break;
  }
  return out;
}

/** Metres from (x, z) to the edge of the closed outline `poly`, positive inside. */
export function depthIn(poly: readonly P2[], x: number, z: number) {
  let hit = false, d = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[i], [bx, bz] = poly[j], u = Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2)));
    if (az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax) hit = !hit;
    d = Math.min(d, Math.hypot(x - ax - (bx - ax) * u, z - az - (bz - az) * u));
  }
  return hit ? d : -d;
}
/** The part of a triangle where `keep` is positive, as triangles (`keep` taken as linear along its edges). */
function trimFace(face: P2[], keep: Height): P2[][] {
  const k = face.map(p => keep(p[0], p[1])), out: P2[] = [];
  face.forEach((a, i) => {
    const j = (i + 1) % 3, b = face[j];
    if (k[i] >= 0) out.push(a);
    if (k[i] * k[j] < 0) { const u = k[i] / (k[i] - k[j]); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
  });
  return out.slice(2).map((p, i) => [out[0], out[i + 1], p]);
}

/** The outline `poly` as an upward surface `lift` m over `height`, in cells of `step` m (the height is exact at every cell corner), cut
 * back to where `keep` is positive. */
export function drapedPolygon(poly: readonly P2[], height: Height, lift = 0, step = 1.5, keep?: Height) {
  const xs = poly.map(p => p[0]), zs = poly.map(p => p[1]), pos: number[] = [], nor: number[] = [], uv: number[] = [], n = new T.Vector3();
  const i0 = Math.floor(Math.min(...xs) / step), i1 = Math.ceil(Math.max(...xs) / step), j0 = Math.floor(Math.min(...zs) / step), j1 = Math.ceil(Math.max(...zs) / step);
  for (let i = i0; i < i1; i++) for (let j = j0; j < j1; j++) {
    const cell = clipToCell(poly, i * step, (i + 1) * step, j * step, (j + 1) * step);
    if (cell.length < 3) continue;
    const faces = T.ShapeUtils.triangulateShape(cell.map(p => new T.Vector2(p[0], p[1])), []).map(face => face.map(k => cell[k]));
    for (const [a, b, c] of keep ? faces.flatMap(face => trimFace(face, keep)) : faces) {
      const turn = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
      if (Math.abs(turn) < 1e-7) continue;
      for (const [x, z] of turn < 0 ? [a, b, c] : [a, c, b]) {
        n.set(height(x - .1, z) - height(x + .1, z), .2, height(x, z - .1) - height(x, z + .1)).normalize();
        pos.push(x, height(x, z) + lift, z); nor.push(n.x, n.y, n.z); uv.push(x / 32, z / 32); // world x, z / 32: the city lawn's tiling
      }
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  return g;
}

/** Points every `step` m along the open path. */
export function resample(path: readonly P2[], step: number): P2[] {
  const out: P2[] = [path[0]];
  for (let i = 1; i < path.length; i++) {
    const [a, b] = [path[i - 1], path[i]], k = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let j = 1; j <= k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]);
  }
  return out;
}
/** The path moved `d` m to the left of travel seen from above with +x right and +z down (mitred corners). */
export function offsetPath(path: readonly P2[], d: number): P2[] {
  return path.map((p, i) => {
    const unit = (a: P2, b: P2) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
    const u = i ? unit(path[i - 1], p) : unit(p, path[1]), v = i < path.length - 1 ? unit(p, path[i + 1]) : u;
    const nx = u[1] + v[1], nz = -u[0] - v[0], l = Math.hypot(nx, nz) || 1, k = d / Math.max(.5, (nx * u[1] - nz * u[0]) / l);
    return [p[0] + nx / l * k, p[1] + nz / l * k] as P2;
  });
}
/** Outline of a strip `width` m wide along the path. */
export const ribbon = (path: readonly P2[], width: number): P2[] => [...offsetPath(path, width / 2), ...offsetPath(path, -width / 2).reverse()];
/** Outline of a ring sector round (x, z), bearings a0..a1 (x–z), radii r0..r1 (r0 0: a pie slice or disc). */
export function sector(x: number, z: number, r0: number, r1: number, a0 = 0, a1 = Math.PI * 2, step = 1.2): P2[] {
  const k = Math.max(6, Math.ceil((a1 - a0) * r1 / step)), arc = (r: number) => Array.from({ length: k + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / k; return [x + Math.cos(a) * r, z + Math.sin(a) * r] as P2; });
  if (r0 <= 0) return a1 - a0 >= Math.PI * 2 - 1e-6 ? arc(r1).slice(0, -1) : [...arc(r1), [x, z]];
  return [...arc(r1), ...arc(r0).reverse()];
}
/** The wall under an edge: from `height` + lift down to `bottom` along `path` (closed when `loop`), visible from both sides. */
export function skirt(path: readonly P2[], height: Height, bottom: number, loop = false, lift = 0) {
  const line = resample(loop ? [...path, path[0]] : path, 1.5), pos: number[] = [];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1], line[i]], ya = height(a[0], a[1]) + lift, yb = height(b[0], b[1]) + lift;
    const A = [a[0], ya, a[1]], B = [b[0], yb, b[1]], C = [b[0], bottom, b[1]], D = [a[0], bottom, a[1]];
    pos.push(...A, ...B, ...C, ...A, ...C, ...D, ...C, ...B, ...A, ...D, ...C, ...A);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  g.setAttribute('uv', new T.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  return g;
}
