import assert from './assert.ts';
import { Ground, groundAt, openWater } from '../src/city2027Map.ts';
import { BOAT_KINDS, boatCounts, boatPoses2027, carPoses2027, MOORED, personPoses2027, railRoute2027, streets2027, trainPoses2027 } from '../src/movers2027.ts';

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

// Cars and buses stand on the street corridor (road or its pavement, within 2 m) in at least 97 % of their poses, never on water;
// people stand on paving (pavement, road crossings, plazas) in 95 %; both checked over a minute.
const onClass = (x: number, z: number, classes: number[]) => { for (const [dx, dz] of [[0, 0], [2, 0], [-2, 0], [0, 2], [0, -2]]) if (classes.includes(groundAt(x + dx, z + dz))) return true; return false; };
let carsOn = 0, carsAll = 0, wet = 0, peopleOn = 0, peopleAll = 0;
for (let time = 0; time < 60; time += 3) {
  for (const c of carPoses2027(time)) { if (c.scale < .5) continue; carsAll++; if (onClass(c.x, c.z, [Ground.Road, Ground.Footway])) carsOn++; if (groundAt(c.x, c.z) === Ground.Water) wet++; }
  for (const p of personPoses2027(time)) { if (p.scale < .5) continue; peopleAll++; if (onClass(p.x, p.z, [Ground.Road, Ground.Footway, Ground.Plaza])) peopleOn++; }
}
assert.ok(carsAll > 200 && carsOn / carsAll > .97 && wet === 0, `cars on streets: ${carsOn}/${carsAll}, ${wet} on water`);
assert.ok(peopleAll > 150 && peopleOn / peopleAll > .95, `people on paving: ${peopleOn}/${peopleAll}`);
// The Yurikamome: one route over 3 km along the guideway (above 6 m), trains in sight.
const route = railRoute2027();
assert.ok(route && route.length > 3000 && route.p.every(q => q[2] > 6), 'Yurikamome route on the guideway');
assert.ok(trainPoses2027(30).some(p => p.scale > .5), 'a Yurikamome train in sight');
// rex 2026-12-12 (cars and trains jittered on the bake's stair-stepped lines): every car, bus and train car in sight turns at most 3°
// from one frame to the next at 30 fps, over a minute.
const lines = streets2027(), rail = route, turn = (a: number, b: number) => Math.abs(((b - a) * 180 / Math.PI + 540) % 360 - 180);
let steepest = 0, steepAt = '', checked = 0;
let lastCars = carPoses2027(0, lines), lastTrains = trainPoses2027(0, rail);
for (let frame = 1; frame <= 30 * 60; frame++) {
  const time = frame / 30, cars = carPoses2027(time, lines), trains = trainPoses2027(time, rail);
  for (const [now, before, kind] of [[cars, lastCars, 'car'], [trains, lastTrains, 'train']] as const)
    for (const [i, p] of now.entries()) if (p.scale > .5 && before[i].scale > .5) {
      checked++;
      const step = turn(before[i].yaw, p.yaw);
      if (step > steepest) { steepest = step; steepAt = `${kind} ${i} at t ${time.toFixed(2)} (${p.x.toFixed(0)}, ${p.z.toFixed(0)})`; }
    }
  lastCars = cars; lastTrains = trains;
}
assert.ok(checked > 100_000 && steepest <= 3, `steepest turn ${steepest.toFixed(1)}° a frame: ${steepAt}`);
console.log('movers2027: ok', `steepest ${steepest.toFixed(2)}°/frame`, JSON.stringify(Object.fromEntries(seen)), `cars ${carsOn}/${carsAll}, people ${peopleOn}/${peopleAll}`);
