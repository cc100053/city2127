// Every Studio group mixes the four bodies (rex 2026-12-15, src/residentCrowd.ts residentBodies): each body holds a quarter of a
// group, small groups start on different bodies, and a person's pose lands in their own body's fleet.
import assert from './assert.ts';
import * as T from 'three';
import { residentBodies, STUDIO_BODIES } from '../src/residentCrowd.ts';
import { pedestrians } from '../src/mobility.ts';

assert.equal(STUDIO_BODIES.length, 4);
for (const [name, count] of [['surround-people', 22], ['sky-ring-residents', 820], ['q02c-plant-people', 16], ['x', 3]] as const) {
  const bodies = residentBodies(name, count);
  const per = STUDIO_BODIES.map(b => bodies.filter(x => x === b).length);
  assert.ok(Math.max(...per) - Math.min(...per) <= 1, `${name} even: ${per}`);
}
assert.equal(new Set(residentBodies('shuttle riders', 6, false)).size, 1, 'one body when not mixed');
const starts = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map(n => residentBodies(n, 1)[0]));
assert.ok(starts.size >= 3, 'single people across groups use different bodies');

const scene = new T.Group(), crowd = pedestrians(scene, 10, 'test-crowd');
assert.equal(crowd.meshes.length, 4, 'one fleet per body');
assert.equal(crowd.meshes.reduce((n, m) => n + (m as T.InstancedMesh).count, 0), 10);
assert.ok(crowd.meshes.every(m => m.userData.resident2127), 'every fleet is cut by the time light');
const pose = new T.Object3D(), seen = new Set<string>();
for (let i = 0; i < 10; i++) { pose.position.set(i, 0, 0); crowd.set(i, pose); }
for (const mesh of crowd.meshes as T.InstancedMesh[]) for (let s = 0; s < mesh.count; s++) {
  const m = new T.Matrix4(); mesh.getMatrixAt(s, m); seen.add(new T.Vector3().setFromMatrixPosition(m).x.toFixed(0));
}
assert.equal(seen.size, 10, 'each person has their own slot');
console.log('residentBodies: ok');
