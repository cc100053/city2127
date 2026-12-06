// Idle screen (opening/idleOrbit.js): still at hero when it starts, a bounded wide arc and light, and a takeover that hands the
// arrival back its own pose before the glass.
import assert from './assert.ts';
import { Vector3 } from 'three';
import { applyOffset, ARC, BASE_HOUR, ctaOpacity, HOUR_BACK, idleOffset, PEAK_HOUR, PERIOD, takeoverOffset, TAKEOVER } from '../opening/idleOrbit.js';
import { ARRIVAL_CROSS } from '../opening/holoCamera.js';

const still = idleOffset(0);
assert.deepEqual(still, { yaw: 0, scale: 1, lift: 0, hour: BASE_HOUR }, 'no offset before the sweep');
assert.deepEqual(idleOffset(-3), still, 'no offset while hero holds');
// Continuous from the still hero: the first frames move by a hair.
const first = idleOffset(1 / 60);
assert.ok(Math.abs(first.yaw) < 1e-4 && Math.abs(first.hour - BASE_HOUR) < 1e-4, 'starts from rest');

let maxYaw = 0, minHour = Infinity, maxHour = -Infinity;
for (let e = 0; e < 1200; e += .25) {
  const o = idleOffset(e);
  maxYaw = Math.max(maxYaw, Math.abs(o.yaw)); minHour = Math.min(minHour, o.hour); maxHour = Math.max(maxHour, o.hour);
  assert.ok(o.scale <= 1 && o.scale > .9 && o.lift >= 0 && o.lift <= 30, `breathing bounded at ${e}`);
  if (o.yaw <= 0) assert.equal(o.hour, BASE_HOUR, `noon while facing the sun side at ${e}`);
}
assert.ok(maxYaw <= ARC + 1e-9 && maxYaw > ARC * .95, 'the arc reaches but never passes ±ARC (a wide arc, not a full circle)');
assert.ok(minHour >= BASE_HOUR - 1e-9 && maxHour <= PEAK_HOUR + 1e-9, 'light stays between noon and late afternoon');
// Peak turn rate stays slow (≈ 2.1°/s).
assert.ok(ARC * 2 * Math.PI / PERIOD < 2.2 * Math.PI / 180, 'slow sweep');

// Takeover: the offset the guest found at t = 0, gone before the room dissolves in at the glass.
const found = idleOffset(PERIOD / 4);
assert.deepEqual(takeoverOffset(found, 0), found, 'the arrival starts where the sweep was');
const done = takeoverOffset(found, TAKEOVER);
assert.ok(done.yaw === 0 && done.scale === 1 && done.lift === 0, 'pose offset gone by TAKEOVER');
assert.equal(takeoverOffset(found, HOUR_BACK).hour, BASE_HOUR, 'noon again by HOUR_BACK');
assert.ok(TAKEOVER < ARRIVAL_CROSS - .3 && TAKEOVER < HOUR_BACK, 'the pose is back before the room dissolves in; the light follows in the venue');

// applyOffset turns round the pivot without changing the distance (scale 1) and keeps the aim on the pivot.
const pivot = new Vector3(3, 55, -1), pos = new Vector3(-660, 230, -600), aim = pivot.clone();
const d = pos.clone().sub(pivot).setY(0).length();
applyOffset(pos, aim, { yaw: Math.PI / 3, scale: 1, lift: 10, hour: 12 }, pivot);
assert.ok(Math.abs(pos.clone().sub(pivot).setY(0).length() - d) < 1e-6, 'radius kept');
assert.ok(Math.abs(pos.y - 240) < 1e-9 && Math.abs(aim.y - 65) < 1e-9 && aim.clone().setY(55).distanceTo(pivot) < 1e-9, 'lifted together, aim on pivot');

assert.equal(ctaOpacity(0), 0, 'call to action hidden while hero holds');
assert.equal(ctaOpacity(10), 1, 'call to action shown during the sweep');
console.log('idleOrbit: ok');
