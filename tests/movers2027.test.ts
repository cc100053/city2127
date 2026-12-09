import assert from './assert.ts';
import { Ground, groundAt, openWater } from '../src/city2027Map.ts';
import { BOAT_KINDS, boatCounts, boatPoses2027, MOORED } from '../src/movers2027.ts';

// The baked map: the sea west of the island, land under Fuji, a road and a footway somewhere.
assert.ok(openWater(-900, 0, 50) && groundAt(35, 40) !== Ground.Water, 'map: sea off the west shore, land at Fuji');

// Every 2027 boat keeps 3 m of open 2027 water round its hull (corners and mid-sides) over ten minutes: none on land or a pier.
const CARGO = { x: 5, stern: -30.5, bow: 30.5 };
const bad = new Map<string, string>();
const seen = new Map<string, number>();
for (let time = 0; time < 600; time += .5) {
  const poses = boatPoses2027(time);
  for (const [i, b] of poses.entries()) {
    seen.set(b.kind, (seen.get(b.kind) ?? 0) + 1);
    if (b.scale < .3) continue;
    const hull = b.kind === 'cargo' ? CARGO : BOAT_KINDS[b.kind], s = b.scale, c = Math.cos(b.yaw), n = Math.sin(b.yaw);
    for (const [ax, az] of [[-1, hull.stern], [1, hull.stern], [-1, hull.bow], [1, hull.bow], [-1, 0], [1, 0], [0, hull.bow], [0, hull.stern]]) {
      const lx = ax * hull.x * s, lz = az * s, x = b.x + lx * c + lz * n, z = b.z - lx * n + lz * c;
      if (!openWater(x, z, 3) && !bad.has(`${b.kind}#${i}`)) bad.set(`${b.kind}#${i}`, `t ${time} at (${x.toFixed(0)}, ${z.toFixed(0)})`);
    }
  }
  // Boats near the hero (all but the far cargo ships) keep clear of each other: hulls 4 m apart.
  const near = poses.filter(b => b.kind !== 'cargo' && b.scale > .3);
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) {
    const a = near[i], b = near[j], gap = Math.hypot(a.x - b.x, a.z - b.z) - BOAT_KINDS[a.kind as keyof typeof BOAT_KINDS].bow - BOAT_KINDS[b.kind as keyof typeof BOAT_KINDS].bow;
    if (gap < 4 && !bad.has(`meet ${i}-${j}`)) bad.set(`meet ${i}-${j}`, `t ${time}: ${a.kind} and ${b.kind} ${gap.toFixed(1)} m apart`);
  }
}
assert.deepEqual([...bad].map(([k, v]) => `${k} ${v}`), [], 'every boat on open 2027 water, clear of the others');
const counts = boatCounts();
assert.ok(counts.yakatabune === MOORED.length + 2 && counts.waterBus === 2 && counts.motorboat === 3 && counts.cargo > 0, 'fleet sizes');
console.log('movers2027: ok', JSON.stringify(Object.fromEntries(seen)));
