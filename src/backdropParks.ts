// Road audit A, rest (rex 2026-12-09, target road-fix-b/gen/pin4-1.jpg): the backdrop park blocks west of the Q04-A market were bare
// lawn squares between the kept streets. Each one in that stretch is laid out as a designed garden block, as the target draws them: a
// paved block inside the streets, a round fountain plaza at its middle, four paths out to the block's sides and raised lawn beds with
// white kerbs between them (src/parkKit.ts, the accepted bay-park look), trees round the beds' outer edges, benches round the plaza.
// Every other block keeps the ground shader's lawn and the backdrop groves (src/coastalCanopy.ts), which keep off these blocks.
import * as T from 'three';
import { paint } from './cityRig.ts';
import { BACKDROP_PARK, cellHash } from './groundMask.ts';
import { DISTRICT, URBAN_FILL } from './layout.ts';
import { benchRing, BED_HEIGHT, fountain, parkMesh, raisedBeds, slab, type Ring } from './parkKit.ts';
import { fillWorld } from './urbanFill.ts';

const [OX, OZ] = URBAN_FILL.origin, [UX, UZ] = URBAN_FILL.axis, [BU, BV] = URBAN_FILL.backdrop.pitch, STREET = URBAN_FILL.backdrop.street;
const BA = BU - STREET, BB = BV - STREET;
/** The stretch the target covers (world rect, x0, x1, z0, z1): west of the district between the bay park and the Q06-A square. */
const AREA = [-700, -440, -40, 250] as const;
const local = (x: number, z: number) => ({ a: (x - OX) * UX + (z - OZ) * UZ, b: -(x - OX) * UZ + (z - OZ) * UX });

/** Backdrop park blocks (grid i, j) in the stretch, west of the district. */
export const designedParkCells: readonly (readonly [number, number])[] = (() => {
  const out: [number, number][] = [], { a: ca, b: cb } = local((AREA[0] + AREA[1]) / 2, (AREA[2] + AREA[3]) / 2);
  for (let i = Math.floor(ca / BU) - 8; i <= Math.floor(ca / BU) + 8; i++) for (let j = Math.floor(cb / BV) - 8; j <= Math.floor(cb / BV) + 8; j++) {
    const a = (i + .5) * BU, b = (j + .5) * BV, { x, z } = fillWorld(a, b);
    if (x < AREA[0] || x > AREA[1] || z < AREA[2] || z > AREA[3] || cellHash(i, j) >= BACKDROP_PARK) continue;
    // The district fill stops at its edge: a block straddling it is laid only west of EDGE (`clipped`), a block mostly inside is the district's.
    if (x > DISTRICT.minX + 4) continue;
    out.push([i, j]);
  }
  return out;
})();
/** True within `margin` m of a designed block's paving (groves keep off). */
export const inDesignedPark = (x: number, z: number, margin = 0) => {
  const { a, b } = local(x, z);
  return x < EDGE + margin && designedParkCells.some(([i, j]) => Math.abs(a - (i + .5) * BU) < BA / 2 + margin && Math.abs(b - (j + .5) * BV) < BB / 2 + margin);
};

/** World x the park blocks stop at, where the district's own paving begins. */
const EDGE = DISTRICT.minX - 8;
/** The part of a block-local ring west of EDGE (block centre at world x `cx`): one Sutherland–Hodgman pass. */
function westOfEdge(ring: Ring, cx: number): Ring {
  const k = ([u, v]: readonly [number, number]) => EDGE - cx - (u * UX - v * UZ), out: [number, number][] = [];
  ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], kp = k(p), kq = k(q);
    if (kp >= 0) out.push([p[0], p[1]]);
    if ((kp >= 0) !== (kq >= 0)) { const t = kp / (kp - kq); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } });
  return out;
}
const paving = paint('#ece4d3', .85);
/** Quarter bed between the plaza (radius `r`), the two paths (half width `p`) and the block's border walk (`edge` in from the block's side). */
function quarter(sa: number, sb: number, r: number, p: number, edge: number): Ring {
  const ea = BA / 2 - edge, eb = BB / 2 - edge, a0 = Math.atan2(p, Math.sqrt(r * r - p * p)), a1 = Math.PI / 2 - a0, ring: [number, number][] = [];
  ring.push([sa * p, sb * eb], [sa * ea, sb * eb], [sa * ea, sb * p]);
  for (let k = 0; k <= 10; k++) { const t = a0 + (a1 - a0) * k / 10; ring.push([sa * Math.cos(t) * r, sb * Math.sin(t) * r]); }
  return sa * sb > 0 ? ring.reverse() : ring;
}

const rand = (k: number) => { const v = Math.sin(k * 12.9898) * 43758.5453; return v - Math.floor(v); };
/** The designed blocks on the environment's landscape, and their trees (canopy instances, world [x, −z, y]). */
export function backdropParks(environment: T.Object3D) {
  const root = new T.Group(), trees: { position: number[]; scale: number; type: string }[] = [], ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
  root.name = 'backdrop-parks'; environment.updateMatrixWorld(true);
  const groundAt = (x: number, z: number) => { ray.set(new T.Vector3(x, 60, z), down); const hit = ray.intersectObject(environment, true).find(h => (h.object as T.Mesh).material && ((h.object as T.Mesh).material as T.Material).name === 'landscape'); return hit ? hit.point.y : 0; };
  designedParkCells.forEach(([i, j], n) => {
    const ca = (i + .5) * BU, cb = (j + .5) * BV, { x, z } = fillWorld(ca, cb), y = groundAt(x, z), g = new T.Group();
    const tree = (da: number, db: number, k: number) => { if (!west(da, db)) return; const w = fillWorld(ca + da, cb + db); trees.push({ position: [w.x, -w.z, y + .03 + BED_HEIGHT], scale: .7 + rand(k) * .3, type: rand(k + 1) < .15 ? 'cherry' : 'broadleaf' }); };
    g.position.set(x, y + .03, z); g.rotation.y = Math.atan2(-UZ, UX); root.add(g);
    const west = (u: number, v: number) => x + u * UX - v * UZ < EDGE - 1.5, whole = x + BA / 2 * Math.abs(UX) + BB / 2 * Math.abs(UZ) < EDGE;
    const block: Ring = [[-BA / 2, -BB / 2], [BA / 2, -BB / 2], [BA / 2, BB / 2], [-BA / 2, BB / 2]];
    parkMesh(g, slab(new T.Shape((whole ? block : westOfEdge(block, x)).map(([u, v]) => new T.Vector2(u, v))), .02), paving, -.01).castShadow = false;
    const big = n % 2 === 0, r = big ? 11 : 8, p = 2;
    const beds = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sa, sb]) => quarter(sa, sb, r, p, 3.5)).map(b => whole ? b : westOfEdge(b, x)).filter(b => b.length > 2);
    raisedBeds(g, beds);
    if (west(0, 0)) { const f = new T.Group(); g.add(f); fountain(f, big ? 4 : 2.8, big); benchRing(g, r - 2, big ? 8 : 6, false, n * .3); }
    // Trees along each bed's outer edges, 5 m apart.
    for (const [sa, sb] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const ea = BA / 2 - 5.5, eb = BB / 2 - 5.5;
      for (let d = r + 2.5; d <= ea; d += 5) tree(sa * d, sb * eb, n * 31 + d + sa * 3 + sb);
      for (let d = r + 2.5; d < eb - 2.5; d += 5) tree(sa * ea, sb * d, n * 37 + d + sa * 5 + sb);
      // An inner row, staggered, so each bed reads as a grove (target: dense crowns over every bed).
      for (let d = r + 5; d <= ea - 4; d += 6) tree(sa * d, sb * (eb - 5), n * 41 + d + sa * 7 + sb);
    }
  });
  return { root, trees };
}
