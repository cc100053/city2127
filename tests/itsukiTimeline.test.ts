import assert from './assert.ts';
import {
  CHILL, ITSUKI_CAPTION_FROM, ITSUKI_CUTS, ITSUKI_HANG_SPOT, ITSUKI_HOUR, ITSUKI_SCENE, ITSUKI_SEAT, ITSUKI_T, ITSUKI_VEINS, itsukiCamera, itsukiPose, itsukiVeinGlow,
} from '../src/itsukiTimeline.ts';
import { residentHour } from '../src/residentClock.ts';

// 樹's scene (src/itsukiTimeline.ts, rex 2026-12-03): 19 s in five shots; she cools her own drink in the leaf's mist, nothing more.
assert.ok(ITSUKI_SCENE >= 15 && ITSUKI_SCENE <= 20, 'the scene runs 15–20 s');
assert.deepEqual([...ITSUKI_CUTS], [4, 9, 13, 15], 'cuts: tip, hang, wait, insert, drink');
const shots = [0, 4, 9, 13, 15].map(t => itsukiPose(t + .01).shot);
assert.deepEqual(shots, ['tip', 'hang', 'wait', 'insert', 'drink']);
// Inside the wait, once her head is up, the cutaway onto the veins: one full swell of light, on scene time (held reels show it).
assert.ok(ITSUKI_VEINS > ITSUKI_T.look[1] && ITSUKI_VEINS < ITSUKI_CUTS[2] - 1.5 && itsukiPose(ITSUKI_VEINS + .01).shot === 'veins');
const midVeins = (ITSUKI_VEINS + ITSUKI_CUTS[2]) / 2;
assert.ok(itsukiVeinGlow(midVeins) > 2.5 && itsukiVeinGlow(ITSUKI_VEINS + .05) < 1.3 && itsukiVeinGlow(ITSUKI_CUTS[2] - .05) < 1.3, 'the veins swell and ebb in the cutaway');
assert.ok(itsukiVeinGlow(6) <= 1.15 && itsukiVeinGlow(16) <= 1.15, 'elsewhere only the leaf\'s own breath');

// Continuity inside each shot: placement (cm), yaw (deg), bone offsets (deg), the camera (m); cuts may move her and the lens.
const dt = 1 / 120;
let worstBody = 0, worstCam = 0;
for (let t = dt; t <= ITSUKI_SCENE; t += dt) {
  if ([...ITSUKI_CUTS, ITSUKI_VEINS].some(c => t - dt < c && t >= c)) continue;
  const a = itsukiPose(t - dt), b = itsukiPose(t);
  worstBody = Math.max(worstBody, Math.hypot(b.x - a.x, b.z - a.z) * 100, Math.abs(b.yaw - a.yaw) * 57.3);
  for (const k of Object.keys(b.offsets)) for (let i = 0; i < 3; i++) worstBody = Math.max(worstBody, Math.abs(b.offsets[k][i] - (a.offsets[k]?.[i] ?? 0)));
  if (b.shot !== 'insert') {
    const ca = itsukiCamera(t - dt), cb = itsukiCamera(t);
    worstCam = Math.max(worstCam, Math.hypot(...cb.position.map((v, i) => v - ca.position[i]) as [number, number, number]));
  }
}
assert.ok(worstBody < 6, `no bone or placement jumps inside a shot (worst ${worstBody.toFixed(2)} per 1/120 s)`);
assert.ok(worstCam < .2, `no camera jump inside a shot (worst ${worstCam.toFixed(3)} m per 1/120 s)`);

// The story: she hangs the bag on the cord in the mist, waits on the wall, takes it back beaded, presses it to her cheek, drinks.
const hung = itsukiPose(ITSUKI_T.hook[3] + .1);
assert.ok(hung.onRing && Math.hypot(hung.x - ITSUKI_HANG_SPOT[0], hung.z - ITSUKI_HANG_SPOT[1]) < 1e-6, 'the bag hangs on the cord at the mist');
assert.ok(!itsukiPose(ITSUKI_T.hook[0] - .1).onRing && !itsukiPose(ITSUKI_T.unhook[3] + .1).onRing, 'carried in, taken back');
const sat = itsukiPose(10.5);
assert.ok(sat.shot === 'wait' && Math.hypot(sat.x - ITSUKI_SEAT[0], sat.z - ITSUKI_SEAT[1]) < 1e-6 && sat.onRing, 'waits on the wall while it chills');
assert.ok(itsukiPose(CHILL[0] - .1).chill === 0 && itsukiPose(CHILL[1] + .1).chill === 1, 'beads gather while it hangs in the mist');
assert.ok(itsukiPose(ITSUKI_T.cheek[1] + .1).cheek === 1 && itsukiPose(ITSUKI_T.drink[1] + .1).drink === 1, 'to her cheek, then a drink');
assert.ok(!itsukiPose(ITSUKI_CAPTION_FROM - .05).caption && itsukiPose(ITSUKI_CAPTION_FROM + .05).caption, 'caption from 15 s');
assert.ok(itsukiPose(ITSUKI_SCENE).done && !itsukiPose(ITSUKI_SCENE - .05).done);
// The insert is a long lens (devItsuki frames the bottle); the drink shot ends tilted up to the leaf's tip, short of the mist veil.
const tiltUp = itsukiCamera(ITSUKI_SCENE).target[1] - itsukiCamera(15.2).target[1];
assert.ok(itsukiCamera(14).fov <= 14 && tiltUp > .7 && tiltUp < 1.6, 'insert, then the tilt up');

// A night result borrows the clock at sunset, the shorter way round.
assert.ok(ITSUKI_HOUR > 16.5 && ITSUKI_HOUR < 18.5, 'sunset');
assert.ok(Math.abs(residentHour(22, ITSUKI_HOUR, 1) - ITSUKI_HOUR) < 1e-9 && residentHour(22, ITSUKI_HOUR, .5) > ITSUKI_HOUR, 'night to sunset, backwards');
console.log('itsukiTimeline: PASS');
