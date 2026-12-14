// The guest character's journey (src/guestJourney.ts): its places, no jumps, and nothing changed with the switch off. The first stop's dive
// onto the figure is gone (rex 2026-12-10): the figure lands and stays at its place, and the camera is the tour's own.
import * as T from 'three';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { dressResident, residentClips } from '../src/guestResident.ts';
import assert from './assert.ts';
import { tourCamera } from '../opening/tourCamera.js';
import { ROTATION_SET } from '../src/devRotation.ts';
import { GUEST_ANCHORS } from '../src/guestAnchors.ts';
import { attitude, guestAt, type CameraAt } from '../src/guestJourney.ts';
import { SHOT_LISTS } from '../opening/tourShots.js';
import { heroDrift, ridePose } from '../src/timeJumpRide.ts';
import { HERO_TARGET } from '../src/heroCamera.ts';
import { tourStops } from '../src/timeJumpTour.ts';
import { DWELL_MAX_S, DWELL_MIN_S, journeyPlan, TOUR_ORDER } from '../survey/src/shared/timeJump.ts';
import { readLook, GENERIC_LOOK, type GuestLook } from '../survey/src/shared/guestLook.ts';
import { readTuning, setTuning, TUNING, tuned } from '../survey/src/shared/showTuning.ts';

type Pose = CameraAt & { fov: number };
const CROSS = 6.4;
const stopOf = (id: string) => { const [s] = tourStops(ROTATION_SET, { [id.slice(0, 3)]: id[3] }); return { ...s, pos: new T.Vector3(...s.position), aim: new T.Vector3(...s.target) }; };
const all = Object.fromEntries(TOUR_ORDER.map(id => [id, stopOf(id)]));
assert.deepEqual(Object.keys(GUEST_ANCHORS).sort(), [...TOUR_ORDER].sort(), 'every model has a place');

const hero = (t: number) => ({ pos: new T.Vector3(...heroDrift(Math.max(0, t - 24.4))), aim: new T.Vector3(...HERO_TARGET) });
function journey(ids: readonly string[], dwells: (number | null)[]) {
  const plan = journeyPlan(dwells), stops = ids.map(id => all[id]);
  const camera = (t: number): Pose => {
    if (t < plan.hero) { const p = ridePose(Math.max(0, t - CROSS)); return { pos: new T.Vector3(...p.position), aim: new T.Vector3(...p.target), fov: p.fov }; }
    return (tourCamera(Math.min(t, plan.back - 1e-4), plan, stops, hero) ?? hero(t)) as Pose;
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
  // Three others of other questions that can follow it (the server sorts a guest's stops by TOUR_ORDER), varied by its place.
  const later = TOUR_ORDER.slice(n + 1).filter(id => id[2] !== first[2]).filter((id, i, list) => list.findIndex(x => x[2] === id[2]) === i);
  if (later.length < 3) continue;
  const skip = Math.min(n % 3, later.length - 3), others = later.slice(skip, skip + 3);
  const run = journey([first, ...others], [6, 7, 10, 10]), { arrive, leave } = run.plan.stops[0];
  const met = run.guest(arrive + 1)!;
  // Out on the water it has nowhere to stand: it stays in the air with the camera.
  if (GUEST_ANCHORS[first].aloft) assert.ok(met.fly === 1, `${first}: stays in the air`);
  else for (let t = arrive - 2; t < arrive; t += 1 / 30) assert.ok(run.guest(t)!.position[1] > GUEST_ANCHORS[first].at[1] - .05, `${first}: lands from above`);
  if (!GUEST_ANCHORS[first].aloft) assert.ok(met.fly === 0 && Math.hypot(met.position[0] - GUEST_ANCHORS[first].at[0], met.position[2] - GUEST_ANCHORS[first].at[2]) < 4, `${first}: stands at its place`);
  // No jumps: camera gaze and figure, frame by frame from the glass to the last stop.
  let last: { gaze: T.Vector3; x?: T.Vector3 } | undefined;
  for (let t = run.plan.start; t < run.plan.stops[1].leave; t += 1 / 60) {
    const pose = run.camera(t), gaze = pose.aim.clone().sub(pose.pos).normalize(), f = run.guest(t), x = f ? onScreen(f.position, pose) : undefined;
    const cut = run.stops.some((stop, n) => (SHOT_LISTS[stop.question + stop.option] ?? []).some(([until]) => run.plan.stops[n].arrive + until < run.plan.stops[n].leave && Math.abs(t - run.plan.stops[n].arrive - until) < 1 / 50));
    if (last && !cut) {
      const turn = T.MathUtils.radToDeg(gaze.angleTo(last.gaze)) * 60;
      if (t < leave && turn > fastest) { fastest = turn; slowest = `${first} ${(t - arrive).toFixed(2)} s`; }
      const seen = (v?: T.Vector3) => !!v && Math.abs(v.z) < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05;
      if (seen(x) && seen(last.x)) assert.ok(Math.hypot(x.x - last.x.x, x.y - last.x.y) < .16, `${first}: the figure jumps at ${(t - arrive).toFixed(2)} s from the arrival`);
    }
    last = { gaze, x };
  }
}
assert.ok(fastest < 170, `the view whips round: ${fastest.toFixed(0)}°/s (${slowest})`);

// In the air it stays in the frame at its size; at the fourth stop it stays.
const run = journey(['Q07C', 'Q09A', 'Q05B', 'Q01A'], [null, null, null, null]);
for (let t = CROSS + 3; t < run.plan.start; t += .1) {
  const f = run.guest(t)!, p = onScreen(f.position, run.camera(t));
  assert.ok(Math.abs(p.x) < .95 && Math.abs(p.y) < .98, `in the frame at ${t.toFixed(1)} s (${p.x.toFixed(2)}, ${p.y.toFixed(2)})`);
}
// It flies a way of its own (rex 2026-12-08: not a sticker on the lens): near and far, seen from changing angles, its inner side down in a
// turn, upright where the ride hangs before the loop and at hero, one whole roll over the bay; `guest.roam` 0 keeps it at one distance.
const left = new T.Vector3(1, 0, 0), headUp = new T.Vector3(0, 1, 0), ride = (e: number) => ({ f: run.guest(CROSS + e)!, c: run.camera(CROSS + e) });
const turned = (v: T.Vector3, e: number) => v.clone().applyQuaternion(attitude(ride(e).f)), span = (list: number[]) => Math.max(...list) - Math.min(...list);
const moments = Array.from({ length: 150 }, (_, n) => 2.5 + n * .1), far = () => moments.map(e => { const { f, c } = ride(e); return new T.Vector3(...f.position).addScaledVector(turned(headUp, e), 1.72 * .55 * f.scale).distanceTo(c.pos); });
const angles = moments.map(e => { const { c } = ride(e); return T.MathUtils.radToDeg(turned(headUp, e).angleTo(c.aim.clone().sub(c.pos))); });
assert.ok(span(far()) > 4 && span(angles) > 60, `distance ${span(far()).toFixed(1)} m, angle ${span(angles).toFixed(0)}°`);
assert.ok(turned(left, 11.4).y < -.4, 'left side down in the left-hand turn out of the loop');
for (const e of [8.8, 19]) assert.ok(turned(headUp, e).y > .9, `upright at ${e} s`);
assert.ok(moments.some(e => e > 11.6 && e < 13.1 && new T.Vector3(0, 0, 1).applyQuaternion(attitude(ride(e).f)).y > .6), 'on its back once');
// It flies the way the camera travels, also where the camera looks back (rex 2026-12-08: it was dragged backwards off the city): there it comes
// at us and nearer, then turns to the city.
const off = (yaw: number, v: T.Vector3) => Math.abs(T.MathUtils.radToDeg(Math.atan2(Math.sin(yaw - Math.atan2(v.x, v.z)), Math.cos(yaw - Math.atan2(v.x, v.z)))));
const view = (e: number) => { const { c } = ride(e); return c.aim.clone().sub(c.pos); };
for (let e = 2; e < 16; e += .1) {
  const v = ride(e + .1).c.pos.clone().sub(ride(e - .1).c.pos).divideScalar(.2);
  if (v.length() > 60) assert.ok(off(ride(e).f.yaw, v) < (e < 13 ? 30 : 60), `flies its course at ${e.toFixed(1)} s: ${off(ride(e).f.yaw, v).toFixed(0)}° off`);
}
for (const e of [14, 14.5, 15, 15.5]) assert.ok(off(ride(e).f.yaw, view(e)) > 145, `comes at us at ${e} s`);
const near = (e: number) => new T.Vector3(...ride(e).f.position).distanceTo(ride(e).c.pos);
assert.ok(near(14) > 1.6 * near(16), 'nearer'); assert.ok(off(ride(18.5).f.yaw, view(18.5)) < 30, 'turns to the city');
let spun = 0;
for (let e = 1; e < 22; e += 1 / 60) spun = Math.max(spun, T.MathUtils.radToDeg(attitude(ride(e).f).angleTo(attitude(ride(e + 1 / 60).f))) * 60);
assert.ok(spun < 480, `its body snaps round: ${spun.toFixed(0)}°/s`);
setTuning('guest.roam', 0); assert.ok(span(far()) < 1.5, 'roam 0'); setTuning('guest.roam', null);
// Nor between the stops, taking off included.
for (const ids of [['Q02B', 'Q04C', 'Q06A', 'Q08B'], ['Q08A', 'Q02C', 'Q04A', 'Q07A'], ['Q03C', 'Q05C', 'Q01B', 'Q09C']]) for (const stay of [DWELL_MIN_S, DWELL_MAX_S]) {
  const tour = journey(ids, [stay, stay, stay, stay]);
  for (const { leave } of tour.plan.stops.slice(0, 3)) for (let t = leave; t < leave + 2; t += 1 / 60) {
    const f = tour.guest(t)!, v = tour.camera(t + .1).pos.sub(tour.camera(t - .1).pos).divideScalar(.2), w = T.MathUtils.radToDeg(attitude(f).angleTo(attitude(tour.guest(t + 1 / 60)!))) * 60;
    assert.ok(w < 700, `${ids} snaps round ${(t - leave).toFixed(2)} s after a stop: ${w.toFixed(0)}°/s`);
    if (f.fly === 1 && v.length() > 60) assert.ok(off(f.yaw, v) < 30, `${ids} flies its course`);
  }
}
assert.equal(run.guest(CROSS), null);
const stay = run.guest(run.plan.back + 5)!;
assert.ok(stay.fly === 0 && Math.hypot(stay.position[0] - GUEST_ANCHORS.Q01A.at[0], stay.position[2] - GUEST_ANCHORS.Q01A.at[2]) < .01, 'stays at the fourth');
// 次へ at any moment of a stay moves nothing that frame.
for (const held of [DWELL_MIN_S, 7.3, 9.9]) for (const stop of [0, 1, 2]) {
  const t = run.plan.stops[stop].arrive + held, dwells = [10, 10, 10, 10]; dwells[stop] = held;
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
assert.deepEqual(readLook({ top: '#AABBCC', hair: 'tied', tone: 'light', glasses: true, mask: true, cap: '#E8B21F', face: 'data' }), { top: '#aabbcc', hair: 'tied', tone: 'light', glasses: true, mask: true, cap: '#e8b21f' });

// Resize the real clips without changing the staff's legacy models. A new
// look must clear the previous guest's hair and accessories, including after warmup.
assert.equal(tuned('guest.model'), 2);
const bytes = readFileSync(new URL('../asset/models/guest-chibi/guest-chibi.glb', import.meta.url));
const source = await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '');
const { setLook: look, poseHair } = dressResident(source.scene, name => source.scene.getObjectByName(name)!);
const clips = residentClips(source.animations);
for (const name of ['Idle', 'Walk']) {
  const length = (list: T.AnimationClip[]) => T.AnimationClip.findByName(list, name).tracks.find(t => t.name === 'LeftLeg.position')!.values[1];
  assert.ok(Math.abs(length(clips) + .32) < .001);
  assert.ok(Math.abs(length(source.animations) + .21) < .001);
}
function visibleColors() {
  const values: number[] = [];
  source.scene.traverseVisible(o => {
    if (o instanceof T.Mesh && o.geometry.hasAttribute('color')) values.push(...o.geometry.getAttribute('color').array);
  });
  return values;
}
look(GENERIC_LOOK, '#222222');
const plain = visibleColors();
assert.ok(plain.length > 0);
look(null, '#222222');
look({ ...GENERIC_LOOK, hair: 'covered', mask: true, glasses: true }, '#222222');
assert.ok(visibleColors().length > plain.length);
look({ ...GENERIC_LOOK, top: '#114499' }, '#222222');
assert.ok(visibleColors().some((v,i) => v !== plain[i]));
look(GENERIC_LOOK, '#222222');
assert.deepEqual(visibleColors(), plain);

// Repaint the same jacket for every guest. Both layouts must be distinct
// and leave no colour behind when the next scan only has a primary colour.
const outfit = (topMode: GuestLook['topMode'], accent?: string) => {
  look({ ...GENERIC_LOOK, topMode, accent }, '#222222');
  return visibleColors();
};
const layered = outfit('layered', '#1122dd'), panels = outfit('two-tone', '#1122dd');
assert.ok(layered.some((v, i) => v !== plain[i]));
assert.ok(panels.some((v, i) => v !== plain[i] && v !== layered[i]));
assert.deepEqual(outfit('layered'), plain);
assert.deepEqual(outfit('solid', '#1122dd'), plain);
assert.deepEqual(outfit(undefined), plain);

// The moving lengths change the visible outline without accumulating motion on a seek.
for (const hair of ['long', 'tied'] as const) {
  look({ ...GENERIC_LOOK, hair }, '#222222');
  const sample = (fly: number, time: number) => {
    poseHair({ fly, time, roll: .35, lean: 1.2 });
    source.scene.updateMatrixWorld(true);
    const matrices: number[] = [];
    source.scene.traverseVisible(o => { if (o instanceof T.Mesh) matrices.push(...o.matrixWorld.elements); });
    return matrices;
  };
  const air = sample(1, 2);
  assert.ok(sample(0, 2).some((n,i) => Math.abs(n - air[i]) > .1));
  assert.ok(sample(1, 3).some((n,i) => Math.abs(n - air[i]) > .01));
  assert.deepEqual(sample(1, 2), air);
}

console.log(`guestJourney: ok (${TOUR_ORDER.length} places, fastest turn round the first arrival ${fastest.toFixed(0)}°/s at ${slowest})`);
