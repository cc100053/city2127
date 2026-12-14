import assert from './assert.ts';
import { Box3, BoxGeometry, Matrix4, Mesh, Scene } from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import { skyRing } from '../src/skyRing.ts';
import { SKY_RING } from '../src/layout.ts';
import { routes } from '../src/mobility.ts';

// The legless Sky Ring (2027→2127 pivot, rex 2026-12-04) floats on six levitation modules: every actor route keeps clear of the actual
// ring geometry, modules included, and nothing of the ring stands in the bay or the streets below.
const ring = skyRing(new Scene());
const solids = ring.root.filter((o): o is Mesh => o instanceof Mesh && o.name === 'fixed-kit').map(mesh => {
  mesh.updateMatrixWorld(true); mesh.geometry.boundsTree ??= new MeshBVH(mesh.geometry, { indirect: true }); mesh.geometry.computeBoundingBox();
  return { mesh, box: mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrixWorld) };
});
const lowest = Math.min(...solids.map(s => s.box.min.y));
assert.ok(lowest > SKY_RING.deck - 45, `the ring's lowest part (${lowest.toFixed(1)} m) hangs far above the city`);

const paths = routes();
let checks = 0;
for (const [list, dimensions] of [
  [paths.tracks, [8, 8, 14]], [paths.promenades, [4, 4, 4]], [paths.streets, [10, 6, 10]],
  [[paths.water, paths.ferry, paths.ixBoat, ...paths.channels], [12, 6, 12]],
  [[paths.air, paths.approach, paths.shore, paths.ixApproach, ...paths.sky], [20, 10, 20]], [paths.decks, [4, 4, 4]],
] as const) {
  const geometry = new BoxGeometry(...dimensions); geometry.computeBoundingBox();
  for (const route of list) for (const point of route.getSpacedPoints(Math.ceil(route.getLength() / 4))) {
    const transform = new Matrix4().makeTranslation(point.x, point.y, point.z), box = new Box3().copy(geometry.boundingBox!).applyMatrix4(transform);
    for (const { mesh, box: ringBox } of solids) {
      if (!box.intersectsBox(ringBox)) continue; checks++;
      assert.ok(!mesh.geometry.boundsTree!.intersectsGeometry(geometry, mesh.matrixWorld.clone().invert().multiply(transform)), `a sampled actor envelope at ${point.toArray().map(v => v.toFixed(0))} intersects the Sky Ring`);
    }
  }
}
// A 40 m horizontal window covers two 22 m aircraft and the 10 m formation offset.
const shore = paths.shore.getSpacedPoints(Math.ceil(paths.shore.getLength() / 2));
for (const other of [paths.air, paths.approach, paths.ixApproach, ...paths.sky]) {
  const points = other.getSpacedPoints(Math.ceil(other.getLength() / 2));
  for (const a of shore) for (const b of points) if (Math.hypot(a.x - b.x, a.z - b.z) < 40)
    assert.ok(Math.abs(a.y - b.y) > 10, 'nearby flight paths retain more than 10 m vertical separation at sampled points');
}
console.log(`Sky Ring clearance: lowest part ${lowest.toFixed(1)} m, ${checks} route/ring candidate pairs clear.`);
