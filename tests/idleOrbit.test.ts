// Idle screen (opening/idleOrbit.js): still at hero when it starts, a bounded wide arc and light, and a takeover that hands the
// arrival back its own pose before the glass.
import assert from './assert.ts';
import { Vector3 } from 'three';
import { applyOffset, ARC, BASE_HOUR, ctaOpacity, glintOf, HOUR_BACK, idleOffset, PEAK_HOUR, PERIOD, takeoverOffset, TAKEOVER } from '../opening/idleOrbit.js';
import { ARRIVAL_CROSS } from '../opening/holoCamera.js';

const still = idleOffset(0);
assert.deepEqual(still, { yaw: 0, scale: 1, lift: 0, hour: BASE_HOUR }, 'no offset before the sweep');
assert.deepEqual(idleOffset(-3), still, 'no offset while hero holds');
// Continuous from the still hero: the first frames move by a hair.
const first = idleOffset(1 / 60);
assert.ok(Math.abs(first.yaw) < 1e-4 && Math.abs(first.hour - BASE_HOUR) < 1e-4, 'starts from rest');

let minYaw = 0, maxYaw = 0, minHour = Infinity, maxHour = -Infinity, maxRate = 0, prev = 0;
for (let e = 0; e < 1200; e += .25) {
  const o = idleOffset(e);
  minYaw = Math.min(minYaw, o.yaw); maxYaw = Math.max(maxYaw, o.yaw); minHour = Math.min(minHour, o.hour); maxHour = Math.max(maxHour, o.hour);
  maxRate = Math.max(maxRate, Math.abs(o.yaw - prev) / .25); prev = o.yaw;
  assert.ok(o.scale <= 1 && o.scale > .9 && o.lift >= 0 && o.lift <= 30, `breathing bounded at ${e}`);
  if (o.yaw < -ARC / 4 - 1e-9 || e < PERIOD / 2) assert.ok(Math.abs(o.hour - BASE_HOUR) < 1e-9, `noon out on the arc and on the first way out (${e})`);
}
assert.ok(minYaw >= -ARC - 1e-9 && minYaw < -ARC * .95, 'the sweep reaches but never passes −ARC (a wide arc, not a full circle)');
// rex 2026-12-11: the Fuji TV ball always in view. Right of hero Fuji's own tower covers it (hero 43 % of the disc, +8° 24 %).
assert.ok(maxYaw <= 1e-12, 'never right of hero');
for (const arc of [0, 5, 30, 60].map(d => d * Math.PI / 180)) for (let e = 0; e < 400; e += .5) {
  const { yaw } = idleOffset(e, arc);
  assert.ok(yaw <= 1e-12 && yaw >= -arc - 1e-9, `the console's idle.arc only widens the left side (arc ${arc}, ${e} s)`);
}
assert.ok(minHour >= BASE_HOUR - 1e-9 && maxHour <= PEAK_HOUR + 1e-9 && maxHour > PEAK_HOUR - .05, 'light stays between noon and late afternoon');
// Peak turn rate stays slow (the ±30° sweep peaked at ≈ 1.05°/s), with no kink where the sides meet.
assert.ok(maxRate < .9 * Math.PI / 180, `slow sweep (${(maxRate * 180 / Math.PI).toFixed(2)}°/s)`);
assert.equal(glintOf(null), 0, 'no glint without the sweep');
assert.equal(glintOf(idleOffset(0)), 0, 'no glint at hero, where the tower hides the sun side of the ball');
assert.equal(glintOf(idleOffset(PERIOD / 2)), 1, 'full glint at the far end');
assert.equal(glintOf(idleOffset(PERIOD / 2, 0), 0), 0, 'no glint when staff stop the sweep');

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
