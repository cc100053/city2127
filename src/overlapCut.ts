// 2027→2127 time jump, P3 (2026-12-05): the masterplan faces a 2027 site replaces, per the 2027 team's masterplan_overlap.json
// (asset/models/odaiba2027-kit/z27_overlap.py). A cut is a plan polygon in the masterplan frame (X = x, Y = −z, Z = y) with either
// `objects` (faces whose centre is inside it and within its `z` range) or `islands` (faces whose centre is inside it, at any height).
// The faces move out of the masterplan mesh into a twin mesh of the same material, so they can come back with 2127.
// ponytail: faces are taken by centre rather than by the team's Blender face indices (the GLB triangulates and reorders them), so a
// face straddling the polygon edge goes or stays whole; multi-material meshes are left uncut.
import * as T from 'three';

export type OverlapCut = { name: string; poly: number[][]; z: number[] | null; objects: string[] | null; islands: string[] };

export function inPolygon(x: number, y: number, poly: readonly (readonly number[])[]) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Moves the faces each cut names out of `root`'s meshes; returns them as one group (named `name`), empty if nothing matched. */
export function cutOverlap(root: T.Object3D, cuts: readonly OverlapCut[], name: string) {
  const group = new T.Group();
  group.name = name;
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  for (const cut of cuts) {
    const targets = [...(cut.objects ?? []).map(n => [n, true] as const), ...cut.islands.map(n => [n, false] as const)];
    for (const [objectName, ranged] of targets) {
      const object = root.getObjectByName(objectName);
      const meshes: T.Mesh[] = [];
      object?.traverse(child => { if ((child as T.Mesh).isMesh && !Array.isArray((child as T.Mesh).material)) meshes.push(child as T.Mesh); });
      for (const mesh of meshes) {
        const geometry = mesh.geometry, position = geometry.attributes.position;
        const index = geometry.index ? Array.from(geometry.index.array) : Array.from({ length: position.count }, (_, i) => i);
        const keep: number[] = [], gone: number[] = [];
        mesh.updateMatrixWorld(true);
        for (let i = 0; i < index.length; i += 3) {
          a.fromBufferAttribute(position, index[i]).applyMatrix4(mesh.matrixWorld);
          b.fromBufferAttribute(position, index[i + 1]).applyMatrix4(mesh.matrixWorld);
          c.fromBufferAttribute(position, index[i + 2]).applyMatrix4(mesh.matrixWorld);
          const x = (a.x + b.x + c.x) / 3, height = (a.y + b.y + c.y) / 3, y = -(a.z + b.z + c.z) / 3;
          const inside = inPolygon(x, y, cut.poly) && (!ranged || !cut.z || height >= cut.z[0] && height <= cut.z[1]);
          (inside ? gone : keep).push(index[i], index[i + 1], index[i + 2]);
        }
        if (!gone.length) continue;
        geometry.setIndex(keep);
        geometry.clearGroups();
        const twin = new T.BufferGeometry();
        for (const [key, attribute] of Object.entries(geometry.attributes)) twin.setAttribute(key, attribute);
        twin.setIndex(gone);
        const piece = new T.Mesh(twin, mesh.material);
        piece.name = `${mesh.name}-${cut.name}`;
        piece.castShadow = mesh.castShadow; piece.receiveShadow = mesh.receiveShadow;
        mesh.matrixWorld.decompose(piece.position, piece.quaternion, piece.scale);
        group.add(piece);
      }
    }
  }
  return group;
}
