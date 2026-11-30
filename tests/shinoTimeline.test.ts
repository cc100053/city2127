// 志乃 (Q05-C resident) beat: fixed length, continuous joints and camera, the story's key states in order.
import assert from './assert.ts';
import { SHINO_BEAT, SHINO_BEATS, SHINO_CAPTION, SHINO_CAPTION_FROM, SHINO_DURATION, SHINO_EARLY, SHINO_MOVE, SHINO_RISE, SHINO_SPOT, shinoBeatCamera, shinoCamera, shinoPose } from '../src/shinoTimeline.ts';
import { shotTimeline, FLY_OUT } from '../src/resultTimeline.ts';
import { SHOTS } from '../src/headlineCamera.ts';

assert.equal(SHINO_DURATION, 7.2, 'action length is fixed at 7.2 s');
const hero = shotTimeline().changeEnd - SHINO_EARLY + SHINO_BEAT + FLY_OUT;
assert.ok(hero < 17.2, `hero returns ${hero.toFixed(2)} s after a result`);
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
assert.ok(at(SHINO_BEATS.palmSnow[1]).palmSnow > .9, 'a pinch of snow in her palm');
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
// Move-in from the q05:cloud close-up: starts there, no step bigger than the action camera's, lands on the bench framing.
const from = { position: SHOTS['q05:cloud'].position, target: SHOTS['q05:cloud'].target, fov: 50 };
const d3 = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
assert.ok(d3(shinoBeatCamera(0, from).position, from.position) < 1e-9, 'move starts at the close-up');
let move = 0, low = Infinity, rise = 0;
for (let u = 0; u < SHINO_BEAT; u += .01) {
  const a = shinoBeatCamera(u, from), b = shinoBeatCamera(u + .01, from);
  if (u > .2 && u < SHINO_MOVE - .01) move = Math.max(move, d3(a.position, b.position) / d3(from.position, shinoCamera(0).position));
  if (u >= SHINO_MOVE && u < SHINO_BEAT - SHINO_RISE) cam = Math.max(cam, d3(a.position, b.position), d3(a.target, b.target));
  if (u >= SHINO_BEAT - SHINO_RISE) rise = Math.max(rise, d3(a.position, b.position));
  if (u < SHINO_MOVE * .8) low = Math.min(low, a.position[1]);
}
assert.ok(move < .02, `move-in smooth (worst ${(move * 100).toFixed(2)} % of the flight per 10 ms)`);
assert.ok(low > 2.5, `move-in stays above the planting until the last stretch (lowest ${low.toFixed(2)} m)`);
// Clearances against the fountain (axis −210, −135): never inside the snow column (r 9.5 m, flakes from the cloud base down) below the
// cloud, and above the surround's trees (r 24–34 m) whenever over them; the ending crane rises clear too.
let column = Infinity, overTrees = Infinity;
for (let u = 0; u <= SHINO_BEAT; u += .005) {
  const p = shinoBeatCamera(u, from).position, r = Math.hypot(p[0] + 210, p[2] + 135);
  if (p[1] < 21) column = Math.min(column, r);
  if (r > 24 && r < 34) overTrees = Math.min(overTrees, p[1]);
}
assert.ok(column > 10, `camera stays outside the snow column (closest ${column.toFixed(2)} m)`);
assert.ok(overTrees > 10, `camera clears the surround's trees (lowest over them ${overTrees.toFixed(2)} m)`);
const exit = shinoBeatCamera(SHINO_BEAT, from).position;
assert.ok(exit[1] >= 8, 'the fly-out starts above the planting');
assert.ok(d3(shinoBeatCamera(SHINO_MOVE - 1e-6, from).position, shinoBeatCamera(SHINO_MOVE, from).position) < 1e-3, 'continuous hand-off');
assert.ok(cam < .03, 'no cut after the move');
assert.ok(rise > 0 && rise < .15, `the ending crane is smooth (worst ${rise.toFixed(3)} m per 10 ms)`);
console.log(`shinoTimeline: PASS (hero ${hero.toFixed(2)} s, column ${column.toFixed(1)} m, trees ${overTrees.toFixed(1)} m, move ${(move * 100).toFixed(2)} %/10 ms, worst joint step ${worst.toFixed(3)}, position ${step.toFixed(3)} m, camera ${cam.toFixed(3)} m)`);
