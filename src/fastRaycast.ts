// Ground probes at load (cold start, 2026-12-12): the 2127 build casts tens of thousands of rays at the landscape, the lots and the
// buildings, and three's raycast tests every triangle of a mesh, about 36 s of a 72 s 4K boot. `accelerate` gives the probed meshes a BVH
// (three-mesh-bvh): the same hits, sorted the same way, at a fraction of the cost. A tree is built on a mesh's first ray and rebuilt when its
// geometry changes; meshes three-mesh-bvh does not cover the same way (skinned, morphed, partly drawn, small) keep three's own test.
import * as T from 'three';
import { acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';

/** Below this many vertices three's own test is cheaper than building a tree. */
const MIN_VERTICES = 600;
type Treed = T.BufferGeometry & { boundsTree?: MeshBVH | null; treeKey?: string };
const plain = T.Mesh.prototype.raycast;
/** Built trees and their build time, for the boot profile (`window.cityRaycastTrees`). With localStorage `city2127.raycastCheck` set,
 *  every ray also runs three's own test, keeps its answer and counts where the two differ (`mismatches`, by mesh name). */
export const raycastTrees = { built: 0, rebuilt: 0, ms: 0, checked: 0, mismatches: {} as Record<string, number> };
const check = typeof document !== 'undefined' && !!localStorage.getItem('city2127.raycastCheck');
const distances = (hits: T.Intersection[]) => hits.map(h => h.distance.toFixed(4)).sort().join();

const version = (a: T.BufferAttribute | T.InterleavedBufferAttribute) => 'isInterleavedBufferAttribute' in a ? a.data.version : a.version;
const key = (g: T.BufferGeometry) => { const p = g.attributes.position; return `${version(p)}:${p.count}:${g.index?.version ?? -1}:${g.index?.count ?? -1}`; };
const treeable = (m: T.Mesh) => !(m as T.SkinnedMesh).isSkinnedMesh && !(m as T.InstancedMesh).isInstancedMesh
  && !m.geometry.morphAttributes.position && m.geometry.drawRange.start === 0 && m.geometry.drawRange.count === Infinity
  && (m.geometry.attributes.position?.count ?? 0) >= MIN_VERTICES;

function fastRaycast(this: T.Mesh, raycaster: T.Raycaster, hits: T.Intersection[]) {
  const g = this.geometry as Treed;
  if (!treeable(this)) return plain.call(this, raycaster, hits);
  const k = key(g);
  if (!g.boundsTree || g.treeKey !== k) {
    if (g.boundsTree) raycastTrees.rebuilt++; else raycastTrees.built++;
    const s = performance.now();
    // indirect: the tree keeps its own triangle order, so the geometry's index (and its material groups) stay as they are.
    g.boundsTree = new MeshBVH(g, { indirect: true }); g.treeKey = k;
    raycastTrees.ms += performance.now() - s;
  }
  if (!check) return acceleratedRaycast.call(this, raycaster, hits);
  const fast: T.Intersection[] = [], slow: T.Intersection[] = [];
  acceleratedRaycast.call(this, raycaster, fast); plain.call(this, raycaster, slow);
  raycastTrees.checked++;
  if (distances(fast) !== distances(slow)) { const n = this.name || this.type; raycastTrees.mismatches[n] = (raycastTrees.mismatches[n] ?? 0) + 1; }
  hits.push(...slow);
}

/** Every mesh under `roots` answers rays through a BVH from now on (the same intersections as three's own raycast). */
export function accelerate(...roots: readonly (T.Object3D | null | undefined)[]) {
  for (const root of roots) root?.traverse(o => { if ((o as T.Mesh).isMesh && o.raycast === plain) o.raycast = fastRaycast; });
}
