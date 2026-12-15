// Idle screen (opening/idleOrbit.js): still at hero when it starts, a bounded wide arc and light, and a takeover that hands the
// arrival back its own pose before the glass.
import assert from './assert.ts';
import { PerspectiveCamera, Vector3 } from 'three';
import { applyOffset, ARC, BASE_HOUR, clockText, ctaOpacity, DAY, DOLLY, IDLE_DAY, IDLE_DELAY, idleHour, LIFT, glintOf, HOUR_BACK, idleOffset, IDLE_PIVOT, PEAK_HOUR, PERIOD, HERO_REACH, RAMP, takeoverOffset, TAKEOVER, WARM, ZOOM_DROP, ZOOM_FOV, zoomedFov } from '../opening/idleOrbit.js';
import { daylight } from '../src/dayCycle.ts';
const wrap = (h: number) => ((h % 24) + 24) % 24;
import { HERO_SETTLED_POSITION, HERO_TARGET } from '../src/heroCamera.ts';
import { ARRIVAL_CROSS } from '../opening/holoCamera.js';

assert.equal(IDLE_DELAY, 1.5);
assert.equal(PERIOD, 72);
const still = idleOffset(0);
assert.deepEqual(still, { yaw: 0, scale: 1, lift: 0, hour: BASE_HOUR, zoom: 0, pan: 0 }, 'no offset before the sweep');
assert.deepEqual(idleOffset(-3), still, 'no offset while hero holds');
// Continuous from the still hero: the first frames move by a hair.
const first = idleOffset(1 / 60);
assert.ok(Math.abs(first.yaw) < 1e-4 && Math.abs(first.hour - BASE_HOUR) < 1e-4, 'starts from rest');

let minYaw = 0, maxYaw = 0, maxRate = 0, prev = 0, nightOut = 0;
for (let e = 0; e < 1200; e += .25) {
  const o = idleOffset(e), out = (1 - Math.cos(2 * Math.PI * e / PERIOD)) / 2;
  minYaw = Math.min(minYaw, o.yaw); maxYaw = Math.max(maxYaw, o.yaw);
  maxRate = Math.max(maxRate, Math.abs(o.yaw - prev) / .25); prev = o.yaw;
  assert.ok(o.scale <= 1 && o.scale >= 1 - DOLLY && o.lift >= 0 && o.lift <= LIFT, `breathing bounded at ${e}`);
  assert.ok(o.hour >= 0 && o.hour < 24, `a 0–24 hour at ${e}`);
  if (e < PERIOD / 2) assert.ok(Math.abs(o.hour - BASE_HOUR) < 1e-9, `noon on the first way out (${e})`);
  // rex 2026-12-06 stills: out on the arc the bay glares under any sun but noon's. Out there it is noon or full night.
  if (out > WARM + 1e-9) {
    const noon = Math.abs(o.hour - BASE_HOUR) < 1e-9, dark = daylight(o.hour) < 1e-6;
    assert.ok(noon || dark, `noon or night out on the arc (${e} s, ${o.hour.toFixed(2)} h)`);
    if (dark) nightOut++;
  }
}
assert.ok(nightOut * .25 > 40, 'a night sweep: the 2027 night shows across the arc for more than 40 s a day');
// The city's day: one per three sweeps, noon at hero when it starts again, and every hour of the day passes.
assert.equal(DAY, 3 * PERIOD);
assert.equal(idleHour(DAY), BASE_HOUR); assert.equal(idleHour(PERIOD), PEAK_HOUR);
assert.ok(IDLE_DAY.every(([t], i) => i === 0 || t > IDLE_DAY[i - 1][0]), 'keys in order');
{
  let covered = 0, last = idleHour(0), daySeconds = 0;
  for (let e = .1; e <= DAY; e += .1) {
    const h = idleHour(e), step = ((h - last) % 24 + 24) % 24;
    assert.ok(step < .5, `the hour only runs forward, a little each frame (${e} s)`);
    covered += step; last = h; if (daylight(h) > .5) daySeconds += .1;
  }
  assert.ok(Math.abs(covered - 24) < 1e-6, 'one full day per DAY');
  assert.ok(daySeconds > DAY * .55, `mostly daylight, the hero look (${(daySeconds / DAY * 100).toFixed(0)} %)`);
}
for (let e = 0; e < DAY; e += .5) assert.ok(Math.abs(idleHour(e) - idleHour(e + DAY)) < 1e-9, `the day repeats (${e} s)`);
// The S2 clock shows the city's hour in 5-minute steps.
assert.equal(clockText(12), '12:00'); assert.equal(clockText(16.5), '16:30'); assert.equal(clockText(5.99), '05:55');
assert.equal(clockText(23.999), '23:55'); assert.equal(clockText(24), '00:00'); assert.equal(clockText(-3), '21:00'); assert.equal(clockText(18 + 7 / 60), '18:05');
assert.ok(minYaw >= -ARC - 1e-9 && minYaw < -ARC * .95, 'the sweep reaches but never passes −ARC (a wide arc, not a full circle)');
// rex 2026-12-11: the Fuji TV ball always in view. Right of hero Fuji's own tower covers it (hero 43 % of the disc, +8° 24 %).
assert.ok(maxYaw <= 1e-12, 'never right of hero');
for (const arc of [0, 5, 30, 60].map(d => d * Math.PI / 180)) for (let e = 0; e < 400; e += .5) {
  const { yaw } = idleOffset(e, arc);
  assert.ok(yaw <= 1e-12 && yaw >= -arc - 1e-9, `the console's idle.arc only widens the left side (arc ${arc}, ${e} s)`);
}
// One 30° half-cosine sweep every 36 s peaks at 1.31°/s.
assert.ok(maxRate > 1.2 * Math.PI / 180 && maxRate < 1.35 * Math.PI / 180, `slow sweep (${(maxRate * 180 / Math.PI).toFixed(2)}°/s)`);
const outbound = idleOffset(PERIOD / 4), inbound = idleOffset(3 * PERIOD / 4);
assert.ok(outbound.pan === 1 && inbound.pan === -1 && Math.abs(outbound.scale - .82) < 1e-9 && inbound.scale === outbound.scale, 'opposite views at both pushes');
assert.equal(idleOffset(PERIOD / 4, 0).pan, 0, 'zero arc also stops lateral framing');
assert.equal(idleOffset(PERIOD / 2).lift, 60, 'highest view at the wide turn');
for (let t = PERIOD; t < PERIOD * 2; t += .5) {
  const o = idleOffset(t), next = idleOffset(t + PERIOD);
  assert.ok(Math.abs(o.hour - idleOffset(t + DAY).hour) < 1e-9, `the light repeats each day (${t} s)`);
  for (const key of ['pan', 'yaw', 'lift', 'scale', 'zoom'] as const)
    assert.ok(Math.abs(o[key] - next[key]) < 1e-9, `the settled loop repeats at ${t} s (${key})`);
}
assert.equal(glintOf(null), 0, 'no glint without the sweep');
assert.equal(glintOf(idleOffset(0)), 0, 'no glint at hero, where the tower hides the sun side of the ball');
assert.equal(glintOf(idleOffset(PERIOD / 2)), 1, 'full glint at the far end');
assert.equal(glintOf(idleOffset(PERIOD / 2, 0), 0), 0, 'no glint when staff stop the sweep');

// Takeover: the offset the guest found at t = 0, gone before the room dissolves in at the glass.
const found = idleOffset(PERIOD / 4);
assert.deepEqual(takeoverOffset(found, 0), found, 'the arrival starts where the sweep was');
const done = takeoverOffset(found, TAKEOVER);
assert.ok(done.yaw === 0 && done.scale === 1 && done.lift === 0 && done.zoom === 0 && done.pan === 0, 'pose offset and idle zoom gone by TAKEOVER');
assert.equal(zoomedFov(42, done), 42, 'the arrival keeps the hero FOV');
assert.equal(takeoverOffset(found, HOUR_BACK).hour, BASE_HOUR, 'noon again by HOUR_BACK');
{ // A guest who arrives at night: the light runs on through dawn to noon, not back through dusk; from the afternoon straight back.
  const night = idleOffset(PERIOD * 1.5);
  assert.ok(daylight(night.hour) < 1e-6, 'the second sweep\'s far end is night');
  let last = night.hour + 0;
  for (let t = .1; t <= HOUR_BACK + 1e-9; t += .1) {
    const h = takeoverOffset(night, t).hour;
    assert.ok(h >= last - 1e-9 - 24 * +(last - h > 12), `forward through the small hours (${t} s)`); last = h;
  }
  assert.ok(Math.abs(takeoverOffset(night, HOUR_BACK).hour - BASE_HOUR) < 1e-9, 'noon by HOUR_BACK from night');
  const late = idleOffset(PERIOD);
  assert.ok(takeoverOffset(late, HOUR_BACK / 2).hour < late.hour && takeoverOffset(late, HOUR_BACK / 2).hour > BASE_HOUR, 'afternoon goes straight back');
  // Review of #63: a guest at dusk (sun just down, before 19 h) must not see the sunset run backwards.
  for (let e = 60; e < 100; e += .25) {
    const o = idleOffset(e);
    if (daylight(o.hour) > .5) continue;
    const a = takeoverOffset(o, .5).hour, b = takeoverOffset(o, 1).hour;
    assert.ok(wrap(a - o.hour) < 12 && wrap(b - a) < 12, `after dark the light runs forward to dawn (${e} s, ${o.hour.toFixed(2)} h)`);
  }
}
// Review of #63: the clock keeps running through the night, never stalling at a key in mid-run.
for (let e = 86; e < 152; e += .1) assert.ok(wrap(idleHour(e + .1) - idleHour(e)) / .1 > .08, `the night runs on (${e.toFixed(1)} s)`);
assert.ok(TAKEOVER < ARRIVAL_CROSS - .3 && TAKEOVER < HOUR_BACK, 'the pose is back before the room dissolves in; the light follows in the venue');

// applyOffset turns round the pivot without changing the distance (scale 1) and keeps the aim on the pivot.
const pivot = new Vector3(3, 55, -1), pos = new Vector3(-660, 230, -600), aim = pivot.clone();
const d = pos.clone().sub(pivot).setY(0).length();
applyOffset(pos, aim, { yaw: Math.PI / 3, scale: 1, lift: 10, hour: 12 }, pivot);
assert.ok(Math.abs(pos.clone().sub(pivot).setY(0).length() - d) < 1e-6, 'radius kept');
assert.ok(Math.abs(pos.y - 240) < 1e-9 && Math.abs(aim.y - 65) < 1e-9 && aim.clone().setY(55).distanceTo(pivot) < 1e-9, 'lifted together, aim on pivot');

// Idle zoom (WP2, rex 2026-12-12): FOV 42 → 36 and the aim 14 m lower, grown with the ramp; a pan without `zoom` (the gate) is untouched.
assert.equal(ZOOM_FOV, -6); assert.equal(ZOOM_DROP, 14);
assert.ok(Math.abs(new Vector3(...HERO_SETTLED_POSITION).distanceTo(new Vector3(...HERO_TARGET)) - HERO_REACH) < 2, 'HERO_REACH is the hero aim distance');
{ // The arrival aims 40 m ahead: the same tilt, not 14 m down at 40 m.
  const p = new Vector3(0, 200, 0), a = new Vector3(40, 200, 0);
  applyOffset(p, a, { yaw: 0, scale: 1, lift: 0, zoom: 1 }, new Vector3());
  assert.ok(Math.abs(Math.atan2(200 - a.y, 40) - Math.atan2(ZOOM_DROP, HERO_REACH)) < 1e-6, 'the drop is a tilt, whatever the aim distance');
}
assert.equal(zoomedFov(42, idleOffset(RAMP)), 36, 'FOV 36 once the ramp is done');
assert.ok(idleOffset(.5).zoom < .05, 'the zoom eases in from rest');
const gateAim = new Vector3(3, 55, -1), gatePos = new Vector3(-660, 230, -600);
applyOffset(gatePos, gateAim, { yaw: .1, scale: 1, lift: 0 }, gateAim.clone());
assert.ok(Number.isFinite(gateAim.y) && Math.abs(gateAim.y - 55) < 1e-9, 'the gate pan has no zoom and keeps its aim');
// The Fuji TV sphere (plan centre IDLE_PIVOT, ≈ 16 m radius) stays whole in frame, under the S2 status bar (top 6 %), at both ends
// of the sweep and through the breathing's extremes.
const cam = new PerspectiveCamera(42, 16 / 9, 1, 5000), ball = new Vector3(IDLE_PIVOT.x, 125, IDLE_PIVOT.z);
for (const e of [RAMP, PERIOD / 4, PERIOD / 2, 3 * PERIOD / 4, PERIOD]) for (const lift of [0, LIFT]) for (const scale of [1, 1 - DOLLY]) {
  const o = { ...idleOffset(e), lift, scale };
  const p = new Vector3(...HERO_SETTLED_POSITION), a = new Vector3(...HERO_TARGET).sub(p).setLength(40).add(p); // the arrival's 40 m aim
  applyOffset(p, a, o, IDLE_PIVOT);
  cam.fov = zoomedFov(42, o); cam.position.copy(p); cam.lookAt(a); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const c = ball.clone().project(cam), edge = ball.clone().add(new Vector3(0, 16, 0)).project(cam), r = Math.abs(edge.y - c.y);
  if (e === PERIOD / 4) assert.ok(c.x < -.25 && c.y > .3, 'waterfront in the lower right');
  if (e === 3 * PERIOD / 4) assert.ok(c.x > .25 && c.y > .25, 'guideway in the lower left');
  assert.ok(c.z < 1 && c.y + r < 1 - .12 && Math.abs(c.x) + r * 9 / 16 < 1, `sphere in frame under the bar (e ${e}, lift ${lift}, scale ${scale}: y ${c.y.toFixed(2)})`);
}

assert.equal(ctaOpacity(0), 0, 'call to action hidden while hero holds');
assert.equal(ctaOpacity(10), 1, 'call to action shown during the sweep');
console.log('idleOrbit: ok');

// WP4 (opening/gateLight.js): the ending's day → dusk → night loop on 2127 hero, and the way home after it.
{
  const { gateHour, GATE_DAY_S, homeOffset, wrapHour } = await import('../opening/gateLight.js');
  assert.equal(gateHour(0), 12, 'the loop starts on the noon the tour ran at');
  assert.ok(gateHour(10) > 17.5 && gateHour(10) < 18.6, 'sunset ten seconds in');
  assert.equal(gateHour(18), 21, 'night held');
  assert.ok(gateHour(26) >= 21 || gateHour(26) < 6, 'still dark before dawn');
  assert.ok(Math.abs(gateHour(GATE_DAY_S) - 12) < 1e-9 && Math.abs(gateHour(GATE_DAY_S + 10) - gateHour(10)) < 1e-9, 'it loops');
  for (let u = 0; u < 2 * GATE_DAY_S; u += .05) {
    const a = gateHour(u), b = gateHour(u + .05), step = Math.min(Math.abs(b - a), 24 - Math.abs(b - a));
    assert.ok(a >= 0 && a < 24 && step < .25, `the loop runs smoothly at ${u.toFixed(2)} s`);
  }
  assert.equal(gateHour(0, 14), 14, 'relative to the page hour');
  assert.equal(homeOffset(21, 12), -15, 'from night the way home runs forward through dawn');
  assert.equal(homeOffset(3, 12), -9, 'from the small hours too');
  assert.equal(homeOffset(16, 12), 4, 'from the afternoon straight back');
  assert.equal(wrapHour(12 + homeOffset(21, 12)), 21, 'the way home starts on the hour it came back at');
}
