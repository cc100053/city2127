// Exercise the actual exhibition graph, independently of the fallback cars in movers2027.test.
import assert from './assert.ts';
import baked from '../asset/models/odaiba2027/city2027-map.json' with { type: 'json' };
import streets from '../src/transit27/streets.json' with { type: 'json' };
import { mapSources27 } from '../scripts/mapSources27.mjs';
import { groundAt, Ground, surfaceHeightAt } from '../src/city2027Map.ts';
import { edge } from '../src/roadEdges27.ts';
import { trafficNetwork } from '../src/traffic27.ts';

assert.deepEqual(baked.sources, mapSources27(), '2027 sources changed. Run node scripts/bake2027Map.mjs');
assert.equal(surfaceHeightAt('trench', 219, -89), -6.6);
assert.equal(surfaceHeightAt('trench', 251, -111), -4.2);
assert.equal(surfaceHeightAt('road', 251, -111), -.3);
assert.equal(surfaceHeightAt('walk', 239, -103), -.3);
assert.equal(surfaceHeightAt('road', -3000, 0), undefined);
for (let i = 1; i < 100; i++) {
  const { x, y, z } = edge(i / 100, 0);
  assert.equal(groundAt(x, z), Ground.Road);
  assert.ok(Math.abs(surfaceHeightAt('road', x, z) - y) < .1);
}

// Input points are in Blender axes. Check each metre of every lane against either road level.
let samples = 0;
for (const [lane, [, points]] of streets.routes.entries()) {
  for (let i = 1; i < points.length; i++) {
    const [ax, ay, az] = points[i - 1], [bx, by, bz] = points[i];
    const count = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay)));
    for (let k = 0; k < count; k++) {
      const t = k / count, x = ax + (bx - ax) * t, z = -ay - (by - ay) * t, y = az + (bz - az) * t;
      // Where a deck covers the cut, the plan shows the deck; the lane runs on the trench layer below it.
      const covered = Math.abs(surfaceHeightAt('trench', x, z) - y) <= 1.2 && surfaceHeightAt('walk', x, z) - y > 3;
      assert.ok(groundAt(x, z) === Ground.Road || covered, `lane ${lane} at ${x}, ${z}`);
      assert.ok(['road', 'trench'].some(layer => Math.abs(surfaceHeightAt(layer, x, z) - y) <= 1.2), `lane ${lane} height at ${x}, ${z}`);
      samples++;
    }
  }
}
const network = trafficNetwork();
assert.equal(streets.routes.length, 57);
assert.ok(network.unused.length <= 29, 'exhibition lane coverage regressed');
console.log('2027 road samples', samples, 'circuits', network.circuits.length, 'unused lanes', network.unused.length);
