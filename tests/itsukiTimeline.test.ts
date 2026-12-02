import assert from './assert.ts';
import {
  ITSUKI_COOL_AT, ITSUKI_CUTS, ITSUKI_DAY, ITSUKI_ENTER, ITSUKI_STRIDE, ITSUKI_INSERT, ITSUKI_KIDS, ITSUKI_NIGHT, ITSUKI_STEM_SPOT, ITSUKI_TIP_SPOT,
  itsukiPose,
} from '../src/itsukiTimeline.ts';

const STEP = 100; // samples per second
const CHANNELS = ['palm', 'lookUp', 'reachMist', 'halfRaise', 'press', 'panel', 'tiptoe', 'showThermo', 'pat', 'tilt', 'gap', 'crust', 'trickle', 'bob'] as const;

for (const night of [false, true]) {
  const duration = night ? ITSUKI_NIGHT : ITSUKI_DAY;
  // Continuity: every channel and her position move smoothly; only the stem → tip cut may move her (she walks out off screen).
  let prev = itsukiPose(0, night);
  for (let i = 1; i <= duration * STEP; i++) {
    const t = i / STEP, pose = itsukiPose(t, night);
    for (const key of CHANNELS) assert.ok(Math.abs(pose[key] - prev[key]) < .2, `${night ? 'night' : 'day'} ${key} jumps at ${t} s`);
    const cut = !night && Math.abs(t - ITSUKI_CUTS[0]) < .5 / STEP;
    if (!cut) assert.ok(Math.hypot(pose.x - prev.x, pose.z - prev.z) < .05, `${night ? 'night' : 'day'} position jumps at ${t} s`);
    pose.kids.forEach((kid, k) => assert.ok(Math.abs(kid.u - prev.kids[k].u) < .02, `kid ${k} jumps at ${t} s`));
    prev = pose;
  }
  // Past the end the pose holds.
  assert.deepEqual(itsukiPose(duration + 5, night), itsukiPose(duration, night));
  assert.ok(itsukiPose(duration, night).done && !itsukiPose(duration - .01, night).done);
}

// Day: shots in order (stem → tip → tip close, the thermometer insert inside the close shot).
const shotAt = (t: number) => itsukiPose(t).shot;
assert.equal(shotAt(0), 'stem');
assert.equal(shotAt(ITSUKI_CUTS[0] - .01), 'stem');
assert.equal(shotAt(ITSUKI_CUTS[0]), 'tip');
assert.equal(shotAt(ITSUKI_CUTS[1]), 'tipClose');
assert.equal(shotAt(ITSUKI_INSERT[0] + .1), 'insert');
assert.equal(shotAt(ITSUKI_INSERT[1]), 'tipClose');
assert.ok(ITSUKI_INSERT[0] < ITSUKI_COOL_AT && ITSUKI_COOL_AT < ITSUKI_INSERT[1], 'the reading drops on screen in the insert');

// K1 at the stem: on the soil, palm on the stem and eyes up by 2 s; then she enters the tip camera at its left and walks under the tip.
const k1 = itsukiPose(2.5);
assert.ok(k1.atStem && k1.x === ITSUKI_STEM_SPOT[0] && k1.palm > .99 && k1.lookUp > .8 && k1.reachMist > .5);
assert.ok(Math.abs(itsukiPose(ITSUKI_CUTS[0]).x - ITSUKI_ENTER[0]) < 1e-9);
const k2 = itsukiPose(11.6);
assert.ok(Math.abs(k2.x - ITSUKI_TIP_SPOT[0]) < 1e-9 && Math.abs(k2.z - ITSUKI_TIP_SPOT[1]) < 1e-9 && k2.moving === 0);
// K2: the tip is dry and salted, she looks up with a hand half raised.
assert.ok(k2.gap === 1 && k2.crust === 1 && k2.halfRaise > .9 && k2.lookUp > .7 && k2.trickle === 0);
// K3: she presses the flush panel on the walk (never brushes the leaf); the water runs to the tip and washes the crust off.
const k3 = itsukiPose(14.5);
assert.ok(k3.press === 1 && k3.panel === 1 && k3.up === 0 && !k3.brushInHand && k3.crust === 1, 'hand on the lit panel, on the walk');
for (let t = 0; t <= ITSUKI_DAY; t += .1) { const p = itsukiPose(t); assert.ok(p.up === 0 && !p.brushInHand, `day: no stool, no brush at ${t.toFixed(1)} s`); }
const washed = itsukiPose(17.4);
assert.ok(washed.press === 0 && washed.crust < .6 && washed.flakes > 0 && washed.trickle === 1, 'hand back; the water washes the crust off');
assert.ok(itsukiPose(18.5).crust === 0 && itsukiPose(18.5).trickle === 1);
// K4 end pose: mist back, brush holstered, thermometer shown at 27 ℃ and smiling, both children arrived.
const end = itsukiPose(ITSUKI_DAY - .7);
assert.ok(end.gap === 0 && end.panel === 0 && end.thermoInHand && end.reading === 27 && end.mouth === 'smile');
assert.equal(itsukiPose(ITSUKI_COOL_AT - .01).reading, 36);
end.kids.forEach((kid, k) => assert.ok(kid.shown && kid.u === 1, `kid ${k} arrived`));
assert.ok(ITSUKI_KIDS.every(k => k.start > 19), 'the children walk in only once the mist is back');
assert.ok(end.caption && !itsukiPose(20).caption);

// Night: the tip-close camera only, no mist and no crust; she walks in, steps up, pats the tip, walks back out the way she came.
for (let t = 0; t <= ITSUKI_NIGHT; t += .25) {
  const p = itsukiPose(t, true);
  assert.ok(p.shot === 'tipClose' && p.gap === 1 && p.crust === 0 && !p.brushInHand && !p.thermoInHand && p.kids.every(k => !k.shown));
}
assert.ok(itsukiPose(3.7, true).pat > .9 && itsukiPose(3.7, true).up === 1, 'she pats the tip from the stool');
const leaving = itsukiPose(ITSUKI_NIGHT, true);
assert.ok(leaving.moving > 0 && leaving.along < .7 && leaving.up === 0, 'the night beat ends while she walks off, no empty tail');
// Feet do not slide: the gait phase advances one cycle per ITSUKI_STRIDE metres walked.
const a = itsukiPose(7.5), b = itsukiPose(8.5);
const walked = Math.hypot(b.x - a.x, b.z - a.z), cycles = walked / ITSUKI_STRIDE;
assert.ok(cycles > .3 && cycles < 2, `${cycles.toFixed(2)} gait cycles over ${walked.toFixed(2)} m`);
console.log('itsukiTimeline: ok');
