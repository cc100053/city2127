// 2027 road furniture (Pass 8, src/streetFurniture27.ts, src/signals27.ts, asset/models/odaiba2027/furniture27.json): the automated checks
// that need no browser. Signal heads face their own approach's drivers and stand past its stop line on the driver's left; every approach
// has one stop line and one head; no two conflicting movements (or a walk and the traffic across it) are ever shown green together;
// poles and signs stand off the carriageway and near a road; street lights keep out from under the guideway and off signal poles.
// The paint detector finds a synthetic zebra and its stop line. Floating and clearance against buildings, the guideway and the
// footbridges need the meshes: tests/streetFurniture27.browser.mjs.
import assert from './assert.ts';
import * as T from 'three';
import { FURNITURE_2027 as L, furniturePoles, planLights, underGuideway } from '../src/streetFurniture27.ts';
import { createSignalControl, movingGroups, SIGNAL_TIMING, signalPlan, vehicleAspect, pedAspect } from '../src/signals27.ts';
import { groundAt, Ground } from '../src/city2027Map.ts';
// @ts-expect-error plain .mjs
import { crossings } from '../scripts/street27Detect.mjs';

type XZ = readonly [number, number];
const dot = (a: XZ, b: XZ) => a[0] * b[0] + a[1] * b[1];
const facing = (yaw: number): XZ => [Math.sin(yaw), Math.cos(yaw)];
const left = (d: XZ): XZ => [d[1], -d[0]];          // x east, z south: a driver heading d has the left side at (d.z, −d.x)
/** Off the carriageway at the plan map's 2 m cells: some ground other than road within 1.5 m (the browser test checks the meshes). */
const offRoad = (x: number, z: number) => [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [1, 1], [1, -1], [-1, 1], [-1, -1]].some(([a, b]) => groundAt(x + a, z + b) !== Ground.Road);
const nearRoad = (x: number, z: number, reach: number) => {
  for (let r = 0; r <= reach; r += 1) for (let k = 0; k < 16; k++) if (groundAt(x + Math.cos(k * Math.PI / 8) * r, z + Math.sin(k * Math.PI / 8) * r) === Ground.Road) return true;
  return false;
};

assert.ok(L.intersections.length >= 6 && L.intersections.length <= 20, `a signal at the main junctions only, not at every small one (${L.intersections.length})`);
const control = createSignalControl(L.intersections);

for (const j of L.intersections) {
  const heads = new Map(j.heads.map(h => [h.id, h]));
  assert.ok(new Set(j.heads.map(h => h.id)).size === j.heads.length, `${j.id}: signal ids unique`);
  // Stop line ↔ signal: each approach (lane group) has its stop line and exactly one vehicle head, of its own group.
  for (const a of j.approaches) {
    const h = heads.get(a.signal);
    assert.ok(h && h.approach === a.id && h.group === a.group, `${j.id} ${a.id}: its own head`);
    assert.equal(j.heads.filter(x => x.approach === a.id).length, 1, `${j.id} ${a.id}: one head per approach`);
    assert.ok(a.stop.length === 2 && Math.hypot(a.stop[1][0] - a.stop[0][0], a.stop[1][1] - a.stop[0][1]) > 2, `${j.id} ${a.id}: a stop line`);
    // Orientation: the head's lenses face the approaching drivers.
    assert.ok(dot(facing(h!.yaw), a.dir) < -.95, `${j.id} ${a.id}: head faces its traffic`);
    // Past the stop line (across the junction), in sight: 3–50 m beyond it, 4.5–6.5 m up.
    const ahead = dot([h!.x - a.x, h!.z - a.z], a.dir);
    assert.ok(ahead > 3 && ahead < 50, `${j.id} ${a.id}: head ${ahead.toFixed(1)} m past the stop line`);
    assert.ok(h!.y - a.stopY > 4.5 && h!.y - a.stopY < 6.5, `${j.id} ${a.id}: head height ${(h!.y - a.stopY).toFixed(2)}`);
    // Left-hand traffic: the pole stands on the far-left corner with its arm reaching right over the lanes, or (across a slip lane) on
    // the median nose with the arm reaching left, or at a T straight ahead past the far kerb; the head hangs over the approach's lanes.
    const pole = j.poles.find(p => p.heads.includes(h!.id))!, side = dot([pole.x - a.x, pole.z - a.z], left(a.dir));
    const arm = pole.arms.find(r => Math.abs(r.length - (h!.arm ?? 0)) < .02 && (h!.arm ?? 0) > .2);
    assert.ok((h!.arm ?? 0) < .2 ? Math.abs(side) < 1 && offRoad(pole.x, pole.z) : side > 0 ? dot(arm!.dir, left(a.dir)) < -.99 : dot(arm!.dir, left(a.dir)) > .99,
      `${j.id} ${a.id}: pole and arm on the proper side (${side.toFixed(1)} m)`);
    const lateral = dot([h!.x - a.x, h!.z - a.z], left(a.dir));
    assert.ok(Math.abs(lateral) < a.width / 2 + 2.5, `${j.id} ${a.id}: head over the approach's lanes (${lateral.toFixed(1)} m)`);
  }
  // Pedestrian heads: at their crossing, facing along it (across the road).
  for (const cw of j.crosswalks) for (const id of cw.heads) {
    const h = heads.get(id)!;
    assert.ok(Math.abs(dot(facing(h.yaw), cw.e)) > .95, `${j.id} ${id}: faces across the road`);
    assert.ok(Math.abs(dot([h.x - cw.x, h.z - cw.z], cw.s)) < cw.depth / 2 + 4, `${j.id} ${id}: at its crossing`);
  }
  // Poles stand apart and off the carriageway.
  for (const p of j.poles) for (const q of j.poles) if (p !== q) assert.ok(Math.hypot(p.x - q.x, p.z - q.z) > 1.2, `${j.id}: ${p.id} and ${q.id} apart`);
  // Conflicting greens: over two cycles, no two approaches that cross (or meet head on in the other group) are green together, and no
  // walk is shown while the traffic across that crossing has green or yellow.
  const plan = control.plans.get(j.id)!;
  for (let t = 0; t < plan.cycle * 2; t += .25) {
    const states = j.approaches.map(a => ({ a, s: vehicleAspect(plan, a.group, t) }));
    const going = states.filter(x => x.s.aspect !== 'red' || x.s.arrow);
    for (const p of going) for (const q of going) if (p !== q && Math.abs(dot(p.a.dir, q.a.dir)) < .7)
      assert.fail(`${j.id} t=${t}: ${p.a.id} and ${q.a.id} cross and both go`);
    for (const cw of j.crosswalks) {
      if (pedAspect(plan, cw.group, t) === 'stop') continue;
      const across = going.find(x => Math.abs(dot(x.a.dir, cw.s)) > .8 && Math.abs(dot([x.a.x - cw.x, x.a.z - cw.z], cw.e)) < Math.abs(cw.span[1] - cw.span[0]) / 2 + 3 && !x.s.arrow);
      assert.ok(!across || across.s.aspect === 'red', `${j.id} t=${t}: walk on ${cw.id} while ${across?.a.id} has ${across?.s.aspect}`);
    }
    assert.ok(movingGroups(plan, t).length <= 1, `${j.id} t=${t}: one group at a time`);
  }
}
// The cycle: green → yellow → red, an all-red between groups, from one table.
const plan = signalPlan('T', ['A', 'B']);
const seq = [...Array(Math.round(plan.cycle * 4))].map((_, i) => vehicleAspect(plan, 'A', i / 4 + plan.offset).aspect);
assert.ok(seq.join(',').includes('green,yellow') && seq.join(',').includes('yellow,red') && !seq.join(',').includes('red,yellow'), 'green, then yellow, then red');
assert.ok(plan.cycle === SIGNAL_TIMING.green.A + SIGNAL_TIMING.green.B + 2 * (SIGNAL_TIMING.yellow + SIGNAL_TIMING.allRed), `cycle from the timing table (${plan.cycle})`);
const allRed = [...Array(Math.round(plan.cycle * 4))].some((_, i) => { const t = i / 4 + plan.offset; return vehicleAspect(plan, 'A', t).aspect === 'red' && vehicleAspect(plan, 'B', t).aspect === 'red'; });
assert.ok(allRed, 'an all-red clearance');
assert.ok([...Array(Math.round(plan.cycle * 4))].some((_, i) => pedAspect(plan, 'A', i / 4) === 'flash'), 'the walk light flashes before it ends');

// Every pole and sign off the asphalt (on the 2027 plan map) and every sign beside a road.
const all = furniturePoles();
const onRoad = all.filter(([x, z]) => !offRoad(x, z));
assert.ok(onRoad.length === 0, `poles in the carriageway: ${onRoad.length} of ${all.length} ${JSON.stringify(onRoad.slice(0, 6))}`);
for (const s of [...L.directionSigns, ...L.speedSigns, ...L.stopSigns, ...L.noEntry, ...L.busStops]) assert.ok(nearRoad(s.x, s.z, 14), `sign at ${s.x}, ${s.z} beside a road`);
// 横断歩道 signs stand at their own painted crossing (some cross the Teleport bus terminal's lanes, which the plan map counts as plaza).
for (const s of L.walkSigns) assert.ok(Math.hypot(s.x - s.band[0], s.z - s.band[1]) < 24, `crossing sign at ${s.x}, ${s.z} by its crossing`);
// Direction signs: real places only, different boards, Japanese and English on each line.
const PLACES = ['台場', 'お台場海浜公園', '東京テレポート駅', '青海', '有明', '豊洲', 'レインボーブリッジ', '新橋'];
for (const s of L.directionSigns) for (const e of s.entries) assert.ok(PLACES.includes(e.ja) && /^[A-Z]/.test(e.en), `direction sign place ${e.ja}`);
assert.ok(new Set(L.directionSigns.map(s => JSON.stringify(s.entries))).size > 1, 'direction signs differ');
// Expressway boards only on the trench (湾岸線) or at its ramps, numbers as Shutoko signs them.
for (const e of L.expressway) {
  assert.ok(e.kind === 'entrance' ? e.y > -1 : e.y < -5, `expressway ${e.kind} at ${e.x}, ${e.z}`);
  for (const b of e.boards) assert.ok(['B', '11'].includes(b.route) && (!('number' in b) || b.number === 'B22'), 'route B or 11, entrance B22');
}
assert.ok(L.busStops.some(b => b.ja === 'フジテレビ前') && L.busStops.some(b => b.ja === '台場駅前'), 'the two bus stops by name');

// Street lights: under the guideway or on a signal pole they are left out; in a median they are the double type.
const guideway = underGuideway(-200, 60, 400);
assert.ok(guideway, 'the guideway is on the plan map');
const lamp = (x: number, z: number, kind = 'road', height = 10) => ({ position: new T.Vector3(x, 0, z), quaternion: new T.Quaternion(), height, kind });
const firstPole = L.intersections[0].poles[0];
const lit = planLights([lamp(firstPole.x + 1, firstPole.z), lamp(firstPole.x + 30, firstPole.z + 30, 'pedestrian', 4.5), lamp(firstPole.x + 30.5, firstPole.z + 30, 'pedestrian', 4.5)]);
assert.ok(lit.dropped.some(d => d.why === 'signal or sign pole'), 'no light on a signal pole');
assert.ok(lit.dropped.some(d => d.why === 'too close to another light'), 'lights are spread');
const rails = (await import('../src/city2027Map.ts')).city2027Map().rails ?? [];
const railPoint = rails[0].p[Math.floor(rails[0].p.length / 2)];
assert.ok(planLights([lamp(railPoint[0], railPoint[1], "road", 12)]).dropped.some(d => d.why === 'under the guideway'), 'no light through the guideway deck');

// Paint detector on a synthetic mask: a north–south road 14 m wide, a zebra of 6 stripes across it and a stop line 2 m before it.
const n = 400, span = 60, res = span / n, cells = new Uint8Array(n * n);
for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
  const x = -span / 2 + (c + .5) * res, z = -span / 2 + (r + .5) * res;
  let v = Math.abs(x) < 7 ? 1 : 3;
  if (Math.abs(x) < 6.5 && Math.abs(z) < 2 && Math.abs(((x + 6.5) % 1.2) - .3) < .25) v = 2;      // stripes 0.5 m wide, 4 m long, every 1.2 m
  if (x > .2 && x < 6.5 && Math.abs(z - 4.6) < .2) v = 2;                                      // stop line on the left half (south-bound)
  cells[r * n + c] = v;
}
const bands = crossings({ x: 0, z: 0, span, n, data: Array.from(cells, v => String.fromCharCode(48 + v)).join("") });
assert.equal(bands.length, 1, 'one zebra found');
assert.ok(Math.abs(Math.abs(bands[0].s[1]) - 1) < .05, 'traffic runs north–south across it');
assert.ok(bands[0].stops.length >= 1, 'its stop line found');
console.log(`streetFurniture27: ${L.intersections.length} junctions, ${L.intersections.reduce((a, j) => a + j.heads.length, 0)} heads, ${all.length} poles ok`);
