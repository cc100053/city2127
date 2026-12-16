// Exercise the actual exhibition graph, independently of the fallback cars in movers2027.test.
import assert from './assert.ts';
import baked from '../asset/models/odaiba2027/city2027-map.json' with { type: 'json' };
import streets from '../src/transit27/streets.json' with { type: 'json' };
import { mapSources27 } from '../scripts/mapSources27.mjs';
import { groundAt, Ground, surfaceHeightAt } from '../src/city2027Map.ts';
import { edge, hotelStrip, hotelWalk, hotelPaint } from '../src/roadEdges27.ts';
import { approachHeight } from '../src/trench27.ts';
import { trafficNetwork } from '../src/traffic27.ts';
import { walks2027 } from '../src/movers2027.ts';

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

// The tapered hotel approaches meet existing pavement before the crossing.
// Check all 101 cross sections, including the footpath's inner kerb.
const deck = hotelStrip().attributes.position, path = hotelWalk().attributes.position;
const width = (p,i) => Math.hypot(p.getX(i+1)-p.getX(i), p.getZ(i+1)-p.getZ(i));
for (let i = 0; i < deck.count; i += 2) {
  const w = width(deck,i);
  assert.ok(Math.abs(width(path,i)-2.6)<.001);
  assert.equal(deck.getX(i+1), path.getX(i));
  assert.equal(deck.getZ(i+1), path.getZ(i));
  assert.ok(Math.abs(path.getY(i)-deck.getY(i+1)-.13)<.001);
  if (i === 0 || i === 200) assert.ok(Math.abs(w-4.4)<.001);
  if (i>=24 && i<=176) assert.ok(Math.abs(w-7.4)<.001);
  if (i) assert.ok(Math.abs(deck.getY(i)-deck.getY(i-2))<.06);
}
assert.equal(hotelPaint(0).attributes.position.count,154);
assert.ok(edge(1,0).x < -270, 'keep east zebra crossing clear');

// Check the route after the movers resample it. Smoothing a grid trace here
// previously sent the inside stream of walkers over the kerb.
const centre = Array.from({length: path.count / 2}, (_,i) =>
  [0,2,1].map(axis => (path.getComponent(2*i,axis) + path.getComponent(2*i+1,axis)) / 2));
const walk = walks2027().find(l => Math.hypot(l.p[0][0]-centre[0][0],l.p[0][1]-centre[0][1]) < .02);
assert.ok(walk && walk.length > 160);
for (const [x,z,y] of walk.p) {
  assert.ok(centre.slice(1).some(([bx,bz,by],i) => {
    const [ax,az,ay] = centre[i], dx = bx-ax, dz = bz-az;
    const u = Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-ax-u*dx,z-az-u*dz,y-ay-u*(by-ay)) < .05;
  }), 'hotel walkers must follow the raised path through each bend');
}

// Each end of the trench should be level with the street. Deeper sections
// and unrelated surfaces above the cut retain their original elevation.
for (const [s,end] of [[349.101,-.397944],[-290.886,-.527716]]) {
  for (const d of [0,8,16,24,32]) {
    const along = (s-Math.sign(s)*d)/(.8084**2+.5886**2);
    const x = 43.5+.8084*along, z = 88.3-.5886*along;
    const y = end-.06*d;
    const actual = approachHeight(x,y,z);
    assert.ok(Math.abs(actual - (y+(-.28-end)*Math.max(0,1-d/24))) < .001);
    assert.equal(approachHeight(x,10,z),10);
  }
}
