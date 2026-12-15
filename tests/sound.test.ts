import assert from './assert.ts';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import type { stopInstruments } from '../survey/src/shared/sound.ts';
import { facilityFile, play, setSample, BGM_FILES, quayOffset, scoreTrack, buildGraph, scoreCutoff, BGM_GRID, bgmFold, bgmOffset, CUES, inScale, noteOf } from '../survey/src/shared/sound.ts';
import { cameraV2 } from '../opening/cameraV2.js';
import { trainMotion, answerCues, crossed, GLASS_LEAD, journeyCues, LOT_KIND, mixAt, onScreen, PILLAR_UP, REVEAL_RIDE, rideCues, STOP_DUCK, STOP_SOUNDS, STOP_SOUNDS_2, waveCover } from '../opening/screenSound.js';
import { TOUR_ORDER } from '../survey/src/shared/timeJump.ts';
import { reconfigState } from '../src/swEventHalls.ts';
import { tourScores } from '../survey/src/shared/tourScores.ts';
import { BEAT_AT } from '../src/tourBeat.ts';
import { airshipAt, ridePose, TRAIN_SHOWN } from '../src/timeJumpRide.ts';
import { ARRIVAL_CROSS } from '../opening/holoCamera.js';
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

assert.deepEqual(answerCues([1, 1.2], [440, 660]).filter(c => c.name === 'print').map(c => c.o.note), [660]);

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
const cues = journeyCues({ TJ, plan, ending, cardS: 1, landing: i => 16 + .4 * i, notes: [300, 400, 500, 600] });
assert.ok(cues.every((c, i) => !i || c.at >= cues[i - 1].at), 'sorted');
assert.ok(cues.every(c => c.name in CUES || c.name === 'bgmSync' || c.name === 'duck'), 'known cues');
assert.equal(cues.filter(c => c.name === 'land').length, 4);
assert.equal(cues.filter(c => c.name === 'tourCard').length, 4);
assert.equal(cues.find(c => c.name === 'wave').at, TJ.cross + .15);
// On the picture (rex 2026-12-11, round 2): the window frame, the reveal (and the BGM's downbeat on it), each pillar as it reads risen.
assert.equal(cues.find(c => c.name === 'glass').at, TJ.cross - GLASS_LEAD);
assert.equal(cues.find(c => c.name === 'reveal').at, TJ.cross + REVEAL_RIDE);
const sync = cues.find(c => c.name === 'bgmSync'), grid = BGM_GRID[1]!;
assert.equal(sync.at + sync.o.lead, TJ.cross + REVEAL_RIDE, 'the BGM is re-anchored on the reveal');
const loopLen = grid.beat * (grid.loop[1] - grid.loop[0]), dropAt = grid.phase + grid.beat * grid.drop;
for (const lead of [3, 19.3, 45]) {
  const off = bgmOffset(1, lead);
  assert.ok(off >= grid.phase + grid.beat * grid.loop[0] - 1e-9 && off < grid.phase + grid.beat * grid.loop[1], 'inside the loop');
  assert.ok(Math.abs(((off + lead - dropAt) % loopLen + loopLen) % loopLen) < 1e-6 || Math.abs(((off + lead - dropAt) % loopLen) - loopLen) < 1e-6, `the drop ${lead} s on`);
}
assert.deepEqual(cues.filter(c => c.name === 'land').map(c => c.at), [0, 1, 2, 3].map(i => TJ.cross + 16 + .4 * i + PILLAR_UP));
assert.deepEqual(journeyCues({ TJ, plan, ending, cardS: 1, landing: () => 16, notes: [1, 2, 3, 4], landPan: i => i / 10 }).filter(c => c.name === 'land').map(c => c.o.pan), [0, .1, .2, .3]);
for (const q of ['01', '02', '03', '04', '05', '06', '07', '08', '09']) for (const o of 'ABC') assert.ok(`Q${q}${o}` in LOT_KIND, `Q${q}${o} has a lot bed`);
assert.equal(cues.find(c => c.name === 'rewind').at, plan.release);
assert.ok(cues.filter(c => c.name === 'line').every(c => c.at > plan.release), 'the captions follow the grab');
assert.equal(journeyCues({ TJ, plan: null, ending, cardS: 1, landing: () => 16, notes: [] }).some(c => c.name === 'tourCard'), false, 'no plan, no tour');

// The beds, on the picture: 2027 outside; the venue from the fly-in's glass; a lot's own bed on its shot; 2027 from the send's glass;
// 2127 while the wave covers the camera.
const at = (t, stage = 'journey', o = {}) => mixAt({ stage, t, TJ, onLot: false, lot: undefined, in2127: false, ...o }).era;
assert.equal(at(0, 'city'), 2027);
assert.equal(at(TJ.arrive + ARRIVAL_CROSS - GLASS_LEAD - .05, 'fly-in'), 2027);
assert.equal(at(TJ.arrive + ARRIVAL_CROSS - GLASS_LEAD + .05, 'fly-in'), 'room');
assert.equal(at(10, 'venue'), 'room');
assert.equal(at(10, 'venue', { onLot: true, lot: 'Q01A' }), 'sea');
assert.equal(at(10, 'venue', { onLot: true, lot: 'Q07C' }), 2027);
assert.equal(at(10, 'venue', { onLot: true, lot: 'Q05B' }), 'park');
assert.equal(at(TJ.cross - GLASS_LEAD + .05), 2027);
assert.equal(at(TJ.cross + 2, 'journey', { in2127: true }), 2127);
assert.equal(at(plan.release + 2), 2027);
assert.equal(at(10, 'fly-back'), 2027);
const cover = waveCover();
assert.ok(cover > .8 && cover < 2.4, `the wave overtakes the ride's camera on the dive (${cover.toFixed(2)} s)`);
// The ride: wind and train follow curves over the whole ride; the dive on the train and the airship's crossing pass by.
const ride = rideCues();
assert.deepEqual(ride.filter(c => c.name === 'passBy').length, 3);
// The city flown past (opening/ridePasses.js): the close pass into the ring, the ring itself, nothing near the reveal's empty sky.
const ring = ride.find(c => c.name === 'tunnel');
assert.ok(ring && ring.at > 7.5 && ring.at < 8.5 && ring.o.dur > .8, 'the ring tube');
assert.ok(ride.some(c => c.name === 'passBy' && !c.o.step && Math.abs(c.at + .8 - 7.1) < .5), 'the pass into the ring');
const near = ride.find(c => c.name === 'rideNear').o.curve;
assert.ok(near.slice(Math.round(12.5 / .25)).every(v => v < .05), 'nothing rushes past in the open sky after the reveal');
const air = ride.find(c => c.name === 'rideWind').o.curve;
assert.ok(air.some(v => v > .9), 'the fast stretch');
assert.ok(air[Math.round(REVEAL_RIDE / .25)] < .3, 'the air hushes for the reveal');
const ship = ride.find(c => c.name === 'passBy' && c.o.step === 1), shipAt = ship.at + .8, s = onScreen(ridePose(shipAt), airshipAt(shipAt));
assert.ok(Math.abs(s.x) < 1 && Math.abs(s.y) < 1, 'the airship peaks while it is in the frame');
assert.ok(ride.find(c => c.name === 'rideTrain').o.curve.slice(Math.round(5.2 / .25)).every(v => v === 0), 'no train once it is no longer drawn');
assert.ok(ride.find(c => c.name === 'rideTrain').o.curve.some(v => v > .8), 'close over the train');
assert.ok(cues.filter(c => c.name === 'passBy').every(c => c.at > TJ.cross && c.at < TJ.hero), 'during the ride');
// The tour's mechanisms land on their stops' beats and stop at the leg out.
const tour = journeyCues({ TJ, plan, ending, cardS: 1, landing: () => 16, notes: [1, 2, 3, 4], ids: ['Q07C', 'Q09A', 'Q05B', 'Q01A'] });
const stopAt = (name, i) => tour.filter(c => c.name === name && c.at >= plan.stops[i].arrive && c.at < plan.stops[i].leave).map(c => +(c.at - plan.stops[i].arrive).toFixed(2));
assert.deepEqual(stopAt('festivalFold', 1), [0]);
assert.deepEqual(stopAt('festivalSteps', 1), [1.5]);
assert.deepEqual(stopAt('slabRig', 0), [0]);
assert.deepEqual(stopAt('cafeLane', 0), [4]);
assert.ok(Object.keys(STOP_SOUNDS).every(k => /^Q0\d[ABC]$/.test(k)));
// Test action marks inside each score too. The ringing tail can outlast the impact.
{
  const strikes: number[] = [];
  const instruments: ReturnType<typeof stopInstruments> = {
    glide() {}, air() {}, grain() {}, field() {}, strike(t) { strikes.push(t); },
    key: 260, piece: 0, side: 1, offsets: [],
  };
  tourScores.festivalFold(instruments);
  assert.ok(strikes.includes(1.45) && strikes.includes(2.25));
  strikes.length = 0;
  tourScores.slabRig(instruments);
  assert.deepEqual(strikes, [3.4, 3.4]);
  strikes.length = 0;
  tourScores.seaRail(instruments);
  assert.equal(strikes[0], .84, 'bow wave before the first car emerges');
  assert.equal(strikes.length, 11, 'five wheel pairs behind the bow wave');
  assert.ok(strikes.every(t => t < 4), 'wheel joints end before the promenade cut');
}
// A stay the guest holds open (the hologram, up to DWELL_CAP_S) keeps its beds to the end.
{
  const held = { ...plan, stops: plan.stops.map((st, i) => i === 1 ? { ...st, leave: st.arrive + 18 } : st) };
  const long = journeyCues({ TJ, plan: held, ending, cardS: 1, landing: () => 16, notes: [1, 2, 3, 4], ids: ['Q07C', 'Q09A', 'Q05B', 'Q01A'] });
  const crowd = long.filter(c => c.name === 'festivalSteps' && c.at >= held.stops[1].arrive && c.at < held.stops[1].leave);
  assert.ok(crowd.at(-1).at + crowd.at(-1).o.dur >= held.stops[1].leave, 'the audience is heard to the end of a held stay');
  assert.ok(crowd.slice(1).every((c, k) => c.at < crowd[k].at + crowd[k].o.dur), 'the pieces overlap');
}
// A clip from mid-journey joins the looping BGM where the journey has it (renderLog's start): before the loop's end as is, past it
// folded into the loop, the way the source node plays it.
{
  const g = BGM_GRID[1]!, [a, b] = g.loop.map(k => g.phase + g.beat * k), buf = { duration: b + 10 };
  assert.equal(bgmFold(buf, 1, a + 1), a + 1);
  assert.ok(Math.abs(bgmFold(buf, 1, b + 2) - (a + 2)) < 1e-9, 'past the loop end: back into the loop');
  assert.ok(Math.abs(bgmFold(buf, 1, b + 3 * (b - a) + .5) - (a + .5)) < 1e-9, 'several loops later');
  assert.equal(bgmFold({ duration: 30 }, 0, 70), 10, 'a track without a grid loops the whole file');
}
// Round 2 (2026-12-12, docs/SOUND_SPOTTING.md): every one of the 27 has its own sound, each a cue the engine has; round one (the
// console's 音の版 1) is the 2026-12-11 sound exactly: its stops, no tour duck.
{
  assert.deepEqual(Object.keys(STOP_SOUNDS_2).sort(), [...TOUR_ORDER].sort(), 'all 27 stops sound');
  for (const [id, list] of Object.entries(STOP_SOUNDS_2)) for (const [, name] of list) assert.ok(name in CUES, `${id}: ${name} is a cue`);
  const voices = Object.values(STOP_SOUNDS_2).flat().map(([, name]) => name);
  assert.deepEqual(voices.sort(), Object.keys(tourScores).sort(), 'every score belongs to exactly one stop');
  assert.ok(voices.every(name => !Object.values(STOP_SOUNDS).flat().some(([, old]) => old === name)));
  assert.equal(STOP_SOUNDS_2.Q01C[0][1], 'seaRail');
  const ids = ['Q02A', 'Q04B', 'Q06C', 'Q08A'], args = { TJ, plan, ending, cardS: 1, landing: () => 16, notes: [1, 2, 3, 4], ids };
  const take = cameraV2('A-fast'), train = trainMotion(take);
  const exhibition = { ...args, TJ: { ...TJ, elapsed: take.elapsed, train } };
  const trainOf = (round: number) => journeyCues({ ...exhibition, round }).find(c => c.name === 'rideTrain').o;
  assert.deepEqual(trainOf(1), ride.find(c => c.name === 'rideTrain').o);
  assert.deepEqual(trainOf(2), train);
  const passes = journeyCues(exhibition).filter(c => c.name === 'passBy');
  assert.ok(passes.length === 1 && passes[0].o.step === 1, 'replace just the old dive, keep the airship');
  // A-fast holds about 16–18 m to the train from ride seconds 4 to 5.25.
  assert.ok(train.curve.slice(16, 22).every(v => v === 1), 'steady pressure while travelling alongside');
  assert.ok(train.curve.slice(1, 17).every((v, i) => v >= train.curve[i]), 'one approach');
  assert.ok(train.curve.slice(22).every((v, i) => v <= train.curve[i + 21]), 'one departure');
  assert.ok(train.curve[20] > .8 && train.curve[24] > .2, 'still alongside at 5 s, receding at 6 s');
  assert.equal(train.curve.at(-1), 0);
  assert.ok(Math.abs((train.curve.length - 1) * .25 - take.elapsed(TRAIN_SHOWN)) < .25);
  assert.ok(train.pans[16] > 0 && Math.abs(train.pans[24]) < .1);
  assert.ok(train.rates[14] > 1 && train.rates[24] < 1);
  const one = journeyCues({ ...args, round: 1 }), two = journeyCues(args);
  assert.ok(!one.some(c => c.name === 'duck') && one.every(c => !voices.includes(c.name)), 'round one has neither');
  // Each stop: the BGM steps back STOP_DUCK.from s after the arrival and comes back 1 s before the leave.
  const ducks = two.filter(c => c.name === 'duck');
  assert.deepEqual(ducks.map(c => +c.at.toFixed(2)), plan.stops.flatMap(st => [+(st.arrive + STOP_DUCK.from).toFixed(2), +(st.leave - 1).toFixed(2)]));
  assert.ok(ducks.every((c, i) => i % 2 ? c.o.depth === 1 : c.o.depth === STOP_DUCK.depth));
  assert.equal(one.filter(c => c.name === 'card').length, 4);
  assert.ok(!one.find(c => c.name === 'gate').o);
  const strip = l => l.filter(c => !['duck', 'gate', 'card', 'tourCard', 'facility'].includes(c.name) && !Object.values(STOP_SOUNDS_2).flat().some(([, n]) => n === c.name)).map(c => c.name === 'rideShip' ? { ...c, o: { ...c.o, cuts: undefined } } : c);
  assert.ok(JSON.stringify(strip(two)) === JSON.stringify(strip(one)), 'the remaining cues match apart from the airship distance filter');
  const cuts = two.find(c => c.name === 'rideShip').o.cuts;
  assert.ok(!one.find(c => c.name === 'rideShip').o.cuts && cuts.every(f => f >= 220 && f <= 1100) && Math.max(...cuts) > 900, 'the airship is duller far off');
  // Every stop's bed lasts the whole stay, a held one too.
  for (const [i, id] of ids.entries()) {
    const own = two.filter(c => c.at >= plan.stops[i].arrive && c.at < plan.stops[i].leave && STOP_SOUNDS_2[id].some(([, n]) => n === c.name));
    assert.ok(own.length && Math.max(...own.map(c => c.at + (c.o.dur ?? 0))) >= plan.stops[i].leave, `${id} heard to the leave`);
  }
}
// The score opens with the wave. Tour sends fade together on an early departure, even if the
// planned music release one second before departure was skipped.
{
  assert.ok(scoreCutoff('room') < scoreCutoff(2027) && scoreCutoff(2027) < scoreCutoff(2127));
  assert.deepEqual(cues.find(c => c.name === 'gate').o.notes, [300, 400, 500, 600]);
  const ids = ['Q07C', 'Q09A', 'Q05B', 'Q01A'];
  const mix = journeyCues({ TJ, plan, ending, cardS: 1, landing: () => 16, notes: [300, 400, 500, 600], ids });
  for (const [i, st] of stops.entries()) {
    const local = mix.filter(c => c.o?.stopIndex === i);
    assert.ok(local.length && local.every(c => c.at >= st.arrive && c.at < st.leave));
  }
  const targets: number[][] = [];
  const param = () => ({ cancelScheduledValues() {}, setTargetAtTime(...args: number[]) { targets.push(args); } });
  const node = () => ({ connect() {}, gain: param(), frequency: {}, Q: {}, threshold: {}, knee: {}, ratio: {}, attack: {}, release: {} });
  const graph = buildGraph({ sampleRate: 100, createGain: node, createDynamicsCompressor: node, createConvolver: node,
    createBiquadFilter: node, createBuffer: () => ({ getChannelData: () => new Float32Array(170) }) } as unknown as BaseAudioContext);
  const bus = graph.siteBus(0, 60);
  assert.ok(graph.siteBus(0, 64) === bus);
  graph.leave(66);
  graph.leave(66.01);
  assert.deepEqual(targets.map(([value, time]) => [value, time]), [[0, 66], [0, 66], [1, 66]]);
  assert.ok(graph.siteBus(1, 70) !== bus);
  const print = graph.cueBus('print', 71), flight = graph.cueBus('fly', 72);
  targets.length = 0;
  graph.cueBus('cut', 73);
  assert.deepEqual(targets.map(([value, time]) => [value, time]), [[0, 73], [0, 73]]);
  assert.ok(graph.cueBus('print', 74) !== print);
  graph.interrupt(75);
  assert.ok(graph.cueBus('flyBack', 75) !== flight);
  assert.deepEqual(targets.slice(2).map(([value, time]) => [value, time]), [[0, 75], [0, 75], [1, 75], [0, 75], [0, 75]]);
}
// A loaded stereo stem owns the whole stop. Fallback notes must never double it.
{
  const stems = TOUR_ORDER.map(id => readFileSync(new URL('../asset/sound/' + facilityFile(id), import.meta.url)));
  assert.equal(new Set(stems.map(bytes => createHash('sha256').update(bytes).digest('hex'))).size, 27);
  assert.equal(facilityFile('../other'), undefined);
  const starts: number[][] = [];
  const ac = { createBufferSource: () => ({ connect() {}, start(...args: number[]) { starts.push(args); } }) } as unknown as BaseAudioContext;
  const out = { dry: {} as AudioNode, verb: {} as AudioNode, recorded: false };
  play(ac, out, 'facility', 0, { facility: 'Q01C' });
  assert.equal(out.recorded, false);
  setSample(ac, 'Q01C', {} as AudioBuffer);
  play(ac, out, 'facility', 2, { facility: 'Q01C', from: 3 });
  play(ac, out, 'seaRail', 2);
  play(ac, out, 'facility', 2.1, { facility: 'Q01C' });
  assert.deepEqual(starts, [[2, 3]]);
}
// Early departure, extended stays and the delayed gate prompt.
for (const stay of [6, 20]) {
  const stop = { arrive: 60, leave: 60 + stay };
  const gate = stop.leave + 3, release = gate + (stay === 6 ? 4 : 7);
  for (const id of Object.keys(STOP_SOUNDS_2)) {
    const sequence = journeyCues({ TJ, plan: { ...plan, stops: [stop], back: stop.leave, gate, release },
      ending, cardS: 1, landing: () => 16, notes: [440], ids: [id] });
    const local = sequence.filter(c => c.o?.stopIndex === 0);
    assert.ok(local.length && local.every(c => c.at >= stop.arrive && c.at < stop.leave), id);
    assert.deepEqual(local.filter(c => c.name === 'facility').map(c => [c.at, c.o.facility, c.o.dur]), [[stop.arrive, id, stay]]);
    assert.equal(local[0].name, 'facility', 'the recording takes the bus before any fallback');
    if (id === 'Q09B') {
      const tiers = local.find(c => c.name === 'seatingRows');
      assert.equal(tiers.o.dur, 8);
      assert.equal(tiers.o.offsets.length, reconfigState(0).panel.length);
      for (const [i, offset] of tiers.o.offsets.entries()) {
        const t = BEAT_AT.Q09B + tiers.at - stop.arrive + offset;
        assert.ok(reconfigState(t - .01).panel[i][2] < 1 && reconfigState(t + .01).panel[i][2] === 1);
      }
    }
    assert.deepEqual(sequence.filter(c => c.name === 'ping' && c.at >= gate).map(c => c.at), stay === 6 ? [] : [gate + 4]);
    assert.deepEqual(sequence.filter(c => c.name === 'rewind').map(c => c.at), [release]);
  }
}
// Tidal has two independent loops. A long wait must never play the reveal.
{
  const tidal = scoreTrack(1);
  assert.equal(BGM_FILES[tidal], 'bgm-tidal.mp3');
  assert.equal(BGM_FILES[scoreTrack(1, true)], 'bgm-reveal.mp3');
  for (const slot of [0, 2, 3]) assert.equal(scoreTrack(slot), slot);
  for (const wait of [0, 1, 40, 119, 7200]) {
    assert.ok(quayOffset(wait) >= 1 && quayOffset(wait) < 41);
    assert.equal(quayOffset(wait), quayOffset(wait + 40));
  }
  for (const lead of [3, 19.3, 45, 145]) {
    const start = bgmOffset(tidal, lead);
    assert.ok(start >= 43 && start < 123);
    assert.ok(Math.abs(bgmFold({ duration: 124 }, tidal, start + lead) - 63) < 1e-6);
  }
}
// The four launches and the wave follow the picture. The handoff to the tour moves with the guest's send.
assert.equal(cues.find(c => c.name === 'wave').o.lead, waveCover() - .15);
const flights = cues.filter(c => c.name === 'fly');
assert.deepEqual(flights.filter(c => c.o.firstFlight).map(c => c.at), [plan.start]);
assert.equal(flights[0].at + flights[0].o.dur, stops[0].arrive);
assert.equal(flights.length, 5);
console.log('sound: ok');
