// The guest's hologram (survey/src/shared/hologram.ts) on the big screen's camera: room all the way round, one smooth leg from a turned
// stop, back on the tour's own line before the next arrival, and nothing changed for a guest who never touches it.
import { readFileSync } from 'node:fs';
import { MathUtils, Vector3 } from 'three';
import assert from './assert.ts';
import { glide, roomAlong, roomAt, tourCamera, wayPast } from '../opening/tourCamera.js';
import { ROTATION_SET } from '../src/devRotation.ts';
import { tourStops } from '../src/timeJumpTour.ts';
import { HOLOGRAMS, PALM_DEAD, PALM_REACH, clampTurn, hasHologram, palmYaw, turnRange, unlockAt } from '../survey/src/shared/hologram.ts';
import { setTuning, tuned } from '../survey/src/shared/showTuning.ts';
import { hasShots } from '../opening/tourShots.js';
import { DWELL_MAX_S, DWELL_MIN_S, TOUR_FLY_S, TOUR_ORDER } from '../survey/src/shared/timeJump.ts';

type Pose = { pos: Vector3; aim: Vector3; fov: number };
const { degToRad, smootherstep } = MathUtils;
const stopOf = (id: string) => { const [s] = tourStops(ROTATION_SET, { [id.slice(0, 3)]: id[3] }); return { ...s, pos: new Vector3(...s.position), aim: new Vector3(...s.target) }; };
const ids = Object.keys(HOLOGRAMS);

// The big screen's room on the coarse roof grid (20 m cells, the highest point of all three options in each). Where a neighbour shares the camera's cell
// the grid says none though there is: those are measured in the live city instead (scripts/hologramRoom.mjs, which their `yaw` comes from).
const MEASURED = new Set(['Q02A', 'Q02B', 'Q03A', 'Q03B', 'Q03C', 'Q04B', 'Q05A', 'Q05C', 'Q06B', 'Q06C', 'Q07A', 'Q07B']);
// Measured clear further out than the default 30 m: Q02A turned 15° climbs out east over open water, where the coarse grid has a roof
// (≈ 70 m) that the live city does not (raycast down each 1/30 s of the Q02A → Q04B/Q04C legs, tour-shots 2026-12-11: nothing under the
// camera but the water 3 m past the held pose).
const CLEARED: Partial<Record<string, number>> = { Q02A: 45 };
// Measured clear further out than the default 60 m round a street hero: Q07-A's lot cell holds Q07-C's tall tower, which is not
// there when Q07-A is shown (raycast down the Q02A → Q07A descent 67 m out, tour-shots 2026-12-11: 60 m and more over the ground).
const LANDING: Partial<Record<string, number>> = { Q07A: 75 };
assert.deepEqual([...ids].sort(), [...TOUR_ORDER].sort(), 'every building of the tour has one');
for (const id of ids) {
  const stop = stopOf(id), size = readFileSync(new URL(`../survey/src/ui/hand/assets/${id}.holo`, import.meta.url)).length;
  assert.ok(size > 10_000 && size < 1_500_000, `${id} has its baked form (${size} bytes)`);
  const far = clampTurn(id, { yaw: 99, pitch: 99 }), near = clampTurn(id, { yaw: -99, pitch: -99 });
  assert.ok(near.yaw <= 0 && far.yaw >= 0 && far.yaw - near.yaw >= 30, `${id} turns far enough to be worth it`);
  if (MEASURED.has(id)) continue;
  for (const move of ['arc', 'climb', 'skim', 'push']) for (const side of [-1, 1]) { const way = wayPast(stop, move, side); for (let held = DWELL_MIN_S - 1; held <= DWELL_MAX_S; held++)
    for (let yaw = near.yaw; yaw <= far.yaw; yaw += 5) for (const pitch of [near.pitch, 0, far.pitch]) {
      const { pos } = glide(stop, way, held, { yaw: degToRad(yaw), pitch: degToRad(pitch), own: 0 });
      assert.ok(roomAt(pos) > 4, // the lens's near plane is 2 m
        `${id} ${move} ${side}: room at ${yaw}°/${pitch}° (${roomAt(pos).toFixed(0)} m)`);
    } }
}
assert.equal(hasHologram('Q10A'), false, 'only what is in the table');
setTuning('holo.on', 0); assert.equal(hasHologram('Q01A'), false, 'one switch'); setTuning('holo.on', null);
assert.ok(unlockAt(0) === unlockAt(1) && unlockAt(0) <= DWELL_MIN_S, 'every stop opens at the same time (no first-stop dive)');

const hero = () => ({ pos: new Vector3(0, 400, 900), aim: new Vector3() });
for (const id of ids) for (const other of TOUR_ORDER.filter(o => o.slice(0, 3) !== id.slice(0, 3))) for (const dwell of [DWELL_MIN_S, DWELL_MAX_S]) for (const yaw of [clampTurn(id, { yaw: -99, pitch: 0 }).yaw, clampTurn(id, { yaw: 99, pitch: 0 }).yaw]) {
  const pair = [stopOf(id), stopOf(other)], arrive = TOUR_FLY_S, leave = arrive + dwell, land = leave + TOUR_FLY_S, since = arrive + 3;
  const plan = { start: 0, stops: [{ arrive, leave }, { arrive: land, leave: land + 8 }] };
  const orbit = (i: number, t: number) => { const k = i ? 0 : 1 - smootherstep(t, leave, leave + tuned('holo.recentre')); return { yaw: degToRad(yaw) * k, pitch: degToRad(8) * k, since: i ? undefined : since }; };
  const turned = (t: number) => tourCamera(t, plan, pair, hero, orbit) as Pose, plain = (t: number) => tourCamera(t, plan, pair, hero) as Pose, name = `${id} (${yaw}°, ${dwell} s) → ${other}`;
  for (const edge of [leave, land]) {
    const a = turned(edge - .01), b = turned(edge), c = turned(edge + .01), gaze = (p: Pose) => p.aim.clone().sub(p.pos).normalize();
    assert.ok(a.pos.clone().add(c.pos).addScaledVector(b.pos, -2).length() < .05, `${name}: one speed through ${edge}`);
    assert.ok(gaze(a).add(gaze(c)).addScaledVector(gaze(b), -2).length() < .006, `${name}: one gaze through ${edge}`);
  }
  assert.ok(turned(land).pos.distanceTo(plain(land).pos) < .01, `${name}: recentred before the next arrival`);
  const held = turned(leave - .01), front = pair[0].pos.clone().sub(pair[0].aim).applyAxisAngle(new Vector3(0, 1, 0), degToRad(yaw)), seen = held.pos.clone().sub(held.aim);
  assert.ok(Math.abs(Math.atan2(front.x, front.z) - Math.atan2(seen.x, seen.z)) < 1e-6, `${name}: the camera stands at the hologram's angle`);
  assert.ok(held.aim.distanceTo(glide(pair[0], { move: 'push', side: 1, gain: 1 }, dwell).aim) < 12, `${name}: the gaze stays on the building in the guest's hands`);
  // A shot list's hero stands in the street, under the coarse grid's roofs: the last of the leg down to it is checked in the live city
  // (tour-shots recordings, 2026-12-10), like the measured cells it starts in.
  const street = hasShots(pair[1]) ? turned(land).pos : undefined;
  let room = Infinity; for (let t = leave + .3, last = turned(t).pos; t < land - .3; t += 1 / 30) {
    const { pos } = turned(t);
    if ((!MEASURED.has(id) || pos.distanceTo(held.pos) > (CLEARED[id] ?? 30)) && !(street && pos.distanceTo(street) < (LANDING[other] ?? 60))) room = Math.min(room, roomAlong(last, pos));
    last = pos;
  }
  assert.ok(room > 0, `${name}: the leg keeps over the roofs (${room.toFixed(0)} m)`);
}
// The palm by its place (rex 2026-12-11): the middle is the front, the building's own limits are reached before the edge, a palm to the right
// turns the same way as a finger dragged right (yaw down), and every place in between is one angle, never more than the limits.
for (const id of ids) {
  const [low, high] = turnRange(id);
  assert.equal(palmYaw(id, 0), 0, `${id}: the middle is the front`);
  assert.equal(palmYaw(id, PALM_DEAD), 0, `${id}: still inside the dead band`);
  assert.equal(palmYaw(id, PALM_REACH), low, `${id}: right reaches its own limit`);
  assert.equal(palmYaw(id, -1), high, `${id}: left reaches its own limit`);
  let last = Infinity;
  for (let x = -1; x <= 1.0001; x += .02) {
    const yaw = palmYaw(id, x);
    assert.ok(yaw <= last + 1e-9 && yaw >= low && yaw <= high, `${id}: one steady angle for each place (${x.toFixed(2)} → ${yaw.toFixed(2)}°)`);
    last = yaw;
  }
}
console.log('hologram PASS');
