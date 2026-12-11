// The time jump's tour camera (opening/tourCamera.js): every pair of the 27 stops flown as one leg, at the shortest, a middle and the longest stay.
import assert from './assert.ts';
import { PerspectiveCamera, Vector3 } from 'three';
import { assignMoves, glide, MOVES, roomAlong, tourCamera } from '../opening/tourCamera.js';
import { hasShots } from '../opening/tourShots.js';
import { HERO_TARGET } from '../src/heroCamera.ts';
import { ROTATION_SET } from '../src/devRotation.ts';
import { heroDrift } from '../src/timeJumpRide.ts';
import { tourStops } from '../src/timeJumpTour.ts';
import { DWELL_MAX_S, DWELL_MIN_S, PILLARS_S, TOUR_FLY_S, TOUR_ORDER } from '../survey/src/shared/timeJump.ts';

type Pose = { pos: Vector3; aim: Vector3; fov: number };
const stops = Object.fromEntries(TOUR_ORDER.map(key => {
  const [stop] = tourStops(ROTATION_SET, { [key.slice(0, 3)]: key[3] });
  return [key, { ...stop, pos: new Vector3(...stop.position), aim: new Vector3(...stop.target) }];
}));
assert.deepEqual(Object.keys(MOVES).sort(), [...TOUR_ORDER].sort(), 'every answer has its moves');
assert.equal(new Set(assignMoves(['Q01A', 'Q04A', 'Q05A', 'Q07A'].map(k => stops[k]))).size, 4, 'four towers still get four different moves');
for (const key of TOUR_ORDER) for (const move of ['arc', 'climb', 'skim', 'push']) for (let held = -1; held <= DWELL_MAX_S + 1; held += .5)
  assert.ok(glide(stops[key], { move, side: 1, gain: 1 }, held).pos.y >= 5, `${key} ${move} stays above the street at ${held} s`);

const hero = (t: number) => ({ pos: new Vector3(...heroDrift(t + PILLARS_S)), aim: new Vector3(...HERO_TARGET) });
const planOf = (dwells: number[]) => {
  let at = 0;
  return { start: 0, stops: dwells.map(dwell => { const arrive = at + TOUR_FLY_S, leave = arrive + dwell; at = leave; return { arrive, leave }; }) };
};
const inFrame = (pose: Pose, point: Vector3) => {
  const camera = new PerspectiveCamera(pose.fov, 16 / 9, 1, 9000);
  camera.position.copy(pose.pos); camera.lookAt(pose.aim); camera.updateMatrixWorld();
  const p = point.clone().project(camera);
  return p.z < 1 && Math.abs(p.x) < 1 && Math.abs(p.y) < 1;
};

let legs = 0, ahead = 0, tight = 0;
for (let a = 0; a < TOUR_ORDER.length; a++) for (let b = a + 1; b < TOUR_ORDER.length; b++) {
  const [from, to] = [TOUR_ORDER[a], TOUR_ORDER[b]];
  if (from.slice(0, 3) === to.slice(0, 3)) continue;
  const pair = [stops[from], stops[to]];
  for (const dwell of [DWELL_MIN_S, (DWELL_MIN_S + DWELL_MAX_S) / 2, DWELL_MAX_S]) {
    const plan = planOf([dwell, dwell]), { leave } = plan.stops[0], land = plan.stops[1].arrive, at = (t: number) => tourCamera(t, plan, pair, hero) as Pose, name = `${from}→${to} after ${dwell} s`;
    let room = Infinity;
    for (let t = leave - 1; t < land + 1; t += .05) {
      const here = at(t), next = at(t + .01);
      assert.ok(here.pos.distanceTo(next.pos) / .01 > .4, `${name}: never stands still (${(t - leave).toFixed(2)} s)`);
    }
    // The whole way, not a point a frame: a leg's top speed is about 1,000 m/s, so points alone step over the giant loop's wall.
    // A shot list's street shots stand under the grid's roofs (opening/tourShots.js): the 60 m round them were checked in the live city.
    const streets = [hasShots(pair[0]) && at(leave).pos, hasShots(pair[1]) && at(land).pos].filter(Boolean) as Vector3[];
    for (let t = leave + .3, last = at(t).pos; t < land - .3; t += 1 / 60) { const { pos } = at(t); if (!streets.some(p => p.distanceTo(pos) < 60)) room = Math.min(room, roomAlong(last, pos)); last = pos; }
    // No jump in place or speed as the camera leaves and lands.
    for (const edge of [leave, land]) {
      const before = at(edge - .01), on = at(edge), after = at(edge + .01);
      assert.ok(before.pos.clone().add(after.pos).addScaledVector(on.pos, -2).length() < .05, `${name}: one speed through ${edge}`);
      const gaze = (pose: Pose) => pose.aim.clone().sub(pose.pos).normalize();
      assert.ok(gaze(before).add(gaze(after)).addScaledVector(gaze(on), -2).length() < .006, `${name}: one gaze through ${edge}`);
    }
    legs++;
    if (room < 0) tight++;
    // A shot list's last shot holds on its own building to the end: the gaze turns with the leg (rex 2026-12-10).
    if (dwell === DWELL_MAX_S && (hasShots(pair[0]) || inFrame(at(leave - .5), pair[1].aim))) ahead++;
  }
}
// The roof grid is 20 m cells, so a leg passing a mast or just over a beam can read as inside its cell (those left were viewed, 2026-12-07).
// 10 s stops (2026-12-11) fly the same legs to within a metre, but three climbs out of a street shot (Q07A→Q05A and Q01B→Q04B at 6 s,
// Q07C→Q01C at 8 s) now cross the 60 m street circle while still under the grid's roofs: viewed clear (tour-10s legs X1, X2).
// Q01-C's platform shot slides out from under the station canopy before it climbs (opening/tourShots.js EXITS; viewed, tour-10s roof-fix).
assert.ok(tight / legs < .008, `legs keep over the roofs and off the sky ring (${tight} of ${legs} in a roof's cell)`);
assert.ok(ahead / (legs / 3) > .95, `at the longest stay the next building is in frame before the camera leaves (${ahead} of ${legs / 3})`);

// 次へ shortens the stay of the stop on screen to now: that frame must not move.
{
  const four = ['Q07C', 'Q09A', 'Q05B', 'Q01A'].map(k => stops[k]);
  for (const held of [DWELL_MIN_S, 7.5, 9.2, 9.9]) {
    const idle = planOf([10, 10, 10, 10]), pressed = planOf([10, held, 10, 10]), t = idle.stops[1].arrive + held;
    const a = tourCamera(t - 1e-4, idle, four, hero) as Pose, b = tourCamera(t, pressed, four, hero) as Pose;
    assert.ok(a.pos.distanceTo(b.pos) < .1 && a.aim.clone().sub(a.pos).angleTo(b.aim.clone().sub(b.pos)) < .01, `次へ after ${held} s`);
  }
}
console.log(`tourCamera: ok (${legs} legs, next building early on ${ahead}/${legs / 3}, ${tight} tight)`);
