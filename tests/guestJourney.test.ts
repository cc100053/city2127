// The guest character's journey (src/guestJourney.ts): its places, the first stop's wave, no jumps, and nothing changed with the switch off.
import * as T from 'three';
import assert from './assert.ts';
import { tourCamera } from '../opening/tourCamera.js';
import { ROTATION_SET } from '../src/devRotation.ts';
import { GUEST_ANCHORS } from '../src/guestAnchors.ts';
import { guestAt, waveCloseUp, type CameraAt } from '../src/guestJourney.ts';
import { heroDrift, ridePose } from '../src/timeJumpRide.ts';
import { HERO_TARGET } from '../src/heroCamera.ts';
import { tourStops } from '../src/timeJumpTour.ts';
import { journeyPlan, TOUR_ORDER } from '../survey/src/shared/timeJump.ts';
import { readLook, GENERIC_LOOK } from '../survey/src/shared/guestLook.ts';
import { readTuning, setTuning, TUNING, tuned } from '../survey/src/shared/showTuning.ts';

type Pose = CameraAt & { fov: number };
const CROSS = 6.4;
const stopOf = (id: string) => { const [s] = tourStops(ROTATION_SET, { [id.slice(0, 3)]: id[3] }); return { ...s, pos: new T.Vector3(...s.position), aim: new T.Vector3(...s.target) }; };
const all = Object.fromEntries(TOUR_ORDER.map(id => [id, stopOf(id)]));
assert.deepEqual(Object.keys(GUEST_ANCHORS).sort(), [...TOUR_ORDER].sort(), 'every model has a place');

const hero = (t: number) => ({ pos: new T.Vector3(...heroDrift(Math.max(0, t - 24.4))), aim: new T.Vector3(...HERO_TARGET) });
function journey(ids: readonly string[], dwells: (number | null)[], on = true) {
  const plan = journeyPlan(dwells), stops = ids.map(id => all[id]);
  const camera = (t: number): Pose => {
    if (t < plan.hero) { const p = ridePose(Math.max(0, t - CROSS)); return { pos: new T.Vector3(...p.position), aim: new T.Vector3(...p.target), fov: p.fov }; }
    return (tourCamera(Math.min(t, plan.back - 1e-4), plan, stops, hero, undefined, on ? waveCloseUp : undefined) ?? hero(t)) as Pose;
  };
  return { plan, stops, camera, guest: (t: number) => guestAt(t, CROSS, plan, stops, camera) };
}
const onScreen = (p: readonly number[], { pos, aim, fov }: Pose) => {
  const camera = new T.PerspectiveCamera(fov, 16 / 9, .5, 5000);
  camera.position.copy(pos); camera.lookAt(aim); camera.updateMatrixWorld();
  return new T.Vector3(...p).project(camera);
};

let fastest = 0, slowest = '';
for (const [n, first] of TOUR_ORDER.entries()) {
  // Three others of other questions, in tour order as far as they go.
  const others = TOUR_ORDER.filter((id, i) => id[2] !== first[2] && i % 5 === n % 5).filter((id, i, list) => list.findIndex(x => x[2] === id[2]) === i).slice(0, 3);
  if (others.length < 3) continue;
  const run = journey([first, ...others], [4, 5, 8, 8]), { arrive, leave } = run.plan.stops[0];
  const wave = run.guest(arrive + 1)!, close = run.camera(arrive + 1), at = onScreen([wave.position[0], wave.position[1] + 1.6, wave.position[2]], close);
  assert.ok(wave.wave === 1 && wave.fly === 0 && Math.abs(at.x) < .6 && Math.abs(at.y) < .8, `${first}: waves in the frame`);
  assert.ok(at.x < .1, `${first}: clear of the card at the lower right`);
  // The building's own shot is back before the shortest stay is over.
  const plain = journey([first, ...others], [4, 5, 8, 8], false);
  assert.ok(run.camera(leave - 1e-3).pos.distanceTo(plain.camera(leave - 1e-3).pos) < 1e-6, `${first}: back on its glide`);
  // No jumps: camera gaze and figure, frame by frame from the glass to the last stop.
  let last: { gaze: T.Vector3; x?: T.Vector3 } | undefined;
  for (let t = run.plan.start; t < run.plan.stops[1].leave; t += 1 / 60) {
    const pose = run.camera(t), gaze = pose.aim.clone().sub(pose.pos).normalize(), f = run.guest(t), x = f ? onScreen(f.position, pose) : undefined;
    if (last) {
      const turn = T.MathUtils.radToDeg(gaze.angleTo(last.gaze)) * 60;
      if (t < leave && turn > fastest) { fastest = turn; slowest = `${first} ${(t - arrive).toFixed(2)} s`; }
      if (x && last.x && Math.abs(x.z) < 1) assert.ok(Math.hypot(x.x - last.x.x, x.y - last.x.y) < .16, `${first}: the figure jumps at ${(t - arrive).toFixed(2)} s from the arrival`);
    }
    last = { gaze, x };
  }
}
assert.ok(fastest < 170, `the dive whips the view round: ${fastest.toFixed(0)}°/s (${slowest})`);

// In the air it stays in the frame at its size; at the fourth stop it stays.
const run = journey(['Q07C', 'Q09A', 'Q05B', 'Q01A'], [null, null, null, null]);
for (let t = CROSS + 3; t < run.plan.start; t += .1) {
  const f = run.guest(t)!, p = onScreen(f.position, run.camera(t));
  assert.ok(Math.abs(p.x) < .95 && Math.abs(p.y) < .98, `in the frame at ${t.toFixed(1)} s (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
}
assert.equal(run.guest(CROSS), null);
const stay = run.guest(run.plan.back + 5)!;
assert.ok(stay.fly === 0 && Math.hypot(stay.position[0] - GUEST_ANCHORS.Q01A.at[0], stay.position[2] - GUEST_ANCHORS.Q01A.at[2]) < .01, 'stays at the fourth');
// 次へ at any moment of a stay moves nothing that frame.
for (const held of [4, 5.3, 7.9]) for (const stop of [0, 1, 2]) {
  const t = run.plan.stops[stop].arrive + held, dwells = [8, 8, 8, 8]; dwells[stop] = held;
  const a = run.guest(t - 1e-4)!, b = journey(['Q07C', 'Q09A', 'Q05B', 'Q01A'], dwells).guest(t)!;
  assert.ok(new T.Vector3(...a.position).distanceTo(new T.Vector3(...b.position)) < .05, `次へ after ${held} s at stop ${stop + 1}`);
}

// The switch and the values.
readTuning('guest.on:0,guest.lag:9,nonsense:1');
assert.equal(run.guest(40), null); assert.equal(tuned('guest.lag'), TUNING['guest.lag'].max);
assert.equal(setTuning('toString', 1), false); assert.equal(setTuning('guest.on', NaN), false);
setTuning('guest.on', null); setTuning('guest.lag', null);
assert.equal(tuned('guest.on'), 1);
assert.deepEqual(readLook({ top: 'red', hair: 'x', glasses: 'yes' }), GENERIC_LOOK);
assert.deepEqual(readLook({ top: '#AABBCC', hair: 'tied', tone: 'light', glasses: true, mask: true, face: 'data' }), { top: '#aabbcc', hair: 'tied', tone: 'light', glasses: true, mask: true });
console.log(`guestJourney: ok (${TOUR_ORDER.length} places, fastest turn round the wave ${fastest.toFixed(0)}°/s at ${slowest})`);
