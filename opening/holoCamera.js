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
// City hero → HAL223 eye level in one move through the same Fuji pane that R5 leaves by.
// The pane lights while the hero holds, the push starts at ARRIVAL_PUSH, the camera crosses the glass
// at ARRIVAL_CROSS and comes to rest on R5's opening pose at ARRIVAL_LAND.
export const ARRIVAL_PUSH = .5;
export const ARRIVAL_CROSS = 2.75;
export const ARRIVAL_LAND = 4;
export const ARRIVAL_DURATION = 5;
// R5 continues from this pose, after its own sweep has finished.
export const ARRIVAL_ROOM_TIME = .6;

// World metres, measured on the lower curtain-wall row of Fuji's west wing.
// Local +X follows the row toward the bay; 0 is the clear route through the glass.
export const FUJI_EXIT = {
  point: [-50.999, 143, 59.83],
  outward: [-1, 0, 0],
  bounds: { left: -4.31, right: 1.31, bottom: -2.24, top: 5.99 },
  bay: 5.956875,
};

// Window-local arrival route: square on to the pane for the last ARRIVAL_SQUARE metres, high in the
// opening, over the HAL227/225 backboards, then down onto the guest's eye.
const ARRIVAL_ENTRY = new THREE.Vector3(0, 1.4, 0);
const ARRIVAL_SQUARE = 26;
const ARRIVAL_CREST = [new THREE.Vector3(0, 1.4, 3.6), new THREE.Vector3(.8, .55, 7)];
// The exponential push behaves as if ARRIVAL_TAIL metres remained at the glass; with ARRIVAL_EXIT_RATE
// (dq/dx at the glass) this sets the crossing speed, which the indoor ease-out continues.
const ARRIVAL_TAIL = 12;
const ARRIVAL_EXIT_RATE = 1;
let arrival = null;

function arrivalRoute(windowToCity, cityToWindow, heroPos, heroAim) {
  const key = windowToCity.elements.join();
  if (arrival?.key === key) return arrival;
  const land = holoRoomShot(ARRIVAL_ROOM_TIME, true);
  // R5's opening ray meets the HAL223 desk here; the arrival keeps it framed after the glass.
  const focus = land.pos.clone().addScaledVector(land.dir, 2.42);
  const hero = heroPos.clone().applyMatrix4(cityToWindow);
  const heroDir = heroAim.clone().sub(heroPos).transformDirection(cityToWindow);
  const square = ARRIVAL_ENTRY.clone().setZ(-ARRIVAL_SQUARE);
  const reach = hero.distanceTo(square);
  // Leave along the hero's own line of sight, then swing round onto the pane's normal.
  const outside = new THREE.CubicBezierCurve3(hero, hero.clone().addScaledVector(heroDir, reach * .3),
    square.clone().setZ(-ARRIVAL_SQUARE - reach * .38), square);
  const inside = new THREE.CubicBezierCurve3(ARRIVAL_ENTRY, ...ARRIVAL_CREST, land.pos);
  outside.arcLengthDivisions = 4000;
  inside.arcLengthDivisions = 1000;
  const outsideLength = outside.getLength() + ARRIVAL_SQUARE;
  const insideLength = inside.getLength();
  const span = ARRIVAL_CROSS - ARRIVAL_PUSH, rate = Math.log((outsideLength + ARRIVAL_TAIL) / ARRIVAL_TAIL);
  // Speed and acceleration of the exponential push as it reaches the glass.
  const exitSpeed = ARRIVAL_TAIL * rate * ARRIVAL_EXIT_RATE / span;
  const exitAccel = -ARRIVAL_TAIL * (rate * ARRIVAL_EXIT_RATE / span) ** 2 + ARRIVAL_TAIL * rate * (4 * ARRIVAL_EXIT_RATE - 6) / span ** 2;
  arrival = {
    key, land, focus, outside, inside, square, outsideLength, insideLength, rate, exitSpeed, exitAccel,
    heroAim: heroAim.clone().applyMatrix4(cityToWindow),
  };
  return arrival;
}

// Cubic with q(0)=0, q'(0)=0, q(1)=1, q'(1)=ARRIVAL_EXIT_RATE.
const pushCurve = x => (ARRIVAL_EXIT_RATE - 2) * x ** 3 + (3 - ARRIVAL_EXIT_RATE) * x ** 2;
// Quintic Hermite from (0, v0, a0) to (length, 0, 0), all over unit time.
function easeOutQuintic(u, v0, a0, length) {
  const u3 = u ** 3, u4 = u3 * u, u5 = u4 * u;
  return v0 * (u - 6 * u3 + 8 * u4 - 3 * u5) + a0 * (u * u / 2 - 1.5 * u3 + 1.5 * u4 - u5 / 2)
    + length * (10 * u3 - 15 * u4 + 6 * u5);
}

/** Metres travelled along the arrival route at time t. */
function arrivalTravel(t, route) {
  const { outsideLength, insideLength, rate, exitSpeed, exitAccel } = route;
  if (t <= ARRIVAL_PUSH) return 0;
  if (t < ARRIVAL_CROSS) {
    // Exponential in remaining distance: the pane grows at a steady rate instead of crawling at the end.
    const remaining = ARRIVAL_TAIL * Math.exp(rate * (1 - pushCurve((t - ARRIVAL_PUSH) / (ARRIVAL_CROSS - ARRIVAL_PUSH))));
    return outsideLength + ARRIVAL_TAIL - remaining;
  }
  if (t >= ARRIVAL_LAND) return outsideLength + insideLength;
  const span = ARRIVAL_LAND - ARRIVAL_CROSS;
  return outsideLength + easeOutQuintic((t - ARRIVAL_CROSS) / span, exitSpeed * span, exitAccel * span * span, insideLength);
}

function towards(from, to, weight) {
  const orient = dir => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(new THREE.Vector3(), dir, THREE.Object3D.DEFAULT_UP));
  return new THREE.Vector3(0, 0, -1).applyQuaternion(orient(from).slerp(orient(to), weight));
}

/** Window-local and city pose of the arrival at time t (seconds from the hero hold). */
export function holoArrivalShot(t, { windowToCity, cityToWindow, heroPos, heroAim }) {
  const route = arrivalRoute(windowToCity, cityToWindow, heroPos, heroAim);
  const { land, focus, outside, inside, square, outsideLength, insideLength } = route;
  let local, dir;
  if (t >= ARRIVAL_LAND) {
    local = land.pos.clone();
    dir = land.dir.clone();
  } else {
    const travel = arrivalTravel(t, route);
    const curved = outsideLength - ARRIVAL_SQUARE;
    if (travel < curved) local = outside.getPointAt(travel / curved);
    else if (travel < outsideLength) local = square.clone().lerp(ARRIVAL_ENTRY, (travel - curved) / ARRIVAL_SQUARE);
    else local = inside.getPointAt(Math.min(1, (travel - outsideLength) / insideLength));
    // Hand the hero's line of sight over to the desk behind the lit pane before the turn onto its normal.
    // Over the booth crest the gaze rises a little to show the room, then settles back on the desk.
    const lifted = focus.clone().setY(focus.y + .8 * smoothstep(t, 2.5, 2.95) * (1 - smoothstep(t, 3.05, 3.75)));
    dir = towards(route.heroAim.clone().sub(local), lifted.sub(local), smootherstep(t, ARRIVAL_PUSH - .2, 1.9));
  }
  const pos = local.clone().applyMatrix4(windowToCity);
  const aim = pos.clone().addScaledVector(dir.clone().transformDirection(windowToCity), 40);
  const fov = lerp(HERO_FOV, HOLO_PATH.fov, smootherstep(t, 2.2, ARRIVAL_LAND - .25));
  return { pos, aim, fov, local, dir, roomAlpha: 1 };
}

/** Shared hologram state for the room canvas and its copy behind Fuji's pane. */
export function holoArrivalReveal(t) {
  // rex 2026-12-02: no teal light field, iris, ripple, halo or rim. The pane is plain glass onto the venue
  // from the first frame, so the camera flies straight from the hero into the window as the scene stands.
  // The room scan still starts at the pane, shows its near bays through the glass, then runs ahead of the
  // camera and lights HAL223 as it comes over the booth crest.
  const radius = 10 * smoothstep(t, .55, 2.6) + 8 * smoothstep(t, 2.6, 3.25) + 28 * smoothstep(t, 3.1, ARRIVAL_DURATION - .4);
  return { origin: ARRIVAL_ENTRY.toArray(), radius, field: 1, open: 1, ripple: 0, halo: 0, rim: 0 };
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

// Big screen fly-out (rex 2026-12-02, option A): one take from the pad to the result. Past the glass the camera does not
// look back or return to hero: it rises clear of Fuji and comes down onto the result's close-up along that shot's own line of
// sight, arriving at rest as the city's headline camera reaches it (`end`), so the city takes over without a cut.
// `shot` is the city's close-up ({ position, target }, world metres) or null (no close-up: hero). Generic for every lot;
// per-site route checks wait for the full 27 models (rex 2026-12-02).
const RESULT_RISE = .15, RESULT_CLEAR = 45;   // apex over the higher end: a share of the straight distance plus a margin (clears Fuji's roof on the way back east)
export function holoResultFlight(t, { windowToCity, shot, heroPos, heroAim, roomFov, end }) {
  const at = holoRoomShot(CROSS_WINDOW);
  const start = at.pos.clone().applyMatrix4(windowToCity);
  const outward = new THREE.Vector3(0, 0, -1).transformDirection(windowToCity);
  const goal = shot ? new THREE.Vector3(...shot.position) : heroPos.clone();
  const target = shot ? new THREE.Vector3(...shot.target) : heroAim.clone();
  const span = Math.max(.5, end - CROSS_WINDOW), x = THREE.MathUtils.clamp((t - CROSS_WINDOW) / span, 0, 1);
  const distance = start.distanceTo(goal), apex = Math.max(start.y, goal.y) + RESULT_CLEAR + RESULT_RISE * distance;
  const view = target.clone().sub(goal).normalize();
  const leave = start.clone().addScaledVector(outward, .3 * distance).setY(apex);
  const approach = goal.clone().addScaledVector(view, -.35 * distance).setY(Math.max(goal.y, apex * .8));
  const curve = new THREE.CubicBezierCurve3(start, leave, approach, goal);
  // Leave the glass at the room's crossing speed, ease to rest on the close-up.
  const initialSlope = THREE.MathUtils.clamp(windowSpeed * span / (3 * start.distanceTo(leave)), 0, 3);
  const pos = curve.getPoint(Math.min(1, x * x * (3 - 2 * x) + initialSlope * x * (1 - x) ** 2));
  const ahead = at.dir.clone().transformDirection(windowToCity);
  const dir = towards(ahead, target.clone().sub(pos), smootherstep(x, .05, .6));
  const fov = lerp(roomFov, HERO_FOV, smoothstep(x, .1, .9));
  return { pos, aim: pos.clone().addScaledVector(dir, pos.distanceTo(target)), fov, local: pos.clone().applyMatrix4(windowToCity.clone().invert()) };
}

// Fly-out effects (rex 2026-12-02, picks 1–3), as shares of the flight past the glass: an air taxi crosses the camera's line of
// sight craftAhead metres in front at craftAt (with a small jolt as it passes), the drone swarm
// hovers on the path at SWARM_AT and parts round it, and the camera banks into its turns (zero again before the hand-over).
export const RESULT_FX = { craftAt: .16, craftAhead: 26, craftSpeed: 55, craftAbove: 2, swarmAt: .36, swarmBelow: 3, bank: .3 };
const _up = new THREE.Vector3(0, 1, 0);
/** World-space plan of the fly-out effects at t (flightFx.ts draws it); `roll` (radians) banks the camera about its view. */
export function resultFlightFx(t, options) {
  const span = Math.max(.5, options.end - CROSS_WINDOW);
  const x = THREE.MathUtils.clamp((t - CROSS_WINDOW) / span, 0, 1);
  const at = u => holoResultFlight(CROSS_WINDOW + THREE.MathUtils.clamp(u, 0, 1) * span, options).pos;
  const velocity = u => at(u + .01).sub(at(u - .01)).divideScalar(.02 * span);
  const flat = vel => Math.atan2(vel.x, vel.z);
  const here = velocity(x), speed = here.length();
  const forward = speed > 1e-3 ? here.clone().normalize() : new THREE.Vector3(0, 0, -1).transformDirection(options.windowToCity);
  // Bank: roll into the turn, in proportion to the yaw rate, faded in off the glass and out before the close-up.
  const later = velocity(Math.min(1, x + .04));
  const yawRate = Math.atan2(Math.sin(flat(later) - flat(here)), Math.cos(flat(later) - flat(here))) / (.04 * span);
  let roll = THREE.MathUtils.clamp(-.18 * yawRate, -RESULT_FX.bank, RESULT_FX.bank) * smoothstep(x, 0, .12) * (1 - smoothstep(x, .6, .9));
  // The taxi: crossing the view right to left, just in front of the camera and a little above its line of sight.
  const crossAt = CROSS_WINDOW + RESULT_FX.craftAt * span;
  const view = holoResultFlight(crossAt, options), sight = view.aim.clone().sub(view.pos).normalize();
  const mark = view.pos.clone().addScaledVector(sight, RESULT_FX.craftAhead);
  const right = sight.clone().cross(_up).normalize();
  const craftDir = right.clone().negate().addScaledVector(sight, -.3).normalize();
  // The jolt as the camera flies through its wake.
  const since = t - (crossAt - .05);
  if (since > 0) roll += .025 * Math.exp(-since / .35) * Math.sin(since * 34);
  const swarm = at(RESULT_FX.swarmAt).addScaledVector(_up, -RESULT_FX.swarmBelow);
  return {
    x, speed, forward, roll,
    craft: { at: mark.addScaledVector(_up, RESULT_FX.craftAbove).toArray(), dir: craftDir.toArray(), time: crossAt, speed: RESULT_FX.craftSpeed },
    swarm: { center: swarm.toArray(), axis: velocity(RESULT_FX.swarmAt).normalize().toArray() },
  };
}
