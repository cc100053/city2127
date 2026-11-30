import * as THREE from 'three';

const { degToRad, lerp, smoothstep, smootherstep } = THREE.MathUtils;
const START_GLIDE = 1.35;
const ACCELERATE = 1.45;
const CROSS_WINDOW = 7;
const WINDOW_AXIS = 1.02;
const HERO_FOV = 42;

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

export function holoRoomShot(t) {
  const elapsed = Math.max(0, t - START_GLIDE);
  const ramp = Math.min(1, elapsed / ACCELERATE);
  // Integral of smoothstep velocity, followed by a constant-speed crossing.
  const distance = windowSpeed * (ACCELERATE * (ramp ** 3 - ramp ** 4 / 2) + Math.max(0, elapsed - ACCELERATE));
  const pos = distance < roomLength ? cameraCurve.getPoint(distance / roomLength) : point(0, windowDistance - distance);
  const height = lerp(HOLO_PATH.eye, HOLO_PATH.fly, smootherstep(t, 1.25, 3.95));
  pos.y = lerp(0, height, smootherstep(pos.z, .05, 2.3));

  // Clear the right-hand aisle, bring the amber frame into view, then ease onto its axis.
  const turn = smoothstep(t, 1.2, 4.95);
  const yaw = lerp(HOLO_PATH.look, 360, turn) + 30 * turn * (1 - smoothstep(t, 5.75, CROSS_WINDOW));
  const pitch = lerp(HOLO_PATH.pitch, 0, smoothstep(t, 1.2, 4.6));
  const dir = new THREE.Vector3(0, 0, -1).applyEuler(new THREE.Euler(degToRad(pitch), degToRad(yaw), 0, 'YXZ'));
  return { pos, dir, hole: smoothstep(t, 4.35, 6.05), roomAlpha: 1 - smoothstep(-pos.z, .5, 1.2) };
}

function yawPitch(dir) {
  return [Math.atan2(dir.x, dir.z), Math.atan2(dir.y, Math.hypot(dir.x, dir.z))];
}

function angleDelta(from, to) {
  return Math.atan2(Math.sin(to - from), Math.cos(to - from));
}

export function holoCityFlight(t, { windowToCity, city, heroPos, heroAim, roomFov, atFuji }) {
  const elapsed = t - CROSS_WINDOW;
  const u = THREE.MathUtils.clamp(elapsed / city.fly, 0, 1);
  const start = point(0, -city.clear).applyMatrix4(windowToCity);
  const outward = point(0, -1).transformDirection(windowToCity);
  const distance = start.distanceTo(heroPos);
  const departure = start.clone().addScaledVector(outward, Math.min(city.out * .7, distance * .32));
  const arrival = heroPos.clone().lerp(start, .36);
  if (atFuji) {
    arrival.x = lerp(heroPos.x, start.x, .13);
    arrival.y = heroPos.y + city.rise * .28;
  }
  // Match the window's exit velocity, and reach the hero at rest.
  const initialSlope = windowSpeed * city.fly / (3 * start.distanceTo(departure));
  const progress = u * u * (3 - 2 * u) + initialSlope * u * (1 - u) ** 2;
  const pos = start.multiplyScalar((1 - progress) ** 3)
    .addScaledVector(departure, 3 * progress * (1 - progress) ** 2)
    .addScaledVector(arrival, 3 * progress ** 2 * (1 - progress))
    .addScaledVector(heroPos, progress ** 3);

  const [outYaw, outPitch] = yawPitch(outward);
  const [heroYaw] = yawPitch(heroAim.clone().sub(heroPos));
  const [aimYaw, aimPitch] = yawPitch(heroAim.clone().sub(pos));
  const turn = smoothstep(u, .045, .79);
  const yaw = outYaw + turn * (angleDelta(outYaw, heroYaw) + angleDelta(heroYaw, aimYaw));
  const pitch = lerp(outPitch, aimPitch, turn);
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const aim = turn === 1 ? heroAim.clone() : pos.clone().addScaledVector(dir, lerp(40, pos.distanceTo(heroAim), turn));
  const fov = lerp(roomFov, HERO_FOV, smoothstep(u, .52, 1));
  return { pos, aim, fov };
}
