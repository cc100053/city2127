import * as THREE from 'three';

const { degToRad, lerp, smoothstep, smootherstep } = THREE.MathUtils;
const START_GLIDE = 1.35;
const ACCELERATE = 1.45;
const CROSS_WINDOW = 7;
const WINDOW_AXIS = 1.02;
const HERO_FOV = 42;
const WINDOW_LOOK = 1.97; // seconds since crossing, on the default 4.5 s exterior flight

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

function easedTravel(time, start, length) {
  const x = THREE.MathUtils.clamp((time - start) / length, 0, 1);
  return length * (x ** 3 - x ** 4 / 2) + Math.max(0, time - start - length);
}

export function holoCityFlight(t, { windowToCity, city, heroPos, heroAim, roomFov, atFuji }) {
  const elapsed = t - CROSS_WINDOW;
  const u = THREE.MathUtils.clamp(elapsed / city.fly, 0, 1);
  const window = point(0, 0).applyMatrix4(windowToCity);
  const start = point(0, -city.clear).applyMatrix4(windowToCity);
  const outward = point(0, -1).transformDirection(windowToCity);
  const distance = start.distanceTo(heroPos);
  const departure = start.clone().addScaledVector(outward, Math.min(city.out * (atFuji ? .1 : .7), distance * .32));
  const arrival = heroPos.clone().lerp(start, .36);
  if (atFuji) {
    const lateral = point(1, 0).transformDirection(windowToCity);
    const side = lateral.dot(heroPos.clone().sub(start));
    arrival.copy(start).addScaledVector(lateral, side * .43).addScaledVector(outward, city.out * .22);
    arrival.y += city.rise * .08;
  }
  // Match the window's exit velocity, and reach the hero at rest.
  const initialSlope = windowSpeed * city.fly / (3 * start.distanceTo(departure));
  const curve = new THREE.CubicBezierCurve3(start, departure, arrival, heroPos);
  const positionAt = u => curve.getPoint(u * u * (3 - 2 * u) + initialSlope * u * (1 - u) ** 2);
  const pos = positionAt(u);

  const [outYaw, outPitch] = yawPitch(outward);
  const [heroYaw] = yawPitch(heroAim.clone().sub(heroPos));
  const [aimYaw, aimPitch] = yawPitch(heroAim.clone().sub(pos));
  let yaw, pitch;
  if (atFuji) {
    const [windowYaw, windowPitch] = yawPitch(window.sub(positionAt(WINDOW_LOOK / 4.5)));
    const lookTime = u * 4.5;
    // Integrate an eased angular velocity: accelerate through the side pass, coast, then ease into the window view.
    const turnTravel = time => easedTravel(time, 0, .72) - easedTravel(time, 1.77, .92);
    const turn = turnTravel(lookTime) / turnTravel(WINDOW_LOOK);
    const back = angleDelta(outYaw, heroYaw) + angleDelta(heroYaw, windowYaw);
    const hero = smoothstep(lookTime, WINDOW_LOOK, 3.67);
    yaw = outYaw + lerp(turn * back, angleDelta(outYaw, heroYaw) + angleDelta(heroYaw, aimYaw), hero);
    pitch = lerp(lerp(outPitch, windowPitch, smoothstep(lookTime, .55, WINDOW_LOOK)), aimPitch, hero);
  } else {
    const turn = smoothstep(u, .045, .79);
    yaw = outYaw + turn * (angleDelta(outYaw, heroYaw) + angleDelta(heroYaw, aimYaw));
    pitch = lerp(outPitch, aimPitch, turn);
  }
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const aim = u >= 1 ? heroAim.clone() : pos.clone().addScaledVector(dir, 40);
  const fov = lerp(roomFov, HERO_FOV, smoothstep(u, atFuji ? .55 : .52, 1));
  return { pos, aim, fov };
}
