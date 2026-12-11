import assert from './assert.ts';
import { CUES, inScale, noteOf } from '../survey/src/shared/sound.ts';
import { answerCues, crossed, journeyCues, mixAt, rideCues } from '../opening/screenSound.js';
import { cutsOf, LOT, RING } from '../opening/answerBuild.js';

// Every answer is a note of the scale, and a guest's four rise with the pick order (any four sound well together over the BGM).
for (let q = 1; q <= 9; q++) for (const o of ['A', 'B', 'C']) {
  const four = [0, 1, 2, 3].map(i => noteOf(`Q0${q}`, o, i));
  assert.ok(four.every(f => inScale(f)), `Q0${q}${o} in scale`);
  for (let i = 1; i < 4; i++) assert.ok(four[i] > four[i - 1], `Q0${q}${o} rises with the pick order`);
  assert.ok(four[3] / four[0] < 4.1, 'within about two octaves');
}
assert.ok(!inScale(noteOf('Q01', 'A', 0) * 2 ** (1 / 12)), 'a semitone off is out of the scale');

// The answer builds: a cut, the print after the ring, and a cut back only when the next lot does not take over.
const cuts = cutsOf([3, 8.5]), quick = cutsOf([1, 2.5]);
assert.deepEqual(answerCues(cuts, [1, 2]).map(c => c.name), ['cut', 'print', 'cutBack', 'cut', 'print', 'cutBack']);
assert.equal(answerCues(cuts, [1, 2])[1].at, cuts[0] + RING);
assert.deepEqual(answerCues(quick, [1, 2]).map(c => c.name), ['cut', 'print', 'cut', 'print', 'cutBack']);
assert.equal(answerCues(quick, [1, 2]).at(-1).at, quick[1] + LOT);

// Crossing: frame by frame every cue plays once; a jump plays only what was just crossed; going back plays nothing.
const list = [{ at: 1 }, { at: 2 }, { at: 5 }];
let played = 0, prev = 0;
for (let t = 1 / 60; t < 6; t += 1 / 60) { played += crossed(list, prev, t).length; prev = t; }
assert.equal(played, 3);
assert.deepEqual(crossed(list, 0, 5.1).map(c => c.at), [5], 'a stage jump sounds only its own cue');
assert.deepEqual(crossed(list, 0, 4), [], 'a seek past cues stays quiet');
assert.deepEqual(crossed(list, 5, 1.5), [], 'backwards');
assert.deepEqual(crossed(list, null, 2), [], 'first frame');

// The journey: in time order, every cue exists, the glass and the bloom at the window, the four lights land, one card per stop.
const TJ = { arrive: 2, inVenue: 6, exit: 30, cross: 36, hero: 54 };
const stops = [0, 1, 2, 3].map(i => ({ arrive: 60 + i * 10, leave: 66 + i * 10 }));
const plan = { start: 56, stops, back: 96, gate: 99, release: 105, end: 111 };
const ending = { fly: 3, lines: [5.6, 6.5] };
const cues = journeyCues({ TJ, plan, ending, heroS: 3.6, landing: i => 16 + .4 * i, notes: [300, 400, 500, 600] });
assert.ok(cues.every((c, i) => !i || c.at >= cues[i - 1].at), 'sorted');
assert.ok(cues.every(c => c.name in CUES), 'known cues');
assert.equal(cues.filter(c => c.name === 'land').length, 4);
assert.equal(cues.filter(c => c.name === 'card').length, 4);
assert.equal(cues.find(c => c.name === 'wave').at, TJ.cross + .15);
assert.equal(cues.find(c => c.name === 'rewind').at, plan.release);
assert.ok(cues.filter(c => c.name === 'line').every(c => c.at > plan.release), 'the captions follow the grab');
assert.equal(journeyCues({ TJ, plan: null, ending, heroS: 3.6, landing: () => 16, notes: [] }).some(c => c.name === 'card'), false, 'no plan, no tour');

// The beds: 2027 outside, the venue inside (2027 on a lot shot), 2127 from the window until the grab's wave has passed.
const at = (t, stage = 'journey', onLot = false) => mixAt({ stage, t, TJ, plan, ending, onLot }).era;
assert.equal(at(0, 'city'), 2027);
assert.equal(at(10, 'venue'), 'room');
assert.equal(at(10, 'venue', true), 2027);
assert.equal(at(TJ.cross + .1), 2127);
assert.equal(at(plan.release + .5), 2127);
assert.equal(at(plan.release + 2), 2027);
assert.equal(at(10, 'fly-back'), 2027);
// The ride: wind and train follow curves over the whole ride; the dive on the train and the airship's crossing pass by.
const ride = rideCues();
assert.deepEqual(ride.filter(c => c.name === 'passBy').length, 2);
assert.ok(ride.find(c => c.name === 'rideWind').o.curve.some(v => v > .9), 'the fast stretch');
assert.ok(ride.find(c => c.name === 'rideTrain').o.curve.some(v => v > .8), 'close over the train');
assert.ok(cues.filter(c => c.name === 'passBy').every(c => c.at > TJ.cross && c.at < TJ.hero), 'during the ride');
console.log('sound: ok');
