// src/fastRaycast.ts: an accelerated mesh gives three's own intersections, and a geometry edited after its first ray gets a new tree.
import * as T from 'three';
import assert from './assert.ts';
import { accelerate, raycastTrees } from '../src/fastRaycast.ts';

const terrain = () => { const g = new T.PlaneGeometry(200, 200, 60, 60).rotateX(-Math.PI / 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, Math.sin(p.getX(i) * .07) * 3 + Math.cos(p.getZ(i) * .05) * 2);
  return g; };
const material = [new T.MeshBasicMaterial({ name: 'a' }), new T.MeshBasicMaterial({ name: 'b', side: T.DoubleSide })];
const make = () => { const g = terrain(); g.clearGroups(); g.addGroup(0, g.index!.count / 2, 0); g.addGroup(g.index!.count / 2, Infinity, 1);
  const m = new T.Mesh(g, material); m.position.set(5, 1, -3); m.rotation.y = .4; m.updateMatrixWorld(true); return m; };
const fast = make(), slow = make();
accelerate(fast);
assert.ok(fast.raycast !== slow.raycast, 'accelerated mesh has its own raycast');
const ray = new T.Raycaster(), hits = (m: T.Mesh) => ray.intersectObject(m, false).map(h => [h.distance.toFixed(5), h.faceIndex, (h.object as T.Mesh).geometry === m.geometry, h.face?.materialIndex].join());
for (let k = 0; k < 400; k++) {
  const x = Math.sin(k * 12.9898) * 90, z = Math.cos(k * 78.233) * 90, up = k % 3 === 0;
  ray.set(new T.Vector3(x, up ? -20 : 40, z), new T.Vector3(Math.sin(k) * .3, up ? 1 : -1, Math.cos(k) * .3).normalize());
  ray.far = k % 5 === 0 ? 25 : Infinity;
  assert.deepEqual(hits(fast), hits(slow), `ray ${k}`);
}
assert.equal(raycastTrees.built, 1);
// Edited after its first ray: the tree follows the new shape.
for (const m of [fast, slow]) { const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 7); p.needsUpdate = true; }
ray.set(new T.Vector3(10, 50, 10), new T.Vector3(0, -1, 0)); ray.far = Infinity;
assert.deepEqual(hits(fast), hits(slow), 'after an edit');
assert.equal(raycastTrees.rebuilt, 1);
// Small meshes keep three's own test.
const box = new T.Mesh(new T.BoxGeometry(), material[0]); accelerate(box); box.updateMatrixWorld(true);
ray.set(new T.Vector3(0, 5, 0), new T.Vector3(0, -1, 0));
assert.equal(ray.intersectObject(box).length, ray.intersectObject(new T.Mesh(box.geometry, material[0])).length); assert.equal(raycastTrees.built, 1);
console.log('fastRaycast ok');
