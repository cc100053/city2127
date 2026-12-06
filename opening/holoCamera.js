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

/** `side` 1 turns the look onto the bay to the left of the glass (the venue route); -1 mirrors that last turn to the right (the
 *  2027→2127 ride, rex 2026-12-05: out of the glass to the right, toward the guideway). */
export function holoRoomShot(t, atFuji = true, side = 1) {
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
    + (atFuji ? side * lookYaw(t) : 0);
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

// Big screen fly-out (rex 2026-12-02, option A, round 2): one take from the pad to the result. The result's light leaves the
// glass at `depart` (voteLights.js JOURNEY_AT), arcs over to its lot and lands at `land`; the camera leaves the glass at
// CROSS_WINDOW chasing it along the same arc, then settles onto the city's close-up for the hand-over at `end`, where the
// city's headline camera already is. rex: the lights must stay in view all the way to their lot, the camera with them.
// One generic arc for every lot (per-site checks wait for the 27 models, rex 2026-12-02); east of the exit pane it stays
// clear above Fuji's frame (`fuji`, the chassis bounds from the city), which the first generic route flew through.
const FLY_UP = new THREE.Vector3(0, 1, 0);
const FUJI_MARGIN = 25, CHASE_RISE = 3, CHASE_FLOOR = 15;
/** The camera's turn onto the light: from `depart` + LOOK_FROM to CROSS_WINDOW + LOOK_TO (s). */
const LOOK_FROM = .1, LOOK_TO = .3;
let resultPlan = null;

/** The arc, its timing and the poses along it. `site` / `shot` / `fuji` arrive from the city once the result plays. */
export function resultFlightPlan({ windowToCity, site, shot, heroPos, heroAim, roomFov, depart, land, end, fuji }) {
  const key = JSON.stringify([windowToCity.elements, site, shot, fuji, depart, land, end, roomFov]);
  if (resultPlan?.key === key) return resultPlan;
  const at = holoRoomShot(CROSS_WINDOW);
  const start = at.pos.clone().applyMatrix4(windowToCity);
  const outward = new THREE.Vector3(0, 0, -1).transformDirection(windowToCity);
  const goal = shot ? new THREE.Vector3(...shot.position) : heroPos.clone();
  const target = shot ? new THREE.Vector3(...shot.target) : heroAim.clone();
  const landing = site ? new THREE.Vector3(site[0], 6, site[1]) : target.clone();
  const distance = Math.hypot(landing.x - start.x, landing.z - start.z);
  // Clear of Fuji: past the pane's plane (into the building's side) every point stays over the frame's roof.
  const overFootprint = (p, margin) => fuji && p.x > start.x + 3 && p.x <= fuji.max[0] + margin && p.z >= fuji.min[2] - margin && p.z <= fuji.max[2] + margin;
  const overFuji = (p, margin) => !overFootprint(p, margin) || p.y > fuji.max[1] + margin;
  // Over the ground: out of the pane and up to cruise height, across (over Fuji's roof until past its far edge when the lot
  // lies beyond it), then down onto the lot.
  const ground = s => start.clone().lerp(landing, s);
  let leave = 0;
  for (let k = 0; k <= 100; k++) if (overFootprint(ground(k / 100), FUJI_MARGIN)) leave = k / 100;
  const over = Math.max(.45, leave), down = over + .55 * (1 - over);
  const arcAt = cruise => {
    const points = [start, start.clone().addScaledVector(outward, Math.max(20, .12 * distance)).setY(start.y + .6 * (cruise - start.y)),
      ground(Math.min(.3, over * .5)).setY(cruise), ground(over).setY(cruise), ground(down).setY(landing.y + .45 * (cruise - landing.y)), landing];
    const path = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    path.arcLengthDivisions = 600;
    return path;
  };
  let apex = Math.max(start.y, landing.y) + 20 + .08 * distance;
  if (leave > 0) apex = Math.max(apex, fuji.max[1] + FUJI_MARGIN + 10);
  let curve = arcAt(apex);
  const ease = (t0, t1, t) => { const x = THREE.MathUtils.clamp((t - t0) / (t1 - t0), 0, 1); return x * x * (3 - 2 * x); };
  const lag = CROSS_WINDOW - depart;
  const plan = { key, start, outward, goal, target, landing, depart, land, end, lag, roomFov, at,
    lightU: t => ease(depart, land, t), light: t => curve.getPointAt(ease(depart, land, t)),
    // The camera turns to the light from just after it leaves the glass, while still in the room (exitFrame in opening.js), so
    // the light never leaves the frame (rex 2026-12-02: it flew out of view until the camera caught up past the glass).
    lookWeight: t => smootherstep(t, depart + LOOK_FROM, CROSS_WINDOW + LOOK_TO) };
  plan.camera = t => {
    // Chase: the light's own arc, `lag` seconds behind it, a little above it once off the glass.
    const chase = curve.getPointAt(ease(depart, land, t - lag)).addScaledVector(FLY_UP, CHASE_RISE * smoothstep(t, CROSS_WINDOW, CROSS_WINDOW + .8));
    // Never down at the lot with the light: the camera stays over it and the close-up's height until it settles.
    chase.y = Math.max(chase.y, Math.max(landing.y, goal.y) + CHASE_FLOOR);
    const settle = smootherstep(t, land - .9, end);
    const pos = chase.lerp(goal, settle);
    const lit = t < land ? plan.light(t) : landing.clone();
    const look = lit.lerp(target, smootherstep(t, land - .6, end - .15));
    const dir = towards(at.dir.clone().transformDirection(windowToCity), look.clone().sub(pos), plan.lookWeight(t));
    const fov = lerp(roomFov, HERO_FOV, smoothstep(t, CROSS_WINDOW + .2, end - .3));
    return { pos, aim: pos.clone().addScaledVector(dir, Math.max(1, pos.distanceTo(look))), fov,
      local: pos.clone().applyMatrix4(windowToCity.clone().invert()) };
  };
  // Raise the arc until the light and the camera both pass over Fuji.
  for (let i = 0; i < 24; i++) {
    let clear = true;
    for (let k = 1; k <= 80 && clear; k++) {
      const t = depart + (end - depart) * k / 80;
      clear = overFuji(plan.light(t), FUJI_MARGIN) && (t < CROSS_WINDOW + .3 || overFuji(plan.camera(t).pos, FUJI_MARGIN));
    }
    if (clear) break;
    apex += 15; curve = arcAt(apex);
  }
  plan.apex = apex;
  resultPlan = plan;
  return plan;
}

/** World pose of the fly-out camera at t (CROSS_WINDOW ≤ t ≤ end). */
export function holoResultFlight(t, options) { return resultFlightPlan(options).camera(t); }

/** In the room before the glass (t < CROSS_WINDOW): the room route's view `dir` (world) turned toward the light at `lit`. */
export function resultFlightRoomAim(t, options, pos, dir, lit) {
  return towards(dir, lit.clone().sub(pos), resultFlightPlan(options).lookWeight(t));
}

/** Seconds over which the city's lights blend from the room lights' own run (voteLights.js) onto the planned arc. */
export const HANDOFF = .6;
/** Before `depart` the city draws the lights as they near the glass, the room canvas fading them out as they cross it. */
export const HANDOFF_LEAD = .3;
/** Room sprite brightness against the city's (voteLights.js 1.6 / flightFx.ts 2.4), so the hand-over keeps one brightness. */
const ROOM_LEVEL = 1.6 / 2.4;

/** The four vote lights out in the city at t: the result light on the arc (with `trail` earlier points), the other three
 *  peeling off it and fading, as in the opening demo. World metres; `level` 0–1.
 *  `handoff(t)` (voteLights.js voteLightHandoff): the room lights at t. rex 2026-12-02: the light must never vanish at the
 *  window, so the city takes each light over where the room drew it, at its size and brightness, as the room fades it at the
 *  glass, and moves it onto the planned arc over HANDOFF seconds. */
export function resultFlightLights(t, options, trail = 0, handoff = null) {
  const plan = resultFlightPlan(options), { depart } = plan;
  const side = new THREE.Vector3().crossVectors(plan.outward, FLY_UP).normalize();
  const peel = [[-1, .6], [1, .3], [.3, 1]];
  const planned = (i, time) => {
    if (!i) return { pos: plan.light(time), level: 1, size: 2.5 };
    const [across, up] = peel[i - 1], k = smoothstep(plan.lightU(time), .1, .55);
    return { pos: plan.light(time - .12 * i).addScaledVector(side, across * (1.5 + 30 * k)).addScaledVector(FLY_UP, up * (1 + 22 * k)),
      level: 1 - smoothstep(plan.lightU(time), .3, .6), size: 1.4 };
  };
  const room = new Map();
  const roomAt = time => { if (!room.has(time)) room.set(time, handoff(time)); return room.get(time); };
  const light = (i, time) => {
    const aim = planned(i, time);
    if (!handoff) return { ...aim, level: aim.level * smoothstep(time, depart, depart + .5) };
    if (time >= depart + HANDOFF) return aim;
    const from = roomAt(time)[i], k = smootherstep(time, depart, depart + HANDOFF);
    return { pos: from.pos.clone().lerp(aim.pos, k), size: lerp(from.size, aim.size, k),
      level: (1 - from.inside) * lerp(ROOM_LEVEL, aim.level, k) };
  };
  const start = handoff ? depart - HANDOFF_LEAD : depart;
  const lights = [0, 1, 2, 3].map(i => ({ ...light(i, t), trail: [] }));
  for (let k = 1; k <= trail; k++) {
    const back = t - k * .035;
    if (back < start) break;
    const ghost = light(0, back);
    lights[0].trail.push({ pos: ghost.pos, level: ghost.level * (1 - k / (trail + 1)) ** 1.5 });
  }
  return lights;
}

// Fly-out effects (rex 2026-12-02, picks 1–3), as shares of the flight past the glass: an air taxi crosses the camera's line of
// sight craftAhead metres in front at craftAt (with a small jolt as it passes), the drone swarm hovers beside the arc at
// swarmAt and parts round the camera, and the camera banks into its turns (zero again before the hand-over).
export const RESULT_FX = { craftAt: .18, craftAhead: 26, craftSpeed: 55, craftAbove: 2, swarmAt: .45, swarmBelow: 3, bank: .3 };
/** World-space plan of the fly-out effects at t (flightFx.ts draws it); `roll` (radians) banks the camera about its view. */
export function resultFlightFx(t, options) {
  const plan = resultFlightPlan(options), span = Math.max(.5, plan.end - CROSS_WINDOW);
  const x = THREE.MathUtils.clamp((t - CROSS_WINDOW) / span, 0, 1);
  const time = u => CROSS_WINDOW + THREE.MathUtils.clamp(u, 0, 1) * span;
  const at = u => plan.camera(time(u)).pos;
  const velocity = u => at(u + .01).sub(at(u - .01)).divideScalar(.02 * span);
  const flat = vel => Math.atan2(vel.x, vel.z);
  const here = velocity(x), speed = here.length();
  const forward = speed > 1e-3 ? here.clone().normalize() : plan.outward.clone();
  const later = velocity(Math.min(1, x + .04));
  const yawRate = Math.atan2(Math.sin(flat(later) - flat(here)), Math.cos(flat(later) - flat(here))) / (.04 * span);
  let roll = THREE.MathUtils.clamp(-.18 * yawRate, -RESULT_FX.bank, RESULT_FX.bank) * smoothstep(x, 0, .12) * (1 - smoothstep(x, .6, .9));
  // The taxi: crossing the view right to left, just in front of the camera and a little above its line of sight.
  const crossAt = time(RESULT_FX.craftAt);
  const view = plan.camera(crossAt), sight = view.aim.clone().sub(view.pos).normalize();
  const mark = view.pos.clone().addScaledVector(sight, RESULT_FX.craftAhead);
  const right = sight.clone().cross(FLY_UP).normalize();
  const craftDir = right.clone().negate().addScaledVector(sight, -.3).normalize();
  const since = t - (crossAt - .05);
  if (since > 0) roll += .025 * Math.exp(-since / .35) * Math.sin(since * 34);
  const swarm = at(RESULT_FX.swarmAt).addScaledVector(FLY_UP, -RESULT_FX.swarmBelow);
  return {
    x, speed, forward, roll,
    craft: { at: mark.addScaledVector(FLY_UP, RESULT_FX.craftAbove).toArray(), dir: craftDir.toArray(), time: crossAt, speed: RESULT_FX.craftSpeed },
    swarm: { center: swarm.toArray(), axis: velocity(RESULT_FX.swarmAt).normalize().toArray() },
  };
}
