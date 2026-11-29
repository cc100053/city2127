import assert from './assert.ts';
import { GEN_ACTION, GEN_BEAT, GEN_SHOTS, GEN_T, HIPS_KNEEL, HIPS_STAND, genBeat, genPath, genPose, kidPose, pinwheelAngle } from '../src/genTimeline.ts';

// 源's action (src/genTimeline.ts): continuous joints, the story beats in order, and the end pose the camera rises from.
const flat = (p: ReturnType<typeof genPose>) => [p.walk, p.turn, p.hips, p.upperLegL, p.lowerLegL, p.upperLegR, p.lowerLegR, ...p.torso, ...p.head, ...p.upperArmR, ...p.lowerArmR, ...p.upperArmL, ...p.lowerArmL, p.lid, p.dust];
const dt = 1 / 120;
let worst = 0;
for (let t = dt; t <= GEN_ACTION; t += dt) {
  const a = flat(genPose(t - dt)), b = flat(genPose(t));
  for (let i = 0; i < a.length; i++) worst = Math.max(worst, Math.abs(b[i] - a[i]) / (i === 2 || i === 0 ? 100 : 1)); // metres scaled to "degrees"
}
assert.ok(worst < 4, `no joint jumps more than 4 deg in 1/120 s (worst ${worst.toFixed(2)})`);

const at = genPose;
assert.ok(at(0).walk < -1.5 && at(0).hips === HIPS_STAND && at(0).mouth === 'neutral', 'he starts walking in, standing, neutral');
assert.ok(Math.abs(at(GEN_T.arrive).walk) < 1e-9, 'arrives on the kneel spot');
const knelt = at(3);
assert.ok(Math.abs(knelt.hips - HIPS_KNEEL) < 1e-6 && knelt.lowerLegR > 100 && knelt.upperLegL < -100, 'kneels on the right knee, left foot forward');
assert.ok(knelt.toolboxDown && knelt.clothRight && knelt.lid <= -99, 'toolbox set down and open, cloth in the right hand while wiping');
assert.ok(knelt.upperArmR[2] < -60, 'the right arm reaches sideways to the louvre');
assert.ok(at(GEN_T.wipe[0]).dust > .99 && at(GEN_T.wipe[1]).dust < .01, 'the bay goes from dusty to clean during the wipe');
for (let t = 0; t < GEN_ACTION; t += .05) assert.ok(at(t + .05).dust <= at(t).dust + 1e-9, 'dust only ever clears');
assert.ok(at(4.6).mouth === 'smile' && at(4.6).head[1] > 40, 'he glances left at the pinwheel with a small smile');
const end = at(GEN_ACTION);
assert.ok(end.hips === HIPS_STAND && Math.abs(end.upperLegL) < 1e-6 && end.head[0] < -35 && end.mouth === 'wistful', 'end pose: standing, looking up, wistful');
assert.deepEqual(flat(at(GEN_ACTION + 3)), flat(end), 'the end pose holds after the action');

// pinwheel: still until the bay is clean, then spins up and keeps spinning; the child cheers once it turns
assert.equal(pinwheelAngle(GEN_T.spin - .5), 0, 'pinwheel still before the intake pulls');
for (let t = GEN_T.spin; t < GEN_ACTION; t += .05) assert.ok(pinwheelAngle(t + .05) >= pinwheelAngle(t), 'pinwheel never turns back');
assert.ok(pinwheelAngle(GEN_T.spin + 2) - pinwheelAngle(GEN_T.spin + 1.9) > 1, 'spinning fast after the ramp');
assert.ok(kidPose(5).bounce >= 0 && kidPose(2).bounce === 0, 'the child bounces only once it spins');

// camera beat: blend in, the action, the rise to the plume, back to the headline shot
assert.equal(genBeat(0).blend, 0); assert.equal(genBeat(1.5).blend, 1); assert.ok(genBeat(GEN_BEAT).done && genBeat(GEN_BEAT).blend === 0);
assert.equal(genBeat(1.5 + 6).path, 0, 'the rise starts 6 s into the action');
assert.equal(genBeat(1.5 + 10).path, 1, 'and reaches the plume pose after 4 s');
assert.deepEqual(genPath(0).position.map(v => +v.toFixed(6)), [...GEN_SHOTS.s045.position], 'path starts at s045');
assert.deepEqual(genPath(1).position.map(v => +v.toFixed(6)), [...GEN_SHOTS.e25h.position], 'path ends at e25h');
let step = 0, rising = true;
for (let w = .005; w <= 1; w += .005) {
  const a = genPath(w - .005).position, b = genPath(w).position;
  step = Math.max(step, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  if (w <= 1 / 3 && b[1] < a[1] - 1e-9) rising = false;
}
assert.ok(step < .15, `camera path continuous (max step ${step.toFixed(3)} m per 0.5 %)`);
assert.ok(rising, 'the camera rises first (s045 -> a1), clear of the tree canopy');
console.log(`genTimeline: PASS (worst joint step ${worst.toFixed(2)} deg, camera step ${step.toFixed(3)} m)`);
