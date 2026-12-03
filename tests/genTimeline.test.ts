import assert from './assert.ts';
import {
  AXIS, CAPTION_FROM, GEN_BEAT, GEN_CUTS, GEN_HOUR, GEN_KIDS, GEN_MOVE, GEN_SCENE, GEN_STRIDE, GEN_T, RIM, RIM_T, SEAT, STOP, WALK_CLIP, genBeat, genCamera, genPose, kidPose, pathAt, walked,
} from '../src/genTimeline.ts';
import { residentHour } from '../src/residentClock.ts';

// 源's scene (src/genTimeline.ts, rex 2026-12-03): 18 s in four shots, nothing jumps inside a shot, the story beats in order.
const r = (p: { x: number; z: number }) => Math.hypot(p.x - AXIS[0], p.z - AXIS[1]);
assert.ok(GEN_SCENE >= 15 && GEN_SCENE <= 20, 'the scene runs 15–20 s');
assert.deepEqual([...GEN_CUTS], [4.5, 8, 13], 'cuts: hot street, rim line, bench, rise');

// Continuity within each shot: position (cm), yaw (deg), every bone offset (deg), camera (m).
const dt = 1 / 120;
let worstBody = 0, worstCam = 0;
for (let t = dt; t <= GEN_SCENE; t += dt) {
  if (GEN_CUTS.some(c => t - dt < c && t >= c)) continue;
  const a = genPose(t - dt), b = genPose(t);
  worstBody = Math.max(worstBody, Math.hypot(b.x - a.x, b.z - a.z) * 100, Math.abs(b.yaw - a.yaw) * 57.3);
  for (const k of Object.keys(b.offsets)) for (let i = 0; i < 3; i++) worstBody = Math.max(worstBody, Math.abs(b.offsets[k][i] - (a.offsets[k]?.[i] ?? 0)));
  const ca = genCamera(t - dt), cb = genCamera(t);
  worstCam = Math.max(worstCam, Math.hypot(...cb.position.map((v, i) => v - ca.position[i]) as [number, number, number]));
}
assert.ok(worstBody < 6, `no bone or placement jumps inside a shot (worst ${worstBody.toFixed(2)} per 1/120 s)`);
assert.ok(worstCam < .2, `no camera jump inside a shot (worst ${worstCam.toFixed(3)} m per 1/120 s)`);

// Shot 1: on the hot paving outside the lawn, walking (Walk clip), fanning with the hat.
const hot = genPose(2);
assert.ok(hot.shot === 'hot' && r(hot) > RIM[1] + .8 && hot.clips.Walk![1] === 1 && hot.fan > .9 && hot.hatToHead === 0 && hot.hot === 1, 'shot 1: outside the rim, walking, fanning, hot');
assert.ok(Math.abs((genPose(3).clips.Walk![0] - genPose(2).clips.Walk![0]) - (walked(3) - walked(2)) / GEN_STRIDE * WALK_CLIP) < 1e-9, 'walk phase locked to distance (no foot slide)');
// Shot 2: he crosses the rim light about a second in; the hem pulls only once he is over it; he stops, the hat goes on.
assert.ok(r(pathAt(walked(RIM_T - .6))) > RIM[1] && r(pathAt(walked(RIM_T + .4))) < RIM[0] + .4, 'over the rim light at RIM_T');
assert.ok(genPose(RIM_T - .4).hem < .05 && genPose(RIM_T + .8).hem > .95, 'the coat hem swings toward the tower once over the line');
assert.ok(genPose(STOP[1] + .3).clips.Walk![1] === 0 && walked(7.5) === walked(STOP[1]), 'he comes to a stop');
assert.ok(genPose(GEN_T.hatOn[0]).hatToHead === 0 && genPose(7.8).hatToHead === 1 && genPose(GEN_T.fan[1] + .05).fan < .05, 'fanning stops, then the hat goes on');
// Shot 3: seated on the bench in the tower's shade, the flask opened and sipped, kids running past.
const sat = genPose(10);
assert.ok(sat.shot === 'bench' && Math.abs(sat.sit - 1) < 1e-6 && Math.hypot(sat.x - SEAT[0], sat.z - SEAT[1]) < 1e-6, 'seated on the bench');
assert.ok(genPose(8.1).sit <= 0 && genPose(GEN_T.open[1] + .1).open === 1 && genPose(GEN_T.sip[1] + .2).sip === 1, 'sits, opens the flask, sips');
for (let i = 0; i < GEN_KIDS.length; i++) assert.ok(kidPose(GEN_KIDS[i].start + 1, i).shown && kidPose(GEN_KIDS[i].start + 1, i).clips.Run, `kid ${i} runs across in shot 3`);
// Shot 4: the camera rises to the crown and the plume; the caption from the rise.
assert.ok(genCamera(GEN_SCENE).position[1] > 8 && genCamera(GEN_SCENE).target[1] > 40, 'ends on the crown and the plume');
assert.equal(CAPTION_FROM, GEN_MOVE + 13);
assert.ok(genBeat(GEN_MOVE + 12.9).caption === false && genBeat(GEN_MOVE + 13.1).caption, 'caption from 13 s of the scene');
assert.ok(genBeat(0).blend === 0 && genBeat(GEN_MOVE).blend === 1 && genBeat(GEN_BEAT).done, 'flies in, plays, returns');

// The borrowed clock: a night result turns to noon the shorter way round (22 → 17 → 12) and back.
assert.equal(GEN_HOUR, 12);
assert.ok(Math.abs(residentHour(22, 12, .5) - 17) < 1e-9 && residentHour(22, 12, 1) === 12 && residentHour(22, 12, 0) === 22, 'night to noon via dusk');
assert.ok(Math.abs(residentHour(2, 17.5, 1) - 17.5) < 1e-9 && Math.abs(residentHour(23, 1, .5)) < 1e-9, 'wraps round midnight');
console.log('genTimeline: PASS');
