// Living-city movers round 2: traffic keeps its lanes, never overlaps, and is not a conveyor (speeds and gaps differ and change).
import * as T from 'three';
import assert from './assert.ts';
import { laneFlow } from '../src/laneTraffic.ts';
import { backdropRunLoops, runFlow } from '../src/siteSurrounds.ts';
import { BACKDROP_RUNS } from '../src/roadRepair.ts';

const cv = (xs: number[]) => { const m = xs.reduce((a, b) => a + b, 0) / xs.length; return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length) / m; };

// A plain two-lane loop: no two cars in one lane overlap, cars sit on lane centres (0 or 1) unless mid-change, and both speeds and
// gaps vary across cars and over time.
{
  const flow = laneFlow({ span: 360, count: 11, seed: 3, speed: [6.5, 10], lanes: 2 });
  const speeds: number[] = [], gaps: number[] = [], drift: number[][] = Array.from({ length: 11 }, () => []);
  let changes = 0, lastLane = flow.step(100).map(c => c.lane);
  for (let t = 100; t < 400; t += 1 / 30) {
    const cars = flow.step(t);
    cars.forEach((c, i) => {
      if (c.lane !== lastLane[i]) changes++;
      if (c.signal === 0) assert.ok(Math.abs(c.lat - c.lane) < 1e-6, `car ${i} off lane centre at ${t.toFixed(1)}: ${c.lat}`);
      let next = Infinity;
      for (const [j, d] of cars.entries()) {
        if (j === i || Math.abs(d.lat - c.lat) > .6) continue;
        const ahead = ((d.s - c.s) % 360 + 360) % 360;
        if (ahead > 0) next = Math.min(next, ahead);
        if (ahead > 0 && ahead < 180) assert.ok(ahead > (c.length + d.length) / 2 - .05, `cars ${i},${j} overlap in lane at ${t.toFixed(1)}`);
      }
      if (Math.round(t * 30) % 300 === 0) { if (next < 360) gaps.push(next); speeds.push(c.v); drift[i].push(c.v); }
    });
    lastLane = cars.map(c => c.lane);
  }
  assert.ok(cv(speeds) > .08, `speeds too uniform: cv ${cv(speeds).toFixed(3)}`);
  assert.ok(cv(gaps) > .3, `gaps too uniform: cv ${cv(gaps).toFixed(3)}`);
  assert.ok(drift.filter(d => cv(d) > .03).length >= 6, 'most cars should change speed over time');
  assert.ok(changes >= 2, `expected some overtaking lane changes, saw ${changes}`);
}

// Review stills are repeatable: stepping straight to t gives the same cars whatever was shown before.
{
  const a = laneFlow({ span: 200, count: 6, seed: 9, speed: [6.5, 10], lanes: 2 }), b = laneFlow({ span: 200, count: 6, seed: 9, speed: [6.5, 10], lanes: 2 });
  a.step(50); a.step(500); const s = a.cars.map(c => c.s.toFixed(3)).join();
  b.step(500); assert.equal(b.cars.map(c => c.s.toFixed(3)).join(), s);
}

// The backdrop runs: every visible pod rides a lane centre (2.25 or 6.75 m off the axis, never the 4.5 m dashes) outside the turning
// circle's funnel, and keeps under the circle's speed on it.
{
  const loops = backdropRunLoops(), p = new T.Vector3();
  assert.equal(loops.length, 4);
  loops.forEach((loop, k) => {
    const run = BACKDROP_RUNS.filter(r => r[3] > 6)[k < 2 ? 0 : 1], [[x0, z0], [ux, uz]] = run;
    const flow = runFlow(loop, k);
    for (let t = 60; t < 240; t += .5) for (const car of flow.step(t)) {
      const shown = loop.place(car.s, car.lat, p);
      if (!shown) continue;
      const across = Math.abs(-(p.x - x0) * uz + (p.z - z0) * ux);
      if (car.signal === 0 && !loop.merged?.(car.s)) assert.ok(Math.abs(across - 6.75) < .01 || Math.abs(across - 2.25) < .01, `loop ${k}: pod ${across.toFixed(2)} m off the axis`);
      if (loop.limit && loop.limit(car.s) < 10) assert.ok(car.v < 5.2, `loop ${k}: ${car.v.toFixed(1)} m/s in the circle`);
    }
  });
}
console.log('laneTraffic ok');

// Stops: kerb-lane pods pull up on the mark, stand 9–14 s, and the cars behind queue or pass in the inner lane.
{
  const flow = laneFlow({ span: 330, count: 10, seed: 21, speed: [6.5, 10], lanes: 2, stops: [150], stopShare: .5 });
  let stopsSeen = 0, longest = 0;
  for (let t = 50; t < 650; t += 1 / 30) for (const c of flow.step(t)) {
    if (c.stopped > 0) {
      assert.ok(c.lane === 0 && c.v === 0, 'a pod at a stop stands in the kerb lane');
      assert.ok(Math.abs(((150 - c.s) % 330 + 330) % 330) < 1.5, `pod stands ${(150 - c.s).toFixed(1)} m off the stop`);
      longest = Math.max(longest, c.stopped);
      if (c.stopped < 1 / 30 + 1e-6) stopsSeen++;
    }
  }
  assert.ok(stopsSeen >= 5, `only ${stopsSeen} stops in 10 minutes`);
  assert.ok(longest > 8.9 && longest < 14.1, `dwell ${longest.toFixed(1)} s`);
}
console.log('laneTraffic stops ok');
