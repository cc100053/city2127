// The shore the close cameras see (rex 2026-12-08): no water shows through the land behind it, no ground sticks out over the sea, and the
// stepped edge has no gap at any bend.
import { readFileSync } from 'node:fs';
import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';
import assert from './assert.ts';
import { tidalEdge } from '../src/amphibiousShore.ts';
import { bayGarden, BAY_GARDEN, BAY_GARDEN_WALKS } from '../src/bayGarden.ts';
import { offsetPath, resample } from '../src/drapedGround.ts';
import { inPolygon } from '../src/overlapCut.ts';
import { repairRoads } from '../src/roadRepair.ts';
import { bayShores, shoreLine } from '../src/layout.ts';
import { ariakeCoast } from '../src/bayContext.ts';
import { shoreBank, shoreDistance, trimShore } from '../src/shoreBank.ts';

const bytes = readFileSync(new URL('../asset/models/odaiba-masterplan/odaiba_district_v01_environment.glb', import.meta.url));
const environment = (await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')).scene;
repairRoads(environment);
const bank = shoreBank(environment), garden = bayGarden(environment), edge = tidalEdge();
trimShore(environment);
const scene = new T.Group(); scene.add(environment, bank, garden, edge); scene.updateMatrixWorld(true);
const meshes: T.Mesh[] = [];
scene.traverse(o => { if (o instanceof T.Mesh && !(o instanceof T.InstancedMesh) && o.geometry.attributes.position?.count && o.geometry.index?.count !== 0) { o.geometry.boundsTree = new MeshBVH(o.geometry, { indirect: true }); o.raycast = acceleratedRaycast; meshes.push(o); } });
for (const m of meshes) for (const material of [m.material].flat()) material.side = T.FrontSide;
const ray = new T.Raycaster(), down = new T.Vector3(0, -1, 0);
const top = (x: number, z: number) => { ray.set(new T.Vector3(x, 60, z), down); return ray.intersectObjects(meshes, false); };
const faults: string[] = [], check = (ok: unknown, what: string) => { if (!ok) faults.push(what); };
const line = resample(shoreLine, 3).slice(2, -2);
assert.ok(line.length > 800, 'the whole shore is walked');
for (const d of [-15, -12, -8, -5.4, -4, -1, .2, 1.5, 4, 6, 8.5, 10, 12.3, 13, 15.5]) for (const [x, z] of offsetPath(line, -d)) {
  // On the inside of a sharp bend an offset point lies nearer the other arm: measure where it really is.
  const s = shoreDistance(x, z), hits = top(x, z), first = hits[0];
  check(first && !/^WATER/.test(first.object.name), `water at (${x.toFixed(1)}, ${z.toFixed(1)}), ${s.toFixed(1)} m from the shore line`);
  if (s > 5) check(!hits.some(h => /^(TERRAIN|COAST|WATERFRONT)/.test(h.object.name) && h.point.y > -.79), `ground over the sea at (${x.toFixed(1)}, ${z.toFixed(1)})`);
}
// Beyond the stepped edge it is open water.
for (const d of [18, 24, 32]) for (const [x, z] of offsetPath(line, -d)) if (shoreDistance(x, z) > 17)
  check(!top(x, z).some(h => /^(TERRAIN|WATERFRONT)/.test(h.object.name)), `ground left in the bay at (${x.toFixed(1)}, ${z.toFixed(1)})`);
assert.ok(!faults.length, `${faults.length} faults along the shore:\n${faults.slice(0, 40).join('\n')}`);
// The garden's walks stay in the garden, and they reach the waterfront walk.
for (const { path } of BAY_GARDEN_WALKS) {
  for (const [x, z] of path.slice(1, -1)) assert.ok(inPolygon(x, z, BAY_GARDEN), `garden walk at (${x}, ${z})`);
  assert.ok(shoreDistance(...path.at(-1)!) > -13.5, 'garden walk meets the waterfront walk');
}
// Across the bay the slab's straight sides stay under water: the shader's noise moves its coast by up to 20 m.
const { x: [x0, x1], z: [z0, z1] } = bayShores.find(s => s.name === 'Ariake')!;
for (let t = 0; t <= 1; t += .002) for (const [x, z] of [[x0, z0 + (z1 - z0) * t], [x1, z0 + (z1 - z0) * t], [x0 + (x1 - x0) * t, z0], [x0 + (x1 - x0) * t, z1]])
  assert.ok(ariakeCoast(x, z) < -20, `straight side of Ariake at (${x.toFixed(0)}, ${z.toFixed(0)})`);
console.log('shoreBank: ok');
