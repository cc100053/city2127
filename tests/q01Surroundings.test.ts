// Q01 station surroundings (docs/handoffs/q01-surroundings.md): every forecourt piece stands on the quay deck, clear of its own station's
// footprint, and the shore bridge keeps clear of the frozen sharing halos. Browser raycast check: see the handoff.
import assert from './assert.ts';
import { Q01_QUAY } from '../src/layout.ts';
import { Q01_BRIDGE, Q01_PLANS, q01Tactile } from '../src/q01Station.ts';

/** Station footprints in world metres [x0, x1, z0, z1], measured from each GLB between 0.2 and 6 m above its paving. */
const FOOT = { A: [14.5, 45.8, -492.9, -459.1], B: [10, 79.5, -502, -450], C: [10, 51.5, -494.2, -460.6] } as const;
const { x: qx, z: qz, depth, width } = Q01_QUAY;
for (const option of ['A', 'B', 'C'] as const) {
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
// The bridge leaves the quay's south edge and stays 20 m from the halos' centre (77, −423; outer radius about 19 m).
assert.equal(Q01_BRIDGE.z0, qz + width / 2);
assert.ok(77 - Q01_BRIDGE.x1 > 20 + 15, 'bridge clear of the sharing halos');
assert.ok(Q01_BRIDGE.z1 > Q01_BRIDGE.z0 && Q01_BRIDGE.kerbZ > Q01_BRIDGE.z1 && Q01_BRIDGE.walkZ > Q01_BRIDGE.kerbZ, 'bridge runs south to the shore, then the path to the hub walk');
// The landing path stays on top of the shore kerb (tidal-edge, −0.05 m between z −364 and −359, measured) and meets the hub walk (−0.28 m).
assert.ok(Q01_BRIDGE.y1 >= -.03 && Q01_BRIDGE.kerbZ >= -358, 'path level over the shore kerb');
assert.ok(Q01_BRIDGE.walkY > -.28 && Q01_BRIDGE.walkY < -.2, 'path meets the hub walk');
console.log('q01Surroundings: ok');
