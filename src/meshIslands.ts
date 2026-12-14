// Single pieces (a tree, a leaf card, a clump) inside a model's merged mesh, for the few places where a close camera needs one piece of an
// accepted model's garden moved or left out without rebuilding its GLB. Run before `bake`.
import * as T from 'three';

export type Island = { centre: T.Vector3; triangles: number[] };
/** The connected pieces of an indexed mesh, with their centres in the frame of `mesh.parent`. Vertices at the same place count as one. */
export function islands(mesh: T.Mesh): Island[] {
  const p = mesh.geometry.getAttribute('position'), index = mesh.geometry.getIndex()!, at = new Map<string, number>(), same = new Int32Array(p.count), up = new Int32Array(p.count).map((_, i) => i), v = new T.Vector3();
  for (let i = 0; i < p.count; i++) { const key = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`; same[i] = at.get(key) ?? i; if (same[i] === i) at.set(key, i); }
  const find = (i: number) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < index.count; t += 3) { const a = find(same[index.getX(t)]); for (const k of [1, 2]) up[find(same[index.getX(t + k)])] = a; }
  const found = new Map<number, Island>();
  mesh.updateMatrix();
  for (let t = 0; t < index.count; t += 3) {
    const root = find(same[index.getX(t)]), island = found.get(root) ?? { centre: new T.Vector3(), triangles: [] };
    for (const k of [0, 1, 2]) island.centre.add(v.fromBufferAttribute(p, index.getX(t + k)));
    island.triangles.push(t); found.set(root, island);
  }
  for (const island of found.values()) island.centre.divideScalar(island.triangles.length * 3).applyMatrix4(mesh.matrix);
  return [...found.values()];
}
/** Leaves out the pieces `drop` names, and moves those `shift` gives an offset (in the frame of `mesh.parent`, which the mesh must not turn or scale). */
export function editIslands(mesh: T.Mesh, { drop, shift }: { drop?: (centre: T.Vector3, size: number) => boolean; shift?: (centre: T.Vector3) => T.Vector3 | undefined }) {
  const index = mesh.geometry.getIndex()!, p = mesh.geometry.getAttribute('position'), kept: number[] = [], moved = new Set<number>();
  for (const { centre, triangles } of islands(mesh)) {
    if (drop?.(centre, triangles.length)) continue;
    const by = shift?.(centre);
    for (const t of triangles) for (const k of [0, 1, 2]) { const i = index.getX(t + k); kept.push(i); if (by && !moved.has(i)) { moved.add(i); p.setXYZ(i, p.getX(i) + by.x, p.getY(i) + by.y, p.getZ(i) + by.z); } }
  }
  mesh.geometry.setIndex(kept); mesh.geometry.computeBoundingSphere();
}
