// Run with Node 24. Count crowd submissions for one colour pass, independent of GPU speed.
import assert from 'node:assert/strict';
import { Scene, Vector3 } from 'three';
import { cameraV2 } from '../opening/cameraV2.js';
import { applyOffset, idleOffset, IDLE_PIVOT, zoomedFov } from '../opening/idleOrbit.js';
import { heroSettledCamera, HERO_SETTLED_POSITION, HERO_TARGET } from '../src/heroCamera.ts';
import { createStreets2027 } from '../src/movers2027.ts';
import { createTimeJump } from '../src/timeJump.ts';
import { waveRadius } from '../src/timeJumpWave.ts';

const camera = heroSettledCamera(1920, 1080), take = cameraV2('A-fast');
const streets = createStreets2027(camera.position);
const jump = createTimeJump(new Scene());
jump.fullCity(streets.roots);
const meshes = streets.roots[1].children.filter(m => m.name.startsWith('z27-people-') || m.name === 'z27-foot-contact');
// Project a standing 1.7 m reference at each submitted group. Buildings may still occlude it.
const foot = new Vector3(), head = new Vector3();
function count(heights) {
  let near = 0, far = 0, triangles = 0;
  for (const m of meshes) {
    if (!m.parent.visible || !m.visible) continue;
    triangles += m.count * (m.geometry.index ?? m.geometry.attributes.position).count / 3;
    if (m.name.endsWith('-far')) far += m.count;
    else if (m.name.startsWith('z27-people-')) near += m.count;
    if (!heights || m.name === 'z27-foot-contact') continue;
    for (let i = 0; i < m.count; i++) {
      foot.fromArray(m.instanceMatrix.array, i * 16 + 12);
      head.copy(foot).y += 1.7;
      foot.project(camera);
      head.project(camera);
      heights.push(Math.hypot(960 * (head.x - foot.x), 540 * (head.y - foot.y)));
    }
  }
  return { near, far, triangles };
}

function sample(ride, t, heights) {
  let radius = 0;
  if (ride) {
    const pose = take.pose(t);
    camera.position.fromArray(pose.position);
    camera.up.fromArray(pose.up);
    camera.lookAt(...pose.target);
    camera.fov = pose.fov;
    radius = waveRadius(take.waveBeat(t));
  } else {
    const offset = idleOffset(t), aim = new Vector3(...HERO_TARGET);
    camera.position.fromArray(HERO_SETTLED_POSITION);
    camera.up.set(0, 1, 0);
    applyOffset(camera.position, aim, offset, IDLE_PIVOT);
    camera.lookAt(aim);
    camera.fov = zoomedFov(42, offset);
  }
  camera.updateProjectionMatrix();
  const time = 20 + (ride ? 41.2 : 0) + t;
  jump.set(radius, time);
  streets.update(time);
  const before = count();
  streets.update(time, camera, radius);
  const after = count(heights);
  assert.ok(after.triangles <= before.triangles);
  return { t, radius, before, after };
}
for (const ride of [false, true]) {
  const heights = [];
  const frames = Array.from({ length: ride ? 541 : 721 }, (_, i) => sample(ride, i / (ride ? 30 : 10), heights));
  heights.sort((a,b) => a - b);
  console.log('1080p reference height (px), median / p95 / max', ...[.5, .95, 1].map(q => heights[Math.ceil(q * heights.length) - 1].toFixed(1)));
  const sum = key => frames.reduce((n, f) => n + f[key].triangles, 0);
  const peak = Math.max(...frames.map(f => f.after.near));
  console.log(ride ? 'ride' : 'idle', frames.length, sum('before'), sum('after'), 'peak near', peak);
  for (const f of frames.filter(f => f.t % (ride ? 2 : 18) === 0)) console.log(f.t, f.after);
  assert.ok(sum('after') < sum('before'));
  assert.ok(frames[0].after.far > 0);
  if (ride) assert.equal(frames.at(-1).after.triangles, 0);
  assert.deepEqual(sample(ride, 0), frames[0]);
}
