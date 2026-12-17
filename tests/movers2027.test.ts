import * as T from 'three';
import { loopBus, walkLight } from '../src/districtLife2027.ts';
import assert from './assert.ts';
import { WAVE_ORIGIN } from '../src/timeJump.ts';
import { Ground, groundAt, openWater } from '../src/city2027Map.ts';
import survey from '../src/walkSurvey27.json' with { type: 'json' };
import { createStreets2027, surveyProfileIndex, tracedWalks2027, walks2027, BOAT_KINDS, boatCounts, boatPoses2027, carPoses2027, MOORED, personPoses2027, railRoute2027, streets2027, trainPoses2027 } from '../src/movers2027.ts';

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
// The Yurikamome: one route over 3 km along the guideway (above 10 m), trains in sight.
const route = railRoute2027();
assert.ok(route && route.length > 3000 && route.p.every(q => q[2] > 10), 'Yurikamome route on the guideway');
const daibaDeck = route!.p.filter(([x,z]) => Math.hypot(x+240,z-87) < 28);
assert.ok(daibaDeck.length > 40 && daibaDeck.every(([,,y]) => y > 13 && y < 17),
  'fallback Yurikamome stays above the 7 m station concourse');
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

// Every paving survey profile still finds its walk. A re-baked map or a moved trace
// would otherwise leave the walk on its uncorrected line without any error.
const traced = tracedWalks2027(), matches = survey.map(() => 0);
for (const walk of traced) { const i = surveyProfileIndex(walk); if (i >= 0) matches[i]++; }
const unmatched = matches.flatMap((n, i) => n === 1 ? [] : [`#${i} at (${survey[i].start.join(', ')}) matches ${n}`]);
assert.equal(unmatched.length, 0, `walkSurvey27.json profiles must each match one traced walk: ${unmatched.join('; ')}`);

// A route slot keeps its outfit, including across the detail switch and a clock seek.
const walks = walks2027(), first = personPoses2027(0, walks);
assert.equal(walks.filter(w => w.ring).length, 1);
assert.equal(new Set(first.map(p => p.style)).size, 6);
const eye = new T.Vector3(0, 500, 0), streets = createStreets2027(eye);
for (const part of ['road','walk','kerb']) {
  assert.ok(streets.roots[0].getObjectByName('z27-hotel-' + part), 'fallback hotel ' + part);
}
const crowd = streets.roots[1].children.filter(m => m.name.startsWith('z27-people-')) as T.InstancedMesh[];
assert.equal(crowd.length, 12);
for (const time of [0, 8, 120, 1, -2]) {
  if (time) eye.set(-255, 9, -95);
  streets.update(time);
  const poses = personPoses2027(time, walks);
  assert.ok(poses.every((p,i) => first[i].style === p.style));
  assert.equal(crowd.reduce((n,m) => n + m.count, 0), poses.length);
  const near = crowd.filter(m => !m.name.endsWith('-far')).reduce((n,m) => n + m.count, 0);
  assert.ok(time ? near >= 12 : near === 0);
  for (const mesh of crowd.filter(m => m.count > 0)) {
    assert.equal(mesh.morphTexture!.image.height, mesh.instanceMatrix.count);
    const weights = new T.Mesh(mesh.geometry);
    mesh.getMorphAt(mesh.count - 1, weights);
    assert.ok(Math.abs(weights.morphTargetInfluences!.reduce((a,b) => a+b,0) - 1) < 1e-5);
  }
}

// The exhibition sweep stays distant. Exercise the 85 m boundary on one complete family,
// then reverse the wave and the view without advancing the clock.
{
  const family = first.find(p => p.style === 4 && p.scale >= .85)!;
  const target = new T.Vector3(family.x, family.y, family.z);
  const camera = new T.PerspectiveCamera(42, 16 / 9, 2, 9000);
  const distance = Math.hypot(family.x - WAVE_ORIGIN.x, family.z - WAVE_ORIGIN.z);
  const at = new T.Vector3();
  function tiers(z: number, radius: number, away = false) {
    camera.position.copy(target).z += z;
    eye.copy(camera.position);
    camera.lookAt(family.x, family.y, family.z + (away ? 2 * z : 0));
    streets.update(0, camera, radius);
    const names: string[] = [];
    for (const m of crowd) for (let i = 0; i < m.count; i++) {
      at.fromArray(m.instanceMatrix.array, i * 16 + 12);
      if (at.distanceTo(target) < .001) names.push(m.name);
    }
    return names;
  }
  assert.deepEqual(tiers(85.01, 0), ['z27-people-family-far']);
  assert.deepEqual(tiers(84.99, distance + .1), ['z27-people-family']);
  assert.deepEqual(tiers(84.99, distance + 3), []);
  assert.deepEqual(tiers(84.99, 0, true), []);
  assert.deepEqual(tiers(84.99, 0), ['z27-people-family']);
}

// Activity weights work for negative seeks, loops, walking into a stop and leaving it.
const atLookout = (t: number) => personPoses2027(t, walks).filter(p => p.activity === 'photo' || p.activity === 'rest');
for (const [i,p] of atLookout(7).entries()) {
  const later = atLookout(8)[i];
  assert.equal(p.action, 1);
  assert.equal(p.stop, 1);
  assert.equal(p.z, later.z);
  assert.equal(p.walked, later.walked);
  assert.equal(atLookout(27)[i].z, p.z);
  assert.equal(atLookout(-13)[i].z, p.z);
  assert.equal(atLookout(2)[i].stop, 0);
  assert.equal(atLookout(15)[i].action, 0);
}
assert.equal(atLookout(7).length, 2);
assert.ok(first.some(p=>p.activity === 'friends'));
for (let tick = 0; tick < 1200; tick++) {
  const poses = personPoses2027(tick / 2, walks);
  for (const p of poses) {
    if (!p.activity || p.scale < .9) continue;
    assert.ok(onClass(p.x,p.z,[Ground.Road,Ground.Footway,Ground.Plaza]), 'activity on paving');
    if (p.activity !== 'friends') {
      assert.ok(Math.hypot(p.x+213,p.z+106) < 3.45);
      assert.ok(p.action! >= 0 && p.action! <= p.stop! && p.stop! <= 1);
    }
    for (const q of poses) {
      if (p === q || q.scale < .9 || Math.abs(q.x-p.x) > 1) continue;
      assert.ok(Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z) > .92, 'clear activity lane');
    }
  }
}

// District choreography is a pure function of the city clock.
const districtAt = (t: number, area: string) => personPoses2027(t, walks).filter(p=>p.district===area);
for (const area of ['station','bridge','mall']) {
  const lane = districtAt(4,area);
  assert.ok(lane.some(p=>Math.cos(p.yaw)>0) && lane.some(p=>Math.cos(p.yaw)<0),area);
}
assert.equal(districtAt(4,'phone')[0].action,1);
assert.equal(districtAt(10,'phone')[0].action,0);
assert.equal(districtAt(8,'window').filter(p=>p.stop===1).length,2);
assert.equal(districtAt(4,'crossing').filter(p=>p.stop===1).length,12);
assert.equal(districtAt(12,'crossing').filter(p=>p.y<.15).length,12);
for (let tick=-280; tick<280; tick++) {
  const time=tick/10, bus=loopBus(time);
  assert.equal(walkLight(time),walkLight(time+28));
  if (walkLight(time)) assert.equal(bus.scale,0);
  for (const p of districtAt(time,'crossing')) {
    if (p.scale<.01) continue;
    if (p.y<.24) assert.ok(walkLight(time),'road occupied on red');
    if (bus.scale>.01) assert.ok(Math.hypot(bus.x-p.x,bus.z-p.z)>6,'bus clearance');
  }
}
// Check all visible centres, including unrelated paths crossing at grade.
let previous = first;
for (let tick=0; tick<6000; tick++) {
  const time=tick/10, current=personPoses2027(time,walks);
  for (const [i,p] of current.entries()) {
    const q=previous[i];
    if (p.scale<.85 || q.scale<.85) continue;
    assert.ok(Math.hypot(p.x-q.x,p.y-q.y,p.z-q.z)<.3,'sudden lane change at '+time);
  }
  previous=current;
  const visible=current.filter(p=>p.scale>=.85).sort((a,b)=>a.x-b.x);
  for (const [i,p] of visible.entries()) {
    for (let j=i+1; j<visible.length && visible[j].x-p.x<.72; j++) {
      const q=visible[j];
      assert.ok(Math.hypot(q.x-p.x,q.y-p.y,q.z-p.z)>=.72,'crowd spacing at '+time);
    }
  }
}
