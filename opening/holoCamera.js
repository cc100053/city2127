import * as THREE from 'three';

const { degToRad, lerp, smoothstep, smootherstep } = THREE.MathUtils;
const START_GLIDE = 1.35;
const ACCELERATE = 1.45;
export const CROSS_WINDOW = 7;
export const HOLO_FLY = 5.5;
const WINDOW_AXIS = 1.02;
const HERO_FOV = 42;
export const RECOGNIZE = 8.45;
export const PULL_BACK = 8.95;
export const ARRIVAL_CUT = .55;
export const ARRIVAL_LAND = .9;
export const ARRIVAL_DURATION = 1.9;

// World metres, measured on the lower curtain-wall row of Fuji's west wing.
// Local +X follows the row toward the bay; 0 is the clear route through the glass.
export const FUJI_EXIT = {
  point: [-50.999, 143, 59.83],
  outward: [-1, 0, 0],
  bounds: { left: -4.31, right: 1.31, bottom: -2.24, top: 5.99 },
  bay: 5.956875,
};

export function holoArrivalCityShot(t, heroPos, heroAim) {
  const glass = new THREE.Vector3(...FUJI_EXIT.point);
  const end = glass.clone().add(new THREE.Vector3(-7, .65, -.75));
  const progress = smoothstep(t, .15, ARRIVAL_CUT);
  // Approach in log distance so the wall keeps growing through the last visible frames.
  const ratio = end.distanceTo(glass) / heroPos.distanceTo(glass);
  const travel = (1 - ratio ** progress) / (1 - ratio);
  const pos = heroPos.clone().lerp(end, travel);
  const aim = heroAim.clone().lerp(glass, smootherstep(t, .15, .39));
  return { pos, aim, fov: lerp(HERO_FOV, 34, smootherstep(t, .25, ARRIVAL_CUT)) };
}

export const HOLO_PATH = { side: .8, dist: 8.6, eye: -.9, fly: -.1, look: 180, pitch: -12, fov: 64 };

const point = (x, z) => new THREE.Vector3(x, 0, z);
const cameraCurve = new THREE.CurvePath();
const windowAxis = point(0, WINDOW_AXIS);
// The two bends carry the camera east of the inner pillar, then across its north side.
// Adjacent Bézier segments share a tangent, including the end on the window axis.
cameraCurve.add(new THREE.CubicBezierCurve3(
  point(HOLO_PATH.side, HOLO_PATH.dist), point(2.3, 8.6), point(3.87, 8.35), point(3.87, 6.25),
));
cameraCurve.add(new THREE.CubicBezierCurve3(
  point(3.87, 6.25), point(3.87, 4.93), point(4.03, 3.76), point(3.64, 3.11),
));
cameraCurve.add(new THREE.CubicBezierCurve3(
  point(3.64, 3.11), point(3.16, 2.31), point(0, 2.28), windowAxis,
));
for (const curve of cameraCurve.curves) curve.arcLengthDivisions = 600;
const roomLength = cameraCurve.getLength();
const windowDistance = roomLength + WINDOW_AXIS;
const windowSpeed = windowDistance / (CROSS_WINDOW - START_GLIDE - ACCELERATE / 2);

const slideEnd = new THREE.Vector3(8.4, .22, -10.2);
const windowCue = new THREE.Vector3(1.8, -.25, 0);
const revealDir = windowCue.clone().sub(slideEnd);
const revealYaw = Math.atan2(-revealDir.x, -revealDir.z);
const revealPitch = Math.atan2(revealDir.y, Math.hypot(revealDir.x, revealDir.z));
const turnTravel = t => easedTravel(t, 6.36, .86) - easedTravel(t, 7.96, .49);
const lookYaw = t => revealYaw * turnTravel(t) / turnTravel(RECOGNIZE);

export function holoRoomShot(t, atFuji = true) {
  const elapsed = Math.max(0, t - START_GLIDE);
  const ramp = Math.min(1, elapsed / ACCELERATE);
  // Integral of smoothstep velocity, followed by a constant-speed crossing.
  const distance = windowSpeed * (ACCELERATE * (ramp ** 3 - ramp ** 4 / 2) + Math.max(0, elapsed - ACCELERATE));
  const pos = distance < roomLength ? cameraCurve.getPoint(distance / roomLength) : point(0, windowDistance - distance);
  const height = lerp(HOLO_PATH.eye, HOLO_PATH.fly, smootherstep(t, 1.25, 3.95));
  pos.y = lerp(0, height, smootherstep(pos.z, .05, 2.3));

  // Clear the right-hand aisle and ease onto the measured bay before starting the look back.
  const turn = smoothstep(t, 1.2, 4.95);
  const approach = atFuji ? 6.36 : CROSS_WINDOW;
  const yaw = degToRad(lerp(HOLO_PATH.look, 360, turn) + 30 * turn * (1 - smoothstep(t, 5.55, approach)))
    + (atFuji ? lookYaw(t) : 0);
  const pitch = lerp(HOLO_PATH.pitch, 0, smoothstep(t, 1.2, 4.6));
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(degToRad(pitch), yaw, 0, 'YXZ'));
  return { pos, dir, roomAlpha: 1 - smoothstep(-pos.z, .5, 1.2) };
}

function yawPitch(dir) {
  return [Math.atan2(dir.x, dir.z), Math.atan2(dir.y, Math.hypot(dir.x, dir.z))];
}

function angleDelta(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

function easedTravel(time, start, length) {
  const x = THREE.MathUtils.clamp((time - start) / length, 0, 1);
  return length * (x ** 3 - x ** 4 / 2) + Math.max(0, time - start - length);
}

const slideTime = RECOGNIZE - CROSS_WINDOW;
const slideHandle = new THREE.Vector3(5.7, .04, -8.8);
const slide = new THREE.CubicBezierCurve3(
  new THREE.Vector3(), new THREE.Vector3(0, 0, -windowSpeed * slideTime / 3), slideHandle, slideEnd,
);
const slideVelocity = slideEnd.clone().sub(slideHandle).multiplyScalar(3 / slideTime);
const recognitionTime = PULL_BACK - RECOGNIZE;
const holdEnd = new THREE.Vector3(11.25, .55, -12.25);
const holdHandle = new THREE.Vector3(10.35, .43, -11.68);
const recognition = new THREE.CubicBezierCurve3(
  slideEnd, slideEnd.clone().addScaledVector(slideVelocity, recognitionTime / 3), holdHandle, holdEnd,
);
const pullVelocity = holdEnd.clone().sub(holdHandle).multiplyScalar(3 / recognitionTime);

export function holoCityFlight(t, { windowToCity, city, heroPos, heroAim, roomFov, atFuji }) {
  const end = CROSS_WINDOW + city.fly;
  if (t >= end) return { pos: heroPos.clone(), aim: heroAim.clone(), fov: HERO_FOV };

  if (atFuji) {
    let local;
    if (t <= RECOGNIZE) local = slide.getPoint((t - CROSS_WINDOW) / slideTime);
    else if (t <= PULL_BACK) local = recognition.getPoint((t - RECOGNIZE) / recognitionTime);
    else {
      const elapsed = t - PULL_BACK, length = end - PULL_BACK, u = elapsed / length;
      const travel = dt => easedTravel(dt, 0, 1.02) - easedTravel(dt, length - 1.24, 1.24);
      const heroLocal = heroPos.clone().applyMatrix4(windowToCity.clone().invert());
      local = holdEnd.clone().lerp(heroLocal, travel(elapsed) / travel(length))
        .addScaledVector(pullVelocity, elapsed * (1 - u) ** 2);
    }
    const pos = local.clone().applyMatrix4(windowToCity);
    const pitch = revealPitch * smoothstep(t, 7.22, RECOGNIZE);
    const dir = new THREE.Vector3(-Math.sin(lookYaw(t)) * Math.cos(pitch), Math.sin(pitch), -Math.cos(lookYaw(t)) * Math.cos(pitch));
    // Settle onto the real window while sliding, then let the bay take over the framing.
    dir.lerp(windowCue.clone().sub(local).normalize(), smoothstep(t, 8.22, RECOGNIZE));
    dir.transformDirection(windowToCity).lerp(heroAim.clone().sub(pos).normalize(), smootherstep(t, PULL_BACK, 10.62)).normalize();
    const fov = lerp(roomFov, HERO_FOV, smoothstep(t, 9.84, end));
    return { pos, aim: pos.clone().addScaledVector(dir, 40), fov, local };
  }

  // If the landmark is unavailable, continue through the window behind hero.
  const u = (t - CROSS_WINDOW) / city.fly;
  const start = point(0, -city.clear).applyMatrix4(windowToCity);
  const outward = point(0, -1).transformDirection(windowToCity);
  const distance = start.distanceTo(heroPos);
  const departure = start.clone().addScaledVector(outward, Math.min(city.out * .7, distance * .32));
  const arrival = heroPos.clone().lerp(start, .36);
  const initialSlope = windowSpeed * city.fly / (3 * start.distanceTo(departure));
  const curve = new THREE.CubicBezierCurve3(start, departure, arrival, heroPos);
  const pos = curve.getPoint(u * u * (3 - 2 * u) + initialSlope * u * (1 - u) ** 2);
  const [outYaw, outPitch] = yawPitch(outward);
  const [heroYaw] = yawPitch(heroAim.clone().sub(heroPos));
  const [aimYaw, aimPitch] = yawPitch(heroAim.clone().sub(pos));
  const turn = smoothstep(u, .045, .79);
  const yaw = outYaw + turn * (angleDelta(outYaw, heroYaw) + angleDelta(heroYaw, aimYaw));
  const pitch = lerp(outPitch, aimPitch, turn);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const fov = lerp(roomFov, HERO_FOV, smoothstep(u, .52, 1));
  return { pos, aim: pos.clone().addScaledVector(dir, 40), fov };
}
