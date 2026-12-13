// A-fast is the exhibition route. All routes use the real pane and tour hand-off.
import { TIME_JUMP_FLY_IN_MS } from '../survey/src/shared/timeJump.ts';
import * as T from 'three';
import { ARRIVAL_CROSS, ARRIVAL_LAND, ARRIVAL_PUSH, FUJI_EXIT, holoArrivalShot, holoRoomShot } from './holoCamera.js';
import { HERO_TARGET } from '../src/heroCamera.ts';
import { heroDrift, LOOP, trainCar } from '../src/timeJumpRide.ts';

const { smoothstep, degToRad, lerp, clamp } = T.MathUtils;
const up = new T.Vector3(0, 1, 0);
const point = a => new T.Vector3(...a);
export const ENTRY = 7.5, LAND = 11, EXTRA = 5;

// Shape-preserving cubic. Stop at extrema, without overshooting the track or reversing a pan.
function sample(keys, t) {
  let i = 0;
  while (i < keys.length - 2 && keys[i + 1][0] < t) i++;
  const a = keys[i], b = keys[i + 1], h = b[0] - a[0], u = clamp((t - a[0]) / h, 0, 1);
  return a.slice(1).map((v, k) => {
    const slope = j => (keys[j + 1][k + 1] - keys[j][k + 1]) / (keys[j + 1][0] - keys[j][0]);
    const tangent = j => {
      if (!j || j === keys.length - 1) return 0;
      const l = slope(j - 1), r = slope(j);
      return l * r > 0 ? 2 * l * r / (l + r) : 0;
    };
    return lerp(v, b[k + 1], u * u * (3 - 2 * u)) + h * u * (1 - u) * ((1 - u) * tangent(i) - u * tangent(i + 1));
  });
}

// Map elapsed camera seconds to the original train, orb and airship choreography.
// Keep the actual train speed during the parallel run and 1:1 timing through the landings.
const beats = [[-1, -1], [0, 0], [1, .8], [3, 1.15], [5, 1.9], [6, 2.9], [8, 4.9], [11, 6.7], [16, 10.7], [18, 13], [19, 14], [23, 18], [24, 19]];
export const rideBeat = t => sample(beats, t)[0];
export function elapsed(beat) {
  if (beat === 0) return 0;
  if (beat >= 14) return beat + EXTRA;
  let lo = -1, hi = 19;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2;
    if (rideBeat(mid) < beat) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}
export const WAVE_DELAY = 1.55;
export const waveBeat = t => t - WAVE_DELAY - 3.45 * smoothstep(t, 3.6, 15);

export function cameraV2(id) {
  if (id === 'A-fast') return fasterA(cameraV2('A'));
  if (!['A', 'B', 'C'].includes(id)) return null;
  const low = id === 'B', wide = id === 'C';
  const choose = (a, b, c) => low ? b : wide ? c : a;
  function arrival(t, frame) {
    // Stretch the last metres on both sides equally, so speed matches through the pane.
    const rate = (ARRIVAL_LAND - ARRIVAL_CROSS) / (LAND - ENTRY);
    const clock = ARRIVAL_CROSS + rate * (t - ENTRY) + (ARRIVAL_PUSH - ARRIVAL_CROSS + rate * ENTRY) * Math.max(0, 1 - t / ENTRY) ** 2;
    const shot = holoArrivalShot(clock, frame);
    // Show the 2027 sphere from the north before the west wing hides it. Join
    // the existing pane approach on its normal, preserving the interior crest.
    if (t > 0 && t < 6) {
      const start = frame.heroAim.clone().sub(frame.heroPos).normalize();
      const [x, y, z, yaw, pitch, fov] = sample([
        [0, ...frame.heroPos.toArray(), T.MathUtils.radToDeg(Math.atan2(start.x, start.z)), T.MathUtils.radToDeg(Math.asin(start.y)), 42],
        [1.7, choose(-390, -360, -432), choose(158, 108, 220), -447, 40, choose(-7, -2, -11), choose(48, 59, 46)],
        [3, choose(-124, -110, -155), choose(129, 94, 191), choose(-256, -217, -303), 26, choose(0, 5, -9), choose(49, 62, 46)],
        [3.9, choose(-75, -68, -90), choose(140, 120, 166), -111, 31, 0, 52],
        [4.75, -110, 145, -8, 65, -2, 56],
        [5.45, -102, 144.4, 49, 85, -3, 49], [6.1, -75, 144.4, 59.83, 91, -4, 42],
      ], t);
      const join = smoothstep(t, 5.35, 6);
      shot.pos.lerp(new T.Vector3(x, y, z), 1-join);
      shot.local.copy(shot.pos).applyMatrix4(frame.cityToWindow);
      const view = new T.Vector3(0, 0, 1).applyEuler(new T.Euler(-degToRad(pitch), degToRad(yaw), 0, 'YXZ'));
      shot.dir.lerp(view.transformDirection(frame.cityToWindow), 1-join).normalize();
      shot.aim.copy(shot.pos).addScaledVector(shot.dir.clone().transformDirection(frame.windowToCity), 40);
      shot.fov = lerp(fov, shot.fov, join);
    }
    return { shot, clock };
  }
  function room(t) {
    const s = holoRoomShot(t, true, -1);
    // Use the clear S aisle. Ease away from the booth sooner and lead the last bend.
    s.pos.x -= .38 * Math.sin(Math.PI * clamp((t - 4.8) / 1.6, 0, 1)) ** 2;
    const yaw = sample([[.6, 180], [1.45, 193], [3, 290], [4.15, 358], [4.55, 373], [5.35, 409], [6, 390], [7, 348], [7.6, 328]], t)[0];
    const pitch = lerp(-12, 0, smoothstep(t, 1.2, 4.6));
    s.dir.set(0, 0, -1).applyEuler(new T.Euler(degToRad(pitch), degToRad(yaw), 0, 'YXZ'));
    return s;
  }

  const chase = t => {
    const beat = rideBeat(t), car = trainCar(beat, 5);
    const tangent = trainCar(beat, 4).sub(car).normalize();
    const side = tangent.clone().cross(up);
    car.addScaledVector(tangent, (t - 6) * 12).addScaledVector(side, -choose(15, 9, 25));
    car.y += choose(8, 3.6, 20);
    return [t, ...car.toArray()];
  };
  const positions = [
    [-1, -48, 143, 59.83], [0, ...FUJI_EXIT.point], [.55, -54, 143, 59.83],
    [2, -88, choose(137, 130, 145), 52], [3.5, choose(-148, -154, -130), choose(109, 97, 133), 30],
    [4.55, -175, choose(61, 49, 83), 15], chase(5.65), chase(6.25), chase(6.85),
    [7.65, choose(-97, -85, -109), choose(47, 36, 64), -47], [8.75, choose(-86, -70, -113), 92, -89],
    [10, choose(-46, -35, -62), choose(119, 111, 143), -130],
    [11.65, choose(-7, 2, -25), 105, -151], [13.3, 14, 89, -168], [14.7, 32, 88, -174],
    [16, ...LOOP.centre], [16.65, 161, 101, -245], [17.45, choose(187, 201, 168), choose(139, 124, 159), -360],
    [18.35, 97, 192, choose(-482, -459, -524)], [19.45, -125, 225, choose(-567, -540, -613)],
    [20.6, -391, 230, -623], [21.75, ...heroDrift(-4)], [22.7, ...heroDrift(-.32)], [23, ...heroDrift(0)], [24, ...heroDrift(1)],
  ];
  // Unwrapped yaw, pitch, vertical field, bank. Through the loop keep turning towards
  // the city on the same side, independently of the direction of travel over the bay.
  const lens = [
    [-1, -68, 0, 64, 0], [0, -102, 0, 64, 0], [1.5, -143, -14, 54, -3], [3.3, -192, -26, choose(52, 58, 47), -2],
    [4.75, -225, -26, 61, -4], [5.8, -239, -9, choose(60, 67, 53), -2], [6.55, -247, -4, 61, 0],
    [7.55, -277, 16, 57, choose(4, 7, 2)], [8.85, -326, 13, 51, 1], [10.3, -342, 6, 47, 0],
    [11.8, -307, -3, 52, -3], [13.55, -252, 0, 60, 0], [15, -252, 0, 63, 0],
    [16, -252, 0, choose(64, 68, 59), 2], [17.6, -310, -7, 60, choose(5, 7, 3)], [18.95, -354, -12, 54, 1],
    [20, -339, -13, 50, -2], [21.8, -314, -11, 44, 0], [23, -312, -11, 42, 0],
  ];
  const position = t => t >= 23 ? point(heroDrift(t - 23)) : point(sample(positions, t));
  function pose(t) {
    const pos = position(t), [yaw, pitch, fov, bank] = sample(lens, t);
    const view = new T.Vector3(0, 0, 1).applyEuler(new T.Euler(-degToRad(pitch), degToRad(yaw), 0, 'YXZ'));
    const settle = smoothstep(t, 19, 22);
    view.lerp(point(HERO_TARGET).sub(pos).normalize(), settle).normalize();
    const speed = clamp((position(t+.05).distanceTo(position(t-.05))*10 - 60)/120, 0, 1) * (1-settle);
    return { position: pos.toArray(), target: pos.clone().addScaledVector(view, lerp(60, pos.distanceTo(point(HERO_TARGET)), settle)).toArray(),
      up: up.clone().applyAxisAngle(view, degToRad(bank)).toArray(), fov, speed };
  }
  function course(beat) {
    const t = elapsed(beat);
    return { position: position(t), ahead: position(t+.5).sub(position(t-.25)).normalize() };
  }
  return { id, entry: ENTRY, land: LAND, extra: EXTRA, rideBeat, elapsed, waveBeat, waveDelay: WAVE_DELAY,
    arrival, room, pose, course, orbPose: beat => pose(elapsed(beat)) };
}

// Half-second cubic B-spline controls. Start from rest and keep velocity and
// acceleration continuous through the banking turns.
// World position, yaw, pitch, vertical FOV, bank.
function bayApproach(t, frame, shot) {
  // Hold a wider lens on approach. Let the room lens open past it without
  // zooming out, in and out again while the window fills the frame.
  const roomFov = shot.fov;
  if (t > 4) shot.fov = lerp(49, roomFov, T.MathUtils.smootherstep(t, 5.3, 6.5));
  if (t >= 4.85) return shot;
  const start = frame.heroAim.clone().sub(frame.heroPos).normalize();
  const hero = [...frame.heroPos.toArray(), T.MathUtils.radToDeg(Math.atan2(start.x, start.z)), T.MathUtils.radToDeg(Math.asin(start.y)), 42, 0];
  // Mirror the first tangent about rest. The weighted centre is exactly hero at t=0.
  const launch = hero.map((v, i) => v + [30, -9, 16, -.75, .8, .6, .1][i]);
  const centre = hero.map((v, i) => v - (launch[i] - v) / 2);
  const keys = [
    launch, centre, launch,
    [-457, 169, -494, 43, -5, 47, 1],
    [-256, 135, -375, 31, 0, 50, 4],
    [-104, 128, -228, 23, 1, 51, 3],
    [-68, 138, -124, 28, 0, 52, 0],
    [-93, 145, -56, 43, -1, 54, -3],
    [-119, 144.4, 5, 67, -2, 54, -4],
    [-98, 144.4, 59.83, 87, -3, 50, -1],
    [-67, 144.4, 59.83, 92, -6, 49, 0],
    [-52, 144.4, 59.83, 94, -10, 49, 0],
    [-49, 144.4, 59.83, 95, -12, 49, 0],
  ];
  const i = Math.floor(t * 2), u = t * 2 - i;
  const weights = [(1 - u) ** 3, 4 - 6 * u ** 2 + 3 * u ** 3, 1 + 3 * u + 3 * u ** 2 - 3 * u ** 3, u ** 3];
  const [x, y, z, yaw, pitch, fov, bank] = hero.map((_, k) => weights.reduce((sum, w, j) => sum + w * keys[i + j][k], 0) / 6);
  const blend = T.MathUtils.smootherstep(t, 4.2, 4.85);
  shot.pos.lerp(new T.Vector3(x, y, z), 1 - blend);
  shot.local.copy(shot.pos).applyMatrix4(frame.cityToWindow);
  const view = new T.Vector3(0, 0, 1).applyEuler(new T.Euler(-degToRad(pitch), degToRad(yaw), 0, 'YXZ'));
  view.lerp(shot.dir.clone().transformDirection(frame.windowToCity), blend).normalize();
  shot.dir.copy(view).transformDirection(frame.cityToWindow);
  shot.aim.copy(shot.pos).addScaledVector(view, 40);
  shot.up = up.clone().applyAxisAngle(view, degToRad(bank * (1 - blend)));
  shot.fov = lerp(fov, shot.fov, blend);
  return shot;
}

// Keep A's outbound geometry and beat-indexed orb simulation. Gain time on the bay approach,
// wave, ring approach and pullback, leaving the room turn and final drift at 1×.
function fasterA(base) {
  const land = TIME_JUMP_FLY_IN_MS / 1000, entry = 5.2;
  // The original reveal and room descent still cross on the same frame.
  const approach = t => t + 1.3 * smoothstep(t, 0, 2.5) + smoothstep(t, 3.7, entry)
    + .7 * smoothstep(t, entry, land);
  const source = t => t + 1.6 * smoothstep(t, .5, 4.4) + .9 * smoothstep(t, 6.9, 9)
    + 1.5 * smoothstep(t, 10.65, 12) + smoothstep(t, 15, 17.6);
  function playback(t) {
    if (t <= .5) return t;
    if (t >= 22.6) return t - EXTRA;
    let lo = .5, hi = 17.6;
    for (let i = 0; i < 25; i++) {
      const mid = (lo + hi) / 2;
      if (source(mid) < t) lo = mid; else hi = mid;
    }
    return (lo + hi) / 2;
  }
  return {
    ...base, id: 'A-fast', land, entry, extra: 0,
    arrival(t, frame) {
      const { shot, clock } = base.arrival(approach(t), frame);
      return { shot: bayApproach(t, frame, shot), clock };
    },
    pose: t => base.pose(source(t)),
    rideBeat: t => rideBeat(source(t)), elapsed: beat => playback(elapsed(beat)),
    waveBeat: t => waveBeat(source(t)), waveDelay: playback(WAVE_DELAY + .15) - .15,
  };
}
