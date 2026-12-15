// Living-city movers round 2: placed people actually go somewhere (walkLife): about half travel tens of metres between spots and come
// back, nobody walks across a forbidden strip, the stills are repeatable, and the people who stay keep crowdLife.
import * as T from 'three';
import assert from './assert.ts';
import { pedestrians, type LifeSpot } from '../src/mobility.ts';
import { walkGraph, walkLife } from '../src/walkLife.ts';

// A 60 × 40 m plaza with 24 people in pairs and singles; a road strip at x 28–34 nobody may cross.
const spots: LifeSpot[] = [];
for (let k = 0; k < 24; k++) {
  const x = (k % 6) * 9 + (k % 2) * 1.1 - 2, z = Math.floor(k / 6) * 10 + (k % 3) * .4;
  spots.push({ x: x > 27 && x < 35 ? x + 9 : x, y: 0, z, yaw: k * 1.3 });
}
const road = (x: number) => x > 28 && x < 34;
const kerb = (x: number) => x > 27 && x < 35; // the road plus a metre each side: walkers step aside and walk in pairs
const graph = walkGraph(spots, { forbid: kerb });
graph.near.forEach((near, i) => near.forEach(j => assert.ok((graph.points[i].x < 28) === (graph.points[j].x < 28), `route ${i}–${j} crosses the road`)));
assert.ok(graph.near.slice(0, spots.length).filter(n => n.length).length >= 20, 'most people have somewhere to walk');

const root = new T.Group(), crowd = pedestrians(root, spots.length, 'test-people', false);
const motion = walkLife(crowd, spots, 1, { forbid: kerb });
const where = (i: number) => { const m = new T.Matrix4(); crowd.meshes[0].getMatrixAt(i, m); return new T.Vector3().setFromMatrixPosition(m); };
const start = spots.map((_, i) => { motion(0); return where(i); });
let far = 0, movingAtOnce = 0;
const furthest = spots.map(() => 0);
for (let t = 0; t <= 120; t += .5) {
  motion(t);
  let moving = 0;
  spots.forEach((s, i) => {
    const p = where(i), d = Math.hypot(p.x - start[i].x, p.z - start[i].z);
    furthest[i] = Math.max(furthest[i], d);
    assert.ok(!road(p.x), `person ${i} on the road at ${t}s`);
    if (d > .5) moving++;
  });
  movingAtOnce = Math.max(movingAtOnce, moving);
}
far = furthest.filter(d => d > 3).length;
assert.ok(far >= spots.length * .35, `only ${far} of ${spots.length} people went anywhere`);
assert.ok(movingAtOnce >= spots.length * .3, `at most ${movingAtOnce} people away from their spot at once`);
// Repeatable: the pose at t does not depend on what was shown before.
motion(37.5); const a = where(5).toArray().map(v => v.toFixed(4)).join();
motion(3); motion(37.5); assert.equal(where(5).toArray().map(v => v.toFixed(4)).join(), a);
console.log(`walkLife ok: ${far}/${spots.length} travel, up to ${movingAtOnce} away at once`);

// The baked terrace routes (src/terraceLife.ts) still match their spots: one row per spot and lookout, indices in range, both ways.
{
  const { TERRACE_SPOTS, TERRACE_ROUTES } = await import('../src/terraceLife.ts');
  for (const [id, spots] of Object.entries(TERRACE_SPOTS)) {
    const r = TERRACE_ROUTES[id];
    assert.ok(r, `${id} has no baked routes`);
    const n = spots.length + r.lookouts.length;
    assert.equal(r.near.length, n, `${id}: ${r.near.length} route rows for ${n} points`);
    r.near.forEach((near, i) => near.forEach(j => { assert.ok(j >= 0 && j < n && j !== i, `${id}: bad route ${i}–${j}`); assert.ok(r.near[j].includes(i), `${id}: route ${i}–${j} one way`); }));
    r.lookouts.forEach((p, k) => assert.ok(r.near[spots.length + k].length === 1 && r.near[spots.length + k][0] < spots.length, `${id}: lookout ${k} hangs off one spot`));
  }
}
console.log('terrace routes ok');
