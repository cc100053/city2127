// 志乃 (Q05-C resident) beat: fixed length, continuous joints and camera, the story's key states in order.
import assert from './assert.ts';
import { SHINO_BEATS, SHINO_CAPTION, SHINO_CAPTION_FROM, SHINO_DURATION, SHINO_SPOT, shinoCamera, shinoPose } from '../src/shinoTimeline.ts';

assert.equal(SHINO_DURATION, 8, 'action length is fixed at 8 s (hero ≈ 17.6 s after a result)');
assert.ok(SHINO_DURATION - SHINO_CAPTION_FROM >= 4, 'caption up for at least 4 s');
assert.ok([...SHINO_CAPTION].length <= 34, 'caption ≤ 34 characters');

const channels = (t: number, night = false) => {
  const p = shinoPose(t, night);
  return [p.sit, p.lean, p.legs.swing, p.legs.knee, p.hatLift, p.hatAtChest, p.skyward, p.palm, p.bend, p.watch, p.toHaru,
    p.haru.play, p.haru.look, p.haru.spin];
};
let worst = 0, step = 0;
for (const night of [false, true]) {
  for (let t = 0; t < SHINO_DURATION; t += 1 / 120) {
    const a = channels(t, night), b = channels(t + 1 / 120, night);
    a.forEach((v, i) => { worst = Math.max(worst, Math.abs(b[i] - v)); });
    const p = shinoPose(t, night), q = shinoPose(t + 1 / 120, night);
    step = Math.max(step, Math.hypot(q.x - p.x, q.z - p.z), Math.hypot(q.haru.x - p.haru.x, q.haru.z - p.haru.z));
  }
}
assert.ok(worst < .08, `joint channels continuous (worst ${worst.toFixed(3)} per 1/120 s)`);
assert.ok(step < .05, `no position jumps (worst ${step.toFixed(3)} m per 1/120 s)`);

// Story order: seated → standing → at the snow edge → hat off → snow on the hair → snow in the palm → melted → the drop lands.
const at = (t: number) => shinoPose(t);
assert.equal(at(0).sit, 1, 'starts seated');
assert.equal(at(SHINO_BEATS.stand[1]).sit, 0, 'standing as the walk gets going');
assert.ok(at(0).hatOn && !at(SHINO_BEATS.hat[1]).hatOn, 'the hat comes off');
assert.ok(at(SHINO_BEATS.hairSnow[0]).hairSnow === 0 && at(SHINO_BEATS.hairSnow[1]).hairSnow === 1, 'snow settles on her hair');
assert.ok(at(6.4).palmSnow > .9, 'a pinch of snow in her palm');
assert.ok(at(SHINO_BEATS.melt[1]).palmSnow === 0, 'it melts');
assert.ok(at(SHINO_BEATS.drop[0] - .01).drop === -1 && at(SHINO_BEATS.drop[1]).drop === 1, 'one drop falls into the snow');
const end = at(SHINO_DURATION);
assert.ok(Math.hypot(end.x - SHINO_SPOT[0], end.z - SHINO_SPOT[1]) < 1e-6 && end.done, 'ends at the snow edge');
assert.equal(end.mouth, 'wistful', 'ends wistful');
assert.ok(at(SHINO_CAPTION_FROM - .01).caption === false && at(SHINO_CAPTION_FROM).caption, 'caption timing');
assert.ok(at(.5).haru.moving > 0 && at(2.6).haru.play === 1 && at(SHINO_DURATION).haru.look > 0, 'Haru runs in, plays, looks at her palm');

// Camera: no cut, small steps, ends nearer and narrower.
let cam = 0;
for (let t = 0; t < SHINO_DURATION; t += .01) {
  const a = shinoCamera(t), b = shinoCamera(t + .01);
  cam = Math.max(cam, Math.hypot(...a.position.map((v, i) => b.position[i] - v) as [number, number, number]),
    Math.hypot(...a.target.map((v, i) => b.target[i] - v) as [number, number, number]));
}
assert.ok(cam < .03, `camera continuous (worst ${cam.toFixed(3)} m per 10 ms)`);
assert.ok(shinoCamera(SHINO_DURATION).fov < shinoCamera(0).fov, 'eases in');
console.log(`shinoTimeline: PASS (worst joint step ${worst.toFixed(3)}, position ${step.toFixed(3)} m, camera ${cam.toFixed(3)} m)`);
