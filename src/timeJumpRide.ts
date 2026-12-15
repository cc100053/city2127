// 2027→2127 sample, part (d): the 18 s ride out of HAL223 (a flight that always travels forward, its gaze a camera operator's, one
// subject at a time, no shake; its rhythm after a reference flight: slow on subjects, fast between them, a long landing). Out of the
// glass it turns right on one smooth swell of speed and dives in behind and left of a train heading north-east on the guideway, the
// giant loop already up ahead (0–3.6 s), looks over to the Fuji TV sphere (4.7–5 s), swings round under the arch onto the loop's axis
// and all but hangs there, the loop filling the frame (7.7–9.7 s, the slowest beat), goes through its centre (10.7 s), climbs left over
// the north bay past the sky ring's north transfer berth, the loop and Fuji TV under it (12.6–13.4 s), then eases out for 3.6 s onto
// the idle sweep's arc into hero, which drifts on.
import * as T from 'three';
import { HERO_SETTLED_POSITION, HERO_TARGET } from './heroCamera.ts';
import { guidewayTracks } from './layout.ts';

export const RIDE = 18;
type Key = readonly [number, number, number, number];
type At = readonly [number, number, number];
const up = new T.Vector3(0, 1, 0);

// rex 2026-12-05, no jump cut at the glass: the ride starts where the venue's route leaves the camera at the crossing (the host's
// cityShot at CROSS_WINDOW with the time jump's right-hand turn, holoRoomShot side −1, measured): its position, drift, gaze, turn
// and fov; the dive takes over from there in about a second.
// ponytail: measured from opening/holoCamera.js's route; re-measure if that route changes.
const EXIT = { at: [-51, 143, 59.8], velocity: [-3, 0, 0], yaw: T.MathUtils.degToRad(-113.1), turn: T.MathUtils.degToRad(-82), fov: 64 } as const;
const HAND_OVER = 1;
const WINDOW: Key = [0, ...EXIT.at]; // just out of HAL223's pane (voteJourney.ts HAL223_WINDOW)

// Track 1 of the guideway carries trains south-west → north-east, the way the ride runs; the camera flies `SIDE` m to the left of
// it (north-west, so a look back right at Fuji has the train in front of it) and `LIFT` m above.
const track = new T.CatmullRomCurve3(guidewayTracks[1].map(p => new T.Vector3(...p)));
const trackLength = track.getLength();
const nearest = (x: number, z: number) => {
  let best = 0, gap = Infinity;
  for (let i = 0; i <= 2000; i++) {
    const p = track.getPointAt(i / 2000), d = Math.hypot(p.x - x, p.z - z);
    if (d < gap) { gap = d; best = i / 2000; }
  }
  return best * trackLength;
};
/** Point `side` m to the right of travel (+s) and `lift` m above the track at arc length `s`. */
function onTrack(s: number, side: number, lift: number, out = new T.Vector3()) {
  const u = T.MathUtils.clamp(s / trackLength, 0, 1), tangent = track.getTangentAt(u);
  const right = new T.Vector3().crossVectors(tangent, up).normalize();
  return out.copy(track.getPointAt(u)).addScaledVector(right, side).addScaledVector(up, lift);
}
const RUN = [2.5, 5.2] as const, S_IN = nearest(-140, 15), S_OUT = nearest(-50, -45), SIDE = -26, LIFT = 26;
const camS = (t: number) => S_IN + (S_OUT - S_IN) * (t - RUN[0]) / (RUN[1] - RUN[0]);
const trackKey = (t: number): Key => { const p = onTrack(camS(t), SIDE, LIFT); return [t, p.x, p.y, p.z]; };
/** The train: its lead car draws level with the camera at `meet` s; cars every `gap` m behind it. */
export const TRAIN = { meet: 9.2, speed: 31, cars: 6, gap: 10 } as const;
export const trainLead = (t: number) => camS(TRAIN.meet) + TRAIN.speed * (t - TRAIN.meet);
export const trainCar = (t: number, car: number, out = new T.Vector3()) => onTrack(trainLead(t) - car * TRAIN.gap, 0, 0, out);
/** The Fuji TV sphere (layout.ts civicAt([-18, 100, 23])), which the race looks back at. */
const SPHERE = new T.Vector3(14, 135, 69);
/** The giant loop (ring-body-2127, megaFootprints RING): its centre and its axis (+s east-north-east); the ride dives through westward. */
export const LOOP = { centre: [95, 90, -195] as const, through: [.949, 0, -.315] as const };
const loopAt = (s: number, y: number): At => [LOOP.centre[0] + LOOP.through[0] * s, y, LOOP.centre[2] + LOOP.through[2] * s];

/** Hero never stands still (rex 2026-12-06: the ride landed and froze): the landing hands over to a slow turn round the hero aim, the way
 *  the idle screen sweeps. °/s; the pose `e` s after the landing. */
const DRIFT_YAW = .55;
export function heroDrift(e: number): [number, number, number] {
  const p = new T.Vector3(...HERO_SETTLED_POSITION).sub(new T.Vector3(...HERO_TARGET)).applyAxisAngle(up, T.MathUtils.degToRad(DRIFT_YAW * e));
  return [p.x + HERO_TARGET[0], HERO_SETTLED_POSITION[1], p.z + HERO_TARGET[2]];
}
const DRIFT_SPEED = new T.Vector3(...heroDrift(.5)).distanceTo(new T.Vector3(...heroDrift(-.5)));
/** The course's direction into hero, in metres per knot (the shape's speed there, not the camera's). */
const DRIFT = new T.Vector3(...heroDrift(.5)).sub(new T.Vector3(...heroDrift(-.5))).normalize().multiplyScalar(70).toArray();
/** Hero turned `yaw`° back along the idle sweep's arc (opening/idleOrbit.js turns the same way), `scale` × its distance, at height y. */
const heroArc = (yaw: number, scale: number, y: number): At => {
  const p = new T.Vector3(...HERO_SETTLED_POSITION).sub(new T.Vector3(...HERO_TARGET)).applyAxisAngle(up, T.MathUtils.degToRad(yaw)).multiplyScalar(scale);
  return [p.x + HERO_TARGET[0], y, p.z + HERO_TARGET[2]];
};
/** Past the chase only the places matter: PACE sets the speed along them. */
const AFTER: At[] = [
  // Off the track in one left-hand sweep onto the loop's axis, the Fuji TV sphere off the right shoulder, under the arch.
  [-74, 50, -98], loopAt(-160, 72), loopAt(-110, 83), loopAt(0, 90),
  // Left out of the loop in one climbing turn, out from under the sky ring and up past its north transfer berth at deck height.
  [152, 92, -220], [190, 110, -290], [176, 146, -378], [108, 186, -456], [8, 214, -512],
  // West over the bay, round the city on the idle sweep's own arc into hero.
  [-110, 227, -550], [-245, 230, -585], heroArc(-13, .86, 230), heroArc(-5, .955, 230), heroArc(0, 1, HERO_SETTLED_POSITION[1]),
];
// Clearances from the city's top-down height maps for all three option sets (~/city2127-evidence/tj-camera/route/heights-*.json).
const KEYS: Key[] = [
  // Right out of the glass, round over Q03 and down behind the train, to its left.
  WINDOW, [1, -118, 112, 46], [1.8, -168, 66, 8],
  // The chase: behind and left of the train, slowly closing on it.
  trackKey(RUN[0]), trackKey(3.4), trackKey(4.3), trackKey(RUN[1]),
];
// Knots past the chase: centripetal (√ chord), so the curve neither loops nor overshoots between uneven gaps.
for (const at of AFTER) {
  const [knot, ...from] = KEYS[KEYS.length - 1];
  KEYS.push([knot + .15 * Math.sqrt(Math.hypot(at[0] - from[0], at[1] - from[1], at[2] - from[2])), ...at]);
}
const LAST = KEYS[KEYS.length - 1][0], knotOf = (after: number) => KEYS[KEYS.length - AFTER.length + after][0];

/** Non-uniform Catmull-Rom (Hermite with knot-scaled tangents) through KEYS: the course's shape. `k` is a knot, not a time. */
function keyed(k: number, out = new T.Vector3()) {
  k = T.MathUtils.clamp(k, 0, LAST);
  let i = 0;
  while (i < KEYS.length - 2 && k > KEYS[i + 1][0]) i++;
  const key = (j: number) => KEYS[T.MathUtils.clamp(j, 0, KEYS.length - 1)];
  const [t0, ...p0] = key(i), [t1, ...p1] = key(i + 1), dt = t1 - t0, u = (k - t0) / dt;
  const tangent = (j: number, axis: number) => {
    if (j === 0) return EXIT.velocity[axis] * dt;
    // Into hero along the idle sweep's arc, level.
    if (j === KEYS.length - 1) return DRIFT[axis] * dt;
    const a = key(j - 1), b = key(j + 1);
    return (b[axis + 1] - a[axis + 1]) / Math.max(1e-3, b[0] - a[0]) * dt;
  };
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1, h10 = u ** 3 - 2 * u ** 2 + u, h01 = -2 * u ** 3 + 3 * u ** 2, h11 = u ** 3 - u ** 2;
  return out.set(...([0, 1, 2].map(a => h00 * p0[a] + h10 * tangent(i, a) + h01 * p1[a] + h11 * tangent(i + 1, a)) as [number, number, number]));
}
/** Metres along the course by knot, and back. */
const ARC = (() => {
  const n = 12000, at = new Float64Array(n + 1), prev = keyed(0), p = new T.Vector3();
  for (let i = 1; i <= n; i++) { keyed(LAST * i / n, p); at[i] = at[i - 1] + p.distanceTo(prev); prev.copy(p); }
  return { n, at, of: (knot: number) => { const x = T.MathUtils.clamp(knot / LAST, 0, 1) * n, i = Math.min(n - 1, Math.floor(x)); return at[i] + (at[i + 1] - at[i]) * (x - i); } };
})();

// Out of the glass the keys alone surge from the room's 3 m/s to 100 m/s in half a second, ease off and surge again (rex 2026-12-06:
// a jump as the lights leave the window). Up to the chase the camera runs the same course on one smooth swell instead: from the
// room's pace, no kick (zero acceleration at the glass), up and back down to the chase's pace at RUN[0], the same distance covered.
const CHASE = keyed(RUN[0] + .01).distanceTo(keyed(RUN[0] - .01)) / .02;
const launched = (t: number) => {
  const end = RUN[0], u = t / end, v0 = Math.hypot(...EXIT.velocity), swell = (ARC.of(end) - v0 * end - (CHASE - v0) * end / 2) / (end / 2);
  return v0 * t + (CHASE - v0) * end * (u ** 3 - u ** 4 / 2) + swell * (t / 2 - end / (4 * Math.PI) * Math.sin(2 * Math.PI * u));
};
// From the chase on the speed has its own rhythm (rex 2026-12-06, the reference flight: slow on subjects, fast between them, a long
// landing): [time, metres along the course, m/s], a cubic between each two.
const LAND = 3.6, CRUISE = 235, HERO_M = ARC.of(LAST);
/** The landing's speed falls as (1 − u)² to the drift: no acceleration left at hero, so it settles instead of stopping. */
const LANDING_M = DRIFT_SPEED * LAND + (CRUISE - DRIFT_SPEED) * LAND / 3;
const PACE: readonly (readonly [number, number, number])[] = [
  [RUN[0], ARC.of(RUN[0]), CHASE], [3.6, ARC.of(3.6), 41],
  // Round under the arch onto the loop's axis, then 2 s at 11–17 m/s from 95 to 68 m short of it, where the loop frames the
  // picture (its garden is so busy that anything faster reads as the ride's wildest beat); through the centre (10.7 s) on the way back up.
  [6.2, ARC.of(knotOf(3)) - 160, 48], [7.7, ARC.of(knotOf(3)) - 95, 11], [9.7, ARC.of(knotOf(3)) - 68, 17], [10.7, ARC.of(knotOf(3)), 85],
  [RIDE - LAND, HERO_M - LANDING_M, CRUISE], [RIDE, HERO_M, DRIFT_SPEED],
];
function travelled(t: number) {
  if (t <= 0) return 0;
  if (t < RUN[0]) return launched(t);
  if (t >= RIDE) return HERO_M;
  const i = PACE.findIndex(([at]) => at > t) - 1, [t0, s0, v0] = PACE[i], [t1, s1, v1] = PACE[i + 1], dt = t1 - t0, u = (t - t0) / dt;
  return (2 * u ** 3 - 3 * u ** 2 + 1) * s0 + (u ** 3 - 2 * u ** 2 + u) * dt * v0 + (3 * u ** 2 - 2 * u ** 3) * s1 + (u ** 3 - u ** 2) * dt * v1;
}
/** The course at t. Past hero it drifts on (heroDrift), so nothing that looks a little ahead sees a wall. */
function path(t: number, out = new T.Vector3()) {
  if (t >= RIDE) return out.set(...heroDrift(t - RIDE));
  const s = travelled(t), { at, n } = ARC;
  let lo = 0, hi = n;
  while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (at[mid] < s) lo = mid; else hi = mid; }
  return keyed(LAST * (lo + (s - at[lo]) / Math.max(1e-9, at[hi] - at[lo])) / n, out);
}

const smooth = (a: number, b: number, x: number) => T.MathUtils.smoothstep(x, a, b);
/** The airship (60 m, the Q09-C shelf's model) crosses the sky framed by the giant loop, right to left, while the ride hangs before it:
 *  `at` s it is on the loop's axis, `beyond` m past the centre at height `y`; nose `toward`° round to the camera. rex 2026-12-08:
 *  for every guest, also one who chose Q09-C. */
export const AIRSHIP = { at: 9.8, beyond: 170, y: 166, speed: 22, toward: 14 } as const;
const SHIP_WAY = new T.Vector3(LOOP.through[2], 0, -LOOP.through[0]).applyAxisAngle(up, T.MathUtils.degToRad(AIRSHIP.toward));
export function airshipAt(t: number, out = new T.Vector3()) {
  return out.set(...loopAt(AIRSHIP.beyond, AIRSHIP.y)).addScaledVector(SHIP_WAY, (t - AIRSHIP.at) * AIRSHIP.speed);
}
/** The ride's own traffic leaves, and the scheduled trains come back, while the gaze is out over the bay: none of it in the frame. */
export const TRAFFIC_OUT = 12;
/** Drawn only around their own beat: past it the train is under and behind the camera, before it the airship is still 2027 (all cut). */
export const TRAIN_SHOWN = 5;
const SHIP_SHOWN = 7.2;

export type RidePose = { position: [number, number, number]; target: [number, number, number]; up: [number, number, number]; fov: number;
  /** 0–1: the run's speed, for the host's speed lines. */ speed: number };

/** The course without the gaze swings: where the camera is at t and the way it travels (unit). */
export function rideCourse(t: number) {
  const position = path(t), ahead = path(t + .6).sub(path(t - .3));
  if (ahead.lengthSq() < 1) ahead.set(1, 0, -.75);
  return { position, ahead: ahead.normalize() };
}
const velocity = (t: number) => path(t + .05).sub(path(t - .05)).divideScalar(.1);

/** The travel direction a little ahead, its pitch kept within ~25° below and ~8° above the horizon (dives read as passing buildings,
 *  climbs as the city falling away, not the sky: at most 2° up). */
function aheadGaze(t: number) {
  const ahead = path(t + 1.4).sub(path(t - .4)).normalize();
  const pitch = T.MathUtils.clamp(ahead.y, -.42, .04), flat = Math.hypot(ahead.x, ahead.z) || 1, k = Math.sqrt(1 - pitch ** 2) / flat;
  return ahead.set(ahead.x * k, pitch, ahead.z * k);
}
/** Out of the glass: the venue route's level turn, carried on. */
function exitGaze(t: number) {
  const u = Math.min(t, HAND_OVER), yaw = EXIT.yaw + EXIT.turn * u * (1 - u / (2 * HAND_OVER));
  return new T.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
}
const smoother = (x: number) => { x = T.MathUtils.clamp(x, 0, 1); return x * x * (3 - 2 * x); };
/** Great-circle blend of two unit directions. */
function slerpDir(a: T.Vector3, b: T.Vector3, u: number) {
  const angle = a.angleTo(b);
  if (angle < 1e-4) return a.clone();
  const s = Math.sin(angle);
  return a.clone().multiplyScalar(Math.sin((1 - u) * angle) / s).addScaledVector(b, Math.sin(u * angle) / s).normalize();
}
/** The sky ring's north transfer berth. */
const BERTH = new T.Vector3(-40, 252, -394);
type Subject = 'exit' | 'ahead' | 'hero' | keyof typeof SUBJECTS;
const along = (k: number, a: T.Vector3, b: T.Vector3) => a.clone().lerp(b, k);
const LOOP_AT = new T.Vector3(...LOOP.centre), LOOP_AXIS = new T.Vector3(...LOOP.through);
const SUBJECTS = {
  /** The dive and the chase: the train low on the right, its track running to the loop in the upper left, the next subject already there. */
  run: (t: number) => along(.4, trainCar(t, 0), LOOP_AT.clone().setY(10)),
  sphere: () => SPHERE,
  /** Down the loop's axis, far past it: the loop stands still in the frame while the camera passes through. */
  loop: () => LOOP_AT.clone().addScaledVector(LOOP_AXIS, 400),
  /** Past the sky ring's north transfer berth: the berth in the upper frame, the loop and Fuji TV under it. */
  berth: () => along(.5, along(.45, LOOP_AT, SPHERE), BERTH),
};
/** [time, subject]: held between two equal subjects, handed over between two different ones. */
const AIMS: readonly (readonly [number, Subject])[] = [
  [0, 'exit'], [2.3, 'run'], [3.3, 'run'], [4.7, 'sphere'], [4.8, 'sphere'], [7.9, 'loop'], [10.4, 'loop'], [12, 'ahead'],
  [14, 'berth'], [14.1, 'berth'], [16, 'hero'], [RIDE, 'hero'],
];

/** The camera at ride time t. */
export function ridePose(t: number): RidePose {
  const position = path(t), hero = new T.Vector3(...HERO_TARGET);
  // The gaze is a camera operator's, not a stack of head turns (rex 2026-12-06: v4's turns whipped and flipped): one subject at a
  // time, held, and an eased hand-over to the next, so it never pans faster than about 110°/s.
  const toward = (at: T.Vector3) => at.clone().sub(position).normalize();
  let aim = 0; while (aim < AIMS.length - 1 && AIMS[aim + 1][0] <= t) aim++;
  const [t0, from] = AIMS[Math.max(0, aim)], [t1, to] = AIMS[Math.min(AIMS.length - 1, aim + 1)];
  const gaze = (subject: Subject) => subject === 'exit' ? exitGaze(t) : subject === 'ahead' ? aheadGaze(t) : toward(subject === 'hero' ? hero : SUBJECTS[subject](t));
  const u = from === to || t1 <= t0 ? 0 : smoother((t - t0) / (t1 - t0));
  const ahead = u ? slerpDir(gaze(from), gaze(to), u) : gaze(from);
  const city = smooth(AIMS[AIMS.length - 2][0] - 1.8, AIMS[AIMS.length - 2][0], t);
  const look = position.clone().addScaledVector(ahead, T.MathUtils.lerp(60, position.distanceTo(hero), city));
  // Bank into the turns like a ride vehicle, and only there: the roll follows the sideways pull averaged over ±1.2 s (triangle
  // weights: it leans slowly into a whole turn and never flips in a small S-bend; rex 2026-12-06), at most 5°, and only as far as
  // the gaze is on the way ahead. On a subject the horizon is level.
  const v = velocity(t), flat = v.clone().setY(0), pull = (at: number) => velocity(at + .1).sub(velocity(at - .1)).divideScalar(.2);
  const a = new T.Vector3();
  for (let k = -4; k <= 4; k++) a.addScaledVector(pull(t + .3 * k), 5 - Math.abs(k));
  a.divideScalar(25);
  const side = flat.lengthSq() > 1 ? new T.Vector3().crossVectors(flat.normalize(), up).dot(a) : 0;
  const free = (subject: Subject) => subject === 'ahead' || subject === 'exit' ? 1 : 0, turning = T.MathUtils.lerp(free(from), free(to), u);
  const roll = T.MathUtils.clamp(Math.atan(side / 9.8) * .08, -.087, .087) * turning * smooth(0, 1.2, t);
  // No shake and no dark edges (rex 2026-12-06): only the speed, for the host's speed lines.
  const speed = T.MathUtils.clamp((v.length() - 60) / 120, 0, 1) * (1 - smooth(14.4, 16, t));
  const view = look.clone().sub(position).normalize(), tilt = up.clone().applyAxisAngle(view, roll);
  const fov = T.MathUtils.lerp(EXIT.fov, 58, smooth(0, 1.2, t)) + 5 * smooth(5.9, 7.8, t) * (1 - smooth(11, 13, t)) + (42 - 58) * smooth(13.6, RIDE, t);
  return { position: position.toArray(), target: look.toArray(), up: tilt.toArray(), fov, speed };
}

/** The ride's own train (train-2127 in the guideway trains' materials, its windows and shell deepened to stand off the white beam) and
 *  airship (the Q09-C shelf's, standalone), both 2127: the wave draws them as it passes. `set(t)` poses them, `set(null)` hides them.
 *  Browser only: both GLBs load on first use. */
export function createRideTraffic(scene: T.Scene) {
  const root = new T.Group(), trainRoot = new T.Group();
  root.name = 'timejump-ride-traffic';
  root.visible = false;
  root.add(trainRoot);
  scene.add(root);
  const cars: T.Object3D[] = [], lights: [T.MeshStandardMaterial, T.MeshStandardMaterial][] = [];
  let ship: T.Object3D | undefined, fans: T.Object3D[] = [], track: { held: boolean } | undefined;
  const ready = (async () => {
    const [{ GLTFLoader }, { cityTrainRoles, rideTrack }, { standaloneAirship }, { applyCut, cutMaterial }] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'), import('./mobility.ts'), import('./swEventHalls.ts'), import('./timeJumpCut.ts')]);
    const loader = new GLTFLoader();
    const [train, shelf, city] = await Promise.all([
      loader.loadAsync(new URL('../asset/models/train-2127/train-2127.glb', import.meta.url).href),
      loader.loadAsync(new URL('../asset/models/q08c-module-shelf-2127/q08c-module-shelf-2127.glb', import.meta.url).href),
      cityTrainRoles()]);
    track = rideTrack;
    const roles: Record<string, T.Material> | null = city && { ...city, ...rideFinishes(city) };
    train.scene.updateWorldMatrix(true, true);
    for (let car = 0; car < TRAIN.cars; car++) {
      const name = car === 0 ? 'train_lead' : car === TRAIN.cars - 1 ? 'train_tail' : 'train_mid';
      const source = train.scene.getObjectByName(name);
      if (!source) continue;
      const holder = new T.Group(), copy = source.clone(true);
      copy.position.set(0, 0, 0); copy.quaternion.identity();
      copy.traverse(object => {
        const mesh = object as T.Mesh;
        if (!mesh.isMesh || Array.isArray(mesh.material)) return;
        if (roles?.[mesh.material.name]) mesh.material = roles[mesh.material.name];
      });
      holder.add(copy);
      trainRoot.add(holder);
      cars.push(holder);
    }
    const airship = standaloneAirship(shelf.scene);
    if (airship) {
      ({ root: ship, fans } = airship);
      ship.rotation.y = Math.atan2(-SHIP_WAY.z, SHIP_WAY.x);
      root.add(ship);
    }
    applyCut(root, 1);
    // The city dims and lights its own train materials with the hour; the cut's copies follow them.
    if (city) for (const source of Object.values(city) as T.MeshStandardMaterial[]) lights.push([source, cutMaterial(source, 1) as T.MeshStandardMaterial]);
  })().catch(error => console.warn('timejump ride traffic: not loaded.', error));

  // The quad drones (automationKit quadFleet) read as four dark rings when the dive passes over them, their white bodies lost against
  // the pale plaza, and one hangs right on the route: the ride hides them (count 0) and gives them back afterwards.
  const drones = new Map<T.InstancedMesh, number>();
  const at = new T.Vector3(), next = new T.Vector3();
  function hideDrones(hide: boolean) {
    if (hide && !drones.size) scene.traverse(object => {
      if ((object as T.InstancedMesh).isInstancedMesh && /^(hub|automation-bay)-drones$/.test(object.name)) drones.set(object as T.InstancedMesh, (object as T.InstancedMesh).count);
    });
    if (!hide) { for (const [mesh, count] of drones) mesh.count = count; drones.clear(); return; }
    for (const mesh of drones.keys()) mesh.count = 0;
  }
  return {
    root,
    /** Settles once both models are in (or failed). */
    ready,
    set(t: number | null) {
      const out = t !== null && t < TRAFFIC_OUT;
      root.visible = out;
      if (track) track.held = out && cars.length > 0;
      hideDrones(t !== null);
      if (!out) return;
      for (const [source, copy] of lights) {
        copy.color.copy(source.color);
        if (source.emissive) copy.emissiveIntensity = source.emissiveIntensity;
      }
      cars.forEach((car, i) => {
        trainCar(t, i, at); trainCar(t + .05, i, next);
        car.position.copy(at);
        car.lookAt(next);
      });
      trainRoot.visible = t < TRAIN_SHOWN;
      if (ship) { ship.visible = t > SHIP_SHOWN; airshipAt(t, ship.position); }
      fans.forEach((fan, i) => { fan.rotation.x = t * (i % 2 ? 9 : -9); });
    },
  };
}
/** The chase sees the train from above on a near-white beam at noon, where the city's white shell and clear glass vanished (rex
 *  2026-12-08): a cooler, deeper shell and dark window bands, the riders still there behind them. */
function rideFinishes(city: Record<string, T.Material>) {
  const body = (city.train_body as T.MeshStandardMaterial).clone(), glass = (city.train_glass as T.MeshStandardMaterial).clone();
  body.color.set('#7297b4');
  glass.color.set('#0d2535'); glass.opacity = .78; glass.envMapIntensity = .24;
  return { train_body: body, train_glass: glass };
}
