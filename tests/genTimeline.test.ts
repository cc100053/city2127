import assert from './assert.ts';
import { GEN_ACTION, GEN_BEAT, GEN_MOVE, GEN_RISE, GEN_SHOTS, GEN_T, HIPS_KNEEL, HIPS_STAND, TURN_TOWER, genBeat, genCamera, genPath, genPose, kidPose, pinwheelAngle } from '../src/genTimeline.ts';

// 源's action (src/genTimeline.ts): continuous joints, the story beats in order, and the end pose the camera rises from.
const flat = (p: ReturnType<typeof genPose>) => [p.walk, p.turn, p.hips, p.upperLegL, p.lowerLegL, p.upperLegR, p.lowerLegR, ...p.torso, ...p.head, ...p.upperArmR, ...p.lowerArmR, ...p.upperArmL, ...p.lowerArmL, p.dust * 50, p.flask * 50, p.cloth * 50, p.pull * 50, p.drone.come * 50, p.drone.go * 50];
const dt = 1 / 120;
let worst = 0;
for (const night of [false, true]) for (let t = dt; t <= GEN_ACTION; t += dt) {
  const a = flat(genPose(t - dt, night)), b = flat(genPose(t, night));
  // metres scaled to "degrees"; flask and towel hand-offs, the towel's pull and the drone (0..1) scaled by 50: nothing jumps
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(b[i] - a[i]) / (i === 2 || i === 0 ? 100 : 1));
}
assert.ok(worst < 4.5, `no joint (or prop hand-off) jumps more than 4.5 units in 1/120 s, day and night (worst ${worst.toFixed(2)})`);

const at = genPose;
assert.ok(at(0).walk < -1.5 && at(0).hips === HIPS_STAND && at(0).mouth === 'neutral', 'he starts walking in, standing, neutral');
assert.ok(Math.abs(at(GEN_T.arrive).walk) < 1e-9, 'arrives on the kneel spot');
const knelt = at(3);
assert.ok(Math.abs(knelt.hips - HIPS_KNEEL) < 1e-6 && knelt.lowerLegR > 100 && knelt.upperLegL < -100, 'kneels on the right knee, left foot forward');
assert.ok(knelt.flask === 1 && knelt.cloth === 1, 'flask set down, towel in the right hand, held to the intake');
assert.ok(at(1.2).flask === 0 && at(1.45).flask > 0 && at(1.45).flask < 1, 'the flask travels down with the reach, no jump');
assert.ok(at(1.6).cloth === 0 && at(1.7).cloth > 0 && at(1.7).cloth < 1, 'the towel passes between the meeting hands');
assert.ok(at(1.7).hips < HIPS_KNEEL && at(1.1).hips > HIPS_STAND, 'the kneel has a small rise before and passes the pose before settling');
assert.ok(knelt.upperArmR[2] < -60, 'the right arm reaches sideways to the louvre');
assert.ok(at(GEN_T.clear[0]).dust > .99 && at(GEN_T.clear[1]).dust < .01, 'the bay goes from dusty to clean while the drone hovers');
assert.ok(at(GEN_T.drone[1]).drone.come === 1 && at(GEN_T.clear[0]).drone.go === 0 && at(GEN_T.clear[1]).drone.go === 0, 'the drone is at the bay for the whole clearing (he never cleans it)');
assert.ok(at(3).pull > .3 && at(3).pull < .4 && at(4.2).pull > .99 && at(6).pull < 1e-6, 'the intake draws the towel a little, flat once clean, released as he stands');
assert.ok(Math.abs(at(3).upperArmR[0] - at(3.1).upperArmR[0]) < 4, 'the towel arm holds still (a tremor), no wiping strokes');
for (let t = 0; t < GEN_ACTION; t += .05) assert.ok(at(t + .05).dust <= at(t).dust + 1e-9, 'dust only ever clears');
assert.ok(at(4.6).mouth === 'smile' && at(4.6).head[1] > 40, 'he glances left at the pinwheel with a small smile');
assert.ok(at(4.05).head[1] > at(4.6).head[1], 'the glance overshoots and settles');
const night = (t: number) => genPose(t, true);
assert.ok(night(4).head[1] < -30 && night(4.35).head[1] > night(4).head[1] && night(4.7).head[1] < -30, 'night: the headlamp sweeps the cleaned bay twice (head to his right)');
assert.ok(night(5.02).head[0] > 5 && night(4.6).mouth === 'neutral' && night(5.2).mouth === 'smile', 'night: a small nod and a brief smile, no glance at the empty path');
const end = at(GEN_ACTION);
assert.ok(end.hips === HIPS_STAND && Math.abs(end.upperLegL) < 1e-6 && end.head[0] < -35 && end.mouth === 'wistful' && end.turn === TURN_TOWER, 'end pose: standing, turned to the tower, looking up, wistful');
assert.ok(at(7).mouth === 'wistful' && at(7.55).head[0] < -40, 'the look-up is held, wistful, before the camera rises');
assert.deepEqual(flat(at(GEN_ACTION + 3)), flat(end), 'the end pose holds after the action');

// pinwheel: still until the bay is clean, then spins up and keeps spinning; the child cheers once it turns
assert.equal(pinwheelAngle(GEN_T.spin - .5), 0, 'pinwheel still before the intake pulls');
for (let t = GEN_T.spin; t < GEN_ACTION; t += .05) assert.ok(pinwheelAngle(t + .05) >= pinwheelAngle(t), 'pinwheel never turns back');
assert.ok(pinwheelAngle(GEN_T.spin + 2) - pinwheelAngle(GEN_T.spin + 1.9) > 1, 'spinning fast after the ramp');
assert.ok(kidPose(5).bounce >= 0 && kidPose(2).bounce === 0, 'the child bounces only once it spins');

// camera beat: blend in, the action at s045, the move behind his shoulder for the look-up, the rise to the plume, back to the headline shot
assert.equal(genBeat(0).blend, 0); assert.equal(genBeat(GEN_MOVE).blend, 1); assert.ok(genBeat(GEN_BEAT).done && genBeat(GEN_BEAT).blend === 0);
const cam = (u: number) => genCamera(u);
assert.equal(cam(GEN_MOVE + 3).shot, 's045');
assert.deepEqual(cam(GEN_MOVE + 7.5).position, [...GEN_SHOTS.lookup.position], 'the look-up shot holds from 7 s of action');
assert.deepEqual(cam(GEN_MOVE + GEN_ACTION).position.map(v => +v.toFixed(6)), [...GEN_SHOTS.lookup.position], 'the rise starts from the look-up shot');
assert.deepEqual(cam(GEN_MOVE + GEN_ACTION + GEN_RISE).position.map(v => +v.toFixed(6)), [...GEN_SHOTS.e25h.position], 'and ends at e25h');
assert.ok(GEN_BEAT - GEN_ACTION - GEN_MOVE >= GEN_RISE + 1, 'a hold at the plume before going back');
let step = 0, rising = true;
for (let u = .01; u <= GEN_BEAT; u += .01) {
  const a = cam(u - .01).position, b = cam(u).position;
  step = Math.max(step, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
}
for (let w = .005; w <= 1 / 3; w += .005) if (genPath(w).position[1] < genPath(w - .005).position[1] - 1e-9) rising = false;
assert.ok(step < .15, `camera continuous: no cut (a cut moves metres in a frame), max ${step.toFixed(3)} m per 10 ms`);
assert.ok(rising, 'the camera rises first (look-up -> a1), clear of the tree canopy');
console.log(`genTimeline: PASS (worst joint step ${worst.toFixed(2)} deg, camera step ${step.toFixed(3)} m per 10 ms)`);
