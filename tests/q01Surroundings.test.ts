// Q01-B/C station surroundings (docs/handoffs/q01-surroundings.md; A has its own harbour, tests/surroundings27.test.ts): every forecourt piece stands on the quay deck, clear of its own station's
// footprint, and the shore bridge keeps clear of the frozen sharing halos. Browser raycast check: see the handoff.
import assert from './assert.ts';
import { Q01_QUAY } from '../src/layout.ts';
import { Q01_BRIDGE, q01DeckY, Q01_PLANS, q01Tactile } from '../src/q01Station.ts';
import { routeLoop } from '../src/routeWalkers.ts';

/** Station footprints in world metres [x0, x1, z0, z1], measured from each GLB between 0.2 and 6 m above its paving. */
const FOOT = { B: [10, 79.5, -502, -450], C: [10, 51.5, -494.2, -460.6] } as const;
const { x: qx, z: qz, y: qy, depth, width } = Q01_QUAY;
for (const option of ['B', 'C'] as const) {
  const plan = Q01_PLANS[option], [fx0, fx1, fz0, fz1] = FOOT[option];
  const pieces: [string, number, number, number][] = [
    ...plan.objects.map(([name, x, z]) => [name, x, z, name === 'canopy' ? 0 : .8] as [string, number, number, number]),
    ...plan.trees.map(([x, z]) => ['tree', x, z, .5] as [string, number, number, number]),
    ...plan.beds.map(([x, z]) => ['bed', x, z, 2] as [string, number, number, number]),
    ...plan.waits.map(([x, z]) => ['wait', x, z, 1] as [string, number, number, number]),
  ];
  // Nothing stands on the tactile line: pieces 0.6 m clear, the canopy's corner columns (±4.2, ±10 m) 0.5 m clear.
  const tactile = q01Tactile(option), onLine = (x: number, z: number, r: number) => tactile.some(([ax, bx, az, bz]) => x + r > ax && x - r < bx && z + r > az && z - r < bz);
  for (const [name, x, z] of plan.objects) {
    const feet = name === 'canopy' ? [[-4.2, -10], [-4.2, 10], [4.2, -10], [4.2, 10]].map(([dx, dz]) => [x + dx, z + dz, .5]) : [[x, z, .6]];
    for (const [fx, fz, r] of feet) assert.ok(!onLine(fx, fz, r), `${option} ${name} (${fx}, ${fz}) off the tactile line`);
  }
  for (const [x, z] of plan.trees) assert.ok(!onLine(x, z, .6), `${option} tree (${x}, ${z}) off the tactile line`);
  for (const [name, x, z, r] of pieces) {
    assert.ok(x - r >= qx && x + r <= qx + depth && Math.abs(z - qz) + r <= width / 2, `${option} ${name} (${x}, ${z}) on the quay`);
    assert.ok(x + r <= fx0 || x - r >= fx1 || z + r <= fz0 || z - r >= fz1, `${option} ${name} (${x}, ${z}) clear of the station`);
  }
}
// Walkers (R3): every point of every route's loop (both lanes) is on the quay deck or the bridge deck, clear of the station, and keeps
// 1 m from objects, tree trunks and waiting groups, 0.3 m from the seat beds' edges; the first route comes off the bridge.
for (const option of ['B', 'C'] as const) {
  const plan = Q01_PLANS[option], [fx0, fx1, fz0, fz1] = FOOT[option], { x0: bx0, x1: bx1, z0: bz0, z1: bz1 } = Q01_BRIDGE;
  assert.ok(plan.routes[0].path[0][1] > bz1 - 6, `${option} first route starts at the shore end of the bridge`);
  const points: [string, number, number, number][] = [
    ...plan.objects.filter(([name]) => name !== 'canopy').map(([name, x, z]) => [name, x, z, 1.4] as [string, number, number, number]),
    ...plan.objects.filter(([name]) => name === 'canopy').flatMap(([, x, z]) => [[-4.2, -10], [-4.2, 10], [4.2, -10], [4.2, 10]].map(([dx, dz]) => ['canopy column', x + dx, z + dz, 1] as [string, number, number, number])),
    ...plan.trees.map(([x, z]) => ['tree', x, z, 1] as [string, number, number, number]),
    ...plan.waits.map(([x, z]) => ['wait group', x, z, 1.2] as [string, number, number, number]),
  ];
  plan.routes.forEach(({ path }, r) => {
    const { loop, total, at } = routeLoop(path);
    assert.ok(loop.length === path.length * 2 && total > 10, `${option} route ${r} loop`);
    for (let d = 0; d < total; d += .5) {
      const { x, z } = at(d), onBridge = x > bx0 + .5 && x < bx1 - .5 && z > bz0 - 1 && z < bz1 + .1;
      const onQuay = x > qx + .5 && x < qx + depth - .5 && Math.abs(z - qz) < width / 2 - .5;
      assert.ok(onQuay || onBridge, `${option} route ${r} (${x.toFixed(1)}, ${z.toFixed(1)}) on a deck`);
      assert.ok(x <= fx0 - .4 || x >= fx1 + .4 || z <= fz0 - .4 || z >= fz1 + .4, `${option} route ${r} (${x.toFixed(1)}, ${z.toFixed(1)}) clear of the station`);
      for (const [name, px, pz, clear] of points) assert.ok(Math.hypot(x - px, z - pz) >= clear, `${option} route ${r} (${x.toFixed(1)}, ${z.toFixed(1)}) clear of ${name} (${px}, ${pz})`);
      for (const [bx, bz] of plan.beds) assert.ok(Math.abs(x - bx) > 6.3 || Math.abs(z - bz) > 1.8, `${option} route ${r} (${x.toFixed(1)}, ${z.toFixed(1)}) off the seat bed`);
      const y = q01DeckY(x, z);
      assert.ok(y <= qy + 1e-9 && y >= Q01_BRIDGE.y1 - 1e-9, `${option} route ${r} deck height`);
    }
  });
}
// The bridge leaves the quay's south edge and stays 20 m from the halos' centre (77, −423; outer radius about 19 m).
assert.equal(Q01_BRIDGE.z0, qz + width / 2);
assert.ok(77 - Q01_BRIDGE.x1 > 20 + 15, 'bridge clear of the sharing halos');
assert.ok(Q01_BRIDGE.z1 > Q01_BRIDGE.z0 && Q01_BRIDGE.kerbZ > Q01_BRIDGE.z1 && Q01_BRIDGE.walkZ > Q01_BRIDGE.kerbZ, 'bridge runs south to the shore, then the path to the hub walk');
// The landing path stays on top of the shore kerb (tidal-edge, −0.05 m between z −364 and −359, measured) and meets the hub walk (−0.28 m).
assert.ok(Q01_BRIDGE.y1 >= -.03 && Q01_BRIDGE.kerbZ >= -358, 'path level over the shore kerb');
assert.ok(Q01_BRIDGE.walkY > -.28 && Q01_BRIDGE.walkY < -.2, 'path meets the hub walk');
console.log('q01Surroundings: ok');
